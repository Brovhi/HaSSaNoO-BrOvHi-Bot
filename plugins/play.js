import axios from 'axios';
import ytSearch from 'yt-search';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import fs from 'fs';
import os from 'os';
import path from 'path';

ffmpeg.setFfmpegPath(ffmpegPath);

const EASYDOWN_API_KEY = 'ed_live_omGE0w0QM05naZiGjmLnZ91XJOq357loEYSo00rT55Q';
const API_URL = 'https://api.easydown.org/api/v1/platforms/youtube/parse';

function cleanName(name) {
  return String(name || 'song')
    .replace(/[\\/:*?"<>|]/g, '')
    .slice(0, 100);
}

async function downloadFile(item, destination) {
  if (!item?.url) throw new Error('Media URL missing.');

  const response = await axios.get(item.url, {
    responseType: 'stream',
    timeout: 120000,
    maxRedirects: 5,
    headers: {
      ...(item.headers || {}),
      'User-Agent': 'Mozilla/5.0'
    }
  });

  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(destination);

    response.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error', reject);
    response.data.on('error', reject);
  });

  if (!fs.existsSync(destination) ||
      fs.statSync(destination).size === 0) {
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

  const video = media?.videos?.find(item =>
    item?.url && item.hasAudio === true
  );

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

      if (!query) {
        return ctx.reply('🎵 Usage: *.play <song name>*');
      }

      if (!EASYDOWN_API_KEY ||
          EASYDOWN_API_KEY.includes('PASTE_')) {
        return ctx.reply('❌ Add your EasyDown API token in play.js.');
      }

      await ctx.reply(`🎧 Searching for: ${query}`);

      let video;

      if (/youtube\.com|youtu\.be/i.test(query)) {
        video = { url: query, title: 'YouTube Audio' };
      } else {
        const results = await ytSearch(query);
        video = results.videos?.[0];

        if (!video?.url) {
          throw new Error('No matching song found.');
        }
      }

      await ctx.reply(`⏳ Downloading: ${video.title}`);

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

      console.log('EASYDOWN HTTP STATUS:', response.status);
      console.log('EASYDOWN RESPONSE STATUS:', body?.status);
      console.log('EASYDOWN MESSAGE:', body?.msg);

      const media =
        body?.data?.media ??
        body?.media ??
        body?.data;

      if (!media) {
        throw new Error(
          body?.msg || 'EasyDown returned an unexpected response.'
        );
      }

      directory = fs.mkdtempSync(
        path.join(os.tmpdir(), 'hassan-play-')
      );

      const mp3Path = await getAudio(media, directory);
      const buffer = fs.readFileSync(mp3Path);

      if (!buffer.length) {
        throw new Error('MP3 conversion produced an empty file.');
      }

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

      console.log('PLAY SUCCESS:', video.title);

    } catch (error) {
      console.error(
        'PLAY ERROR:',
        error.response?.status,
        error.response?.data || error.stack || error.message
      );

      await ctx.reply(
        `❌ Play failed: ${error.response?.data?.msg || error.message}`
      );

    } finally {
      if (directory && fs.existsSync(directory)) {
        fs.rmSync(directory, { recursive: true, force: true });
      }
    }
  }
};
