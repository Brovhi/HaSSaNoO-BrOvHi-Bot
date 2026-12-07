import axios from 'axios';
import ytSearch from 'yt-search';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import fs from 'fs';
import os from 'os';
import path from 'path';

ffmpeg.setFfmpegPath(ffmpegPath);

// 🔐 Heroku Config Vars se API key uthayen
const EASYDOWN_API_KEY = process.env.EASYDOWN_API_KEY || 'ed_live_omGE0w0QM05naZiGjmLnZ91XJOq357loEYSo00rT55Q'; // <-- Ise foran Heroku mein shift karein
const API_URL = 'https://api.easydown.org/api/v1/platforms/youtube/parse';

function cleanName(name) {
  return String(name || 'song')
    .replace(/[\\/:*?"<>|]/g, '')
    .slice(0, 100);
}

// 🧠 SMART SEARCH LOGIC
function findBestMatch(videos, query) {
    let bestVideo = videos[0];
    let bestScore = -999;
    const queryLower = query.toLowerCase();

    for (const vid of videos.slice(0, 10)) { // Top 10 check karein
        let score = 0;
        const titleLower = vid.title.toLowerCase();

        // 1. Title mein exact query ka hona
        if (titleLower.includes(queryLower)) score += 50;

        // 2. Original gaane ke keywords
        if (titleLower.includes('official')) score += 40;
        if (titleLower.includes('audio')) score += 30;
        if (titleLower.includes('lyrics')) score += 20;
        if (titleLower.includes('song')) score += 10;

        // 3. Fake/Cover gaano ko minus karein
        if (titleLower.includes('cover')) score -= 100;
        if (titleLower.includes('remix')) score -= 50;
        if (titleLower.includes('slowed')) score -= 80;
        if (titleLower.includes('reverb')) score -= 80;
        if (titleLower.includes('8d')) score -= 80;
        if (titleLower.includes('live')) score -= 30;
        if (titleLower.includes('shorts')) score -= 100;

        // 4. Views ko count karein (zayada views = asli gaana)
        let views = 0;
        if (typeof vid.views === 'string') {
            views = parseInt(vid.views.replace(/,/g, '')) || 0;
        } else if (typeof vid.views === 'number') {
            views = vid.views;
        }
        score += (views / 10000000); // Har 10 Million views par 1 point

        if (score > bestScore) {
            bestScore = score;
            bestVideo = vid;
        }
    }
    return bestVideo;
}

async function downloadFile(item, destination) {
  if (!item?.url) throw new Error('Media URL missing.');

  const response = await axios.get(item.url, {
    responseType: 'stream',
    timeout: 120000,
    maxRedirects: 5,
    headers: { ...(item.headers || {}), 'User-Agent': 'Mozilla/5.0' }
  });

  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(destination);
    response.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error', reject);
    response.data.on('error', reject);
  });

  if (!fs.existsSync(destination) || fs.statSync(destination).size === 0) {
    throw new Error('Downloaded file is empty.');
  }
}

function convertToMp3(input, output) {
  return new Promise((resolve, reject) => {
    ffmpeg(input)
      .noVideo()
      .audioCodec('libmp3lame')
      .audioBitrate(128)
      .format('mp3')
      .on('end', resolve)
      .on('error', reject)
      .save(output);
  });
}

async function getAudio(media, directory) {
  const audioPath = path.join(directory, 'audio-source');
  const videoPath = path.join(directory, 'video-source');
  const mp3Path = path.join(directory, 'song.mp3');

  const audio = media?.audios?.find(item => item?.url);
  if (audio) {
    await downloadFile(audio, audioPath);
    await convertToMp3(audioPath, mp3Path);
    return mp3Path;
  }

  const video = media?.videos?.find(item => item?.url && item.hasAudio === true);
  if (video) {
    await downloadFile(video, videoPath);
    await convertToMp3(videoPath, mp3Path);
    return mp3Path;
  }

  throw new Error('EasyDown returned no usable audio stream.');
}

export default {
  name: 'play',
  category: 'Downloader',
  description: 'Search and send songs as MP3',
  aliases: ['song', 'mp3', 'yta'],
  usage: '.play <song name or YouTube link>',

  async run(ctx) {
    let directory;

    try {
      const query = String(ctx.text || '').trim();

      if (!query) return ctx.reply('🎵 Usage: *.play <song name>*');
      if (!EASYDOWN_API_KEY) return ctx.reply('❌ Add your EasyDown API token in Heroku Config Vars.');

      await ctx.reply(`🎧 Searching for: ${query}`);

      let video;

      if (/youtube\.com|youtu\.be/i.test(query)) {
        video = { url: query, title: 'YouTube Audio' };
      } else {
        const results = await ytSearch(query);
        
        if (!results.videos || results.videos.length === 0) {
            throw new Error('No matching song found.');
        }

        // 👇 Naya Smart Search Logic use karein
        video = findBestMatch(results.videos, query);
      }

      await ctx.reply(`⏳ Downloading: *${video.title}*\n_Please wait..._`);

      const response = await axios.post(
        API_URL,
        { url: video.url },
        {
          headers: {
            Authorization: `Bearer ${EASYDOWN_API_KEY}`,
            'Content-Type': 'application/json'
          },
          timeout: 90000
        }
      );

      const body = response.data;
      const media = body?.data?.media ?? body?.media ?? body?.data;

      if (!media) throw new Error(body?.msg || 'EasyDown returned an unexpected response.');

      directory = fs.mkdtempSync(path.join(os.tmpdir(), 'hassan-play-'));
      const mp3Path = await getAudio(media, directory);
      const buffer = fs.readFileSync(mp3Path);

      if (!buffer.length) throw new Error('MP3 conversion produced an empty file.');

      await ctx.sock.sendMessage(
        ctx.jid,
        {
          audio: buffer,
          mimetype: 'audio/mpeg',
          fileName: `${cleanName(media.title || video.title)}.mp3`,
          ptt: false
        },
        { quoted: ctx.msg }
      );

    } catch (error) {
      console.error('PLAY ERROR:', error.message);
      await ctx.reply(`❌ Play failed: ${error.response?.data?.msg || error.message}`);
    } finally {
      if (directory && fs.existsSync(directory)) {
        fs.rmSync(directory, { recursive: true, force: true });
      }
    }
  }
};
