import axios from 'axios';
import ytSearch from 'yt-search';
import ffmpegPath from 'ffmpeg-static';
import ffmpeg from 'fluent-ffmpeg';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';

ffmpeg.setFfmpegPath(ffmpegPath);

// Put your EasyDown token here. Keep it private.
const EASYDOWN_API_KEY = 'ed_live_xEpsmFJv21Bsaw_V5bNIYLl28lO6TKlbE6cNVZ6Popk';

const API_URL =
  'https://api.easydown.org/api/v1/platforms/youtube/parse';

export async function resolveVideo(query) {
  query = String(query || '').trim();

  if (!query) throw new Error('Please provide a YouTube link or name.');

  if (/youtube\.com|youtu\.be/i.test(query)) {
    return {
      url: query,
      title: 'YouTube Video'
    };
  }

  const result = await ytSearch(query);
  const video = result.videos?.[0];

  if (!video?.url) {
    throw new Error('No matching YouTube video found.');
  }

  return {
    url: video.url,
    title: video.title
  };
}

async function parseYouTube(url) {
  if (!EASYDOWN_API_KEY || EASYDOWN_API_KEY.includes('PASTE_')) {
    throw new Error('Add your EasyDown API token in yt.js.');
  }

  const response = await axios.post(
    API_URL,
    { url },
    {
      headers: {
        Authorization: `Bearer ${EASYDOWN_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 60000
    }
  );

  const body = response.data;

  if (body?.status !== 200) {
    throw new Error(body?.msg || 'EasyDown parsing failed.');
  }

  const media =
    body?.data?.media ??
    body?.data ??
    body?.media;

  if (!media) {
    throw new Error('EasyDown returned no media information.');
  }

  return media;
}

async function downloadMedia(item, destination) {
  if (!item?.url) throw new Error('Media URL is missing.');

  const response = await axios.get(item.url, {
    responseType: 'stream',
    timeout: 120000,
    maxRedirects: 5,
    headers: {
      ...item.headers,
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

  if (!fs.existsSync(destination) || fs.statSync(destination).size === 0) {
    throw new Error('Downloaded media file is empty.');
  }
}

function mergeStreams(videoPath, audioPath, outputPath) {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(videoPath)
      .input(audioPath)
      .outputOptions([
        '-map 0:v:0',
        '-map 1:a:0',
        '-c:v copy',
        '-c:a aac',
        '-movflags +faststart'
      ])
      .format('mp4')
      .on('end', resolve)
      .on('error', reject)
      .save(outputPath);
  });
}

export async function downloadVideo(url, videoInfo = {}) {
  const tempDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'hassan-yt-')
  );

  const videoPath = path.join(tempDir, 'video.m4s');
  const audioPath = path.join(tempDir, 'audio.m4s');
  const outputPath = path.join(tempDir, 'output.mp4');

  try {
    const media = await parseYouTube(url);

    const video = media.videos?.find(v => v?.url);

    if (!video) {
      throw new Error('No video stream found.');
    }

    await downloadMedia(video, videoPath);

    let finalPath = videoPath;

    if (video.hasAudio === false) {
      const audio = media.audios?.find(a => a?.url);

      if (!audio) {
        throw new Error('A compatible audio track is required.');
      }

      await downloadMedia(audio, audioPath);

      await mergeStreams(videoPath, audioPath, outputPath);

      finalPath = outputPath;
    }

    const buffer = fs.readFileSync(finalPath);

    if (!buffer.length) {
      throw new Error('Final video is empty.');
    }

    return {
      buffer,
      title: media.title || videoInfo.title || 'YouTube Video'
    };
  } finally {
    fs.rmSync(tempDir, {
      recursive: true,
      force: true
    });
  }
                                     }
