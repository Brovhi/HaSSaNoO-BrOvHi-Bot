import axios from 'axios';
import yts from 'yt-search';

// Paste your real EasyDown token here
const EASYDOWN_API_KEY = 'ed_live_xr3qzQxEs6iF_I5Cdp6inHohVw0f1ssuEu-57zG4Bjg';

const API = 'https://api.easydown.org/api/v1/platforms/youtube/parse';
const MAX_SIZE = 64 * 1024 * 1024;

const isYouTubeUrl = (text) =>
    /(?:youtube\.com\/(?:watch|shorts|live|v)\/?|youtu\.be\/)/i.test(text);

export async function resolveVideo(query) {
    if (!query?.trim()) {
        throw new Error('Please enter a YouTube link or video name.');
    }

    if (isYouTubeUrl(query)) {
        return {
            url: query.trim(),
            title: 'YouTube Video'
        };
    }

    const result = await yts(query);
    const video = result.videos?.[0];

    if (!video?.url) {
        throw new Error('No matching YouTube video found.');
    }

    return {
        url: video.url,
        title: video.title
    };
}

export async function downloadVideo(url, videoInfo = {}) {
    if (
        !EASYDOWN_API_KEY ||
        EASYDOWN_API_KEY === 'PASTE_YOUR_ed_live_TOKEN_HERE'
    ) {
        throw new Error('Add your EasyDown token inside plugins/yt.js.');
    }

    const response = await axios.post(
        API,
        { url },
        {
            headers: {
                Authorization: `Bearer ${EASYDOWN_API_KEY}`,
                'Content-Type': 'application/json'
            },
            timeout: 60000
        }
    );

    const media =
        response.data?.data?.media ??
        response.data?.data;

    if (!media) {
        throw new Error(
            response.data?.msg || 'EasyDown returned no media.'
        );
    }

    const videos = media.videos || [];

    // Prefer an MP4 video that already includes audio
    const video =
        videos.find(v =>
            v.url &&
            v.hasAudio === true &&
            v.mimeType === 'video/mp4'
        ) ||
        videos.find(v =>
            v.url && v.hasAudio === true
        );

    if (!video) {
        throw new Error(
            'No video stream with audio was returned. Try another public video.'
        );
    }

    const download = await axios.get(video.url, {
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: MAX_SIZE,
        maxBodyLength: MAX_SIZE,
        headers: {
            'User-Agent': 'Mozilla/5.0',
            Referer: 'https://www.youtube.com/',
            Origin: 'https://www.youtube.com',
            ...(video.headers || {})
        }
    });

    const buffer = Buffer.from(download.data);

    if (!buffer.length) {
        throw new Error('Downloaded video is empty.');
    }

    if (buffer.length > MAX_SIZE) {
        throw new Error('Video is larger than the 64 MB limit.');
    }

    if (
        buffer.length < 12 ||
        buffer.toString('ascii', 4, 8) !== 'ftyp'
    ) {
        throw new Error(
            'The returned video is not an MP4 file.'
        );
    }

    return {
        buffer,
        title: media.title || videoInfo.title || 'YouTube Video'
    };
}
