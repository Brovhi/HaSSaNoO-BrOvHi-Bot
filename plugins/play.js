import yts from 'yt-search';
import ytdl from '@distube/ytdl-core';
import ffmpegPath from 'ffmpeg-static';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { pipeline } from 'stream/promises';
import { Transform } from 'stream';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const MAX_SIZE = 16 * 1024 * 1024;

async function getApiAudio(url) {
    const apis = [
        `https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(url)}`,
        `https://api.nexoracle.com/downloader/ytmp3?apikey=free&url=${encodeURIComponent(url)}`
    ];

    for (const api of apis) {
        try {
            const response = await fetch(api, {
                signal: AbortSignal.timeout(20000),
                headers: { 'User-Agent': 'Mozilla/5.0' }
            });

            if (!response.ok) continue;

            const data = await response.json();

            const audioUrl =
                data?.data?.url ||
                data?.result?.url ||
                data?.result?.dlink;

            if (data?.status && audioUrl) return audioUrl;
        } catch (error) {
            console.log('[PLAY] API failed:', error.message);
        }
    }

    return null;
}

async function downloadApiAudio(url) {
    const response = await fetch(url, {
        signal: AbortSignal.timeout(60000),
        headers: { 'User-Agent': 'Mozilla/5.0' }
    });

    if (!response.ok) throw new Error('Audio download failed.');

    const type = response.headers.get('content-type') || '';

    if (type.includes('text/html') || type.includes('application/json')) {
        throw new Error('Download server returned an invalid audio file.');
    }

    const size = Number(response.headers.get('content-length') || 0);

    if (size > MAX_SIZE) {
        throw new Error('Audio is larger than WhatsApp 16MB limit.');
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    if (!buffer.length || buffer.length > MAX_SIZE) {
        throw new Error('Invalid audio size.');
    }

    return buffer;
}

async function downloadWithYtdl(url) {
    if (!ffmpegPath) {
        throw new Error('FFmpeg binary is unavailable.');
    }

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'play-'));
    const input = path.join(dir, 'audio-source');
    const output = path.join(dir, 'audio.mp3');

    try {
        const stream = ytdl(url, {
            filter: 'audioonly',
            quality: 'highestaudio',
            highWaterMark: 1 << 25
        });

        let downloaded = 0;

        const limiter = new Transform({
            transform(chunk, encoding, callback) {
                downloaded += chunk.length;

                if (downloaded > MAX_SIZE * 3) {
                    return callback(new Error('Audio source is too large.'));
                }

                callback(null, chunk);
            }
        });

        await pipeline(stream, limiter, await fs.open(input, 'w').then(async file => {
            return file.createWriteStream({ autoClose: true });
        }));

        await execFileAsync(ffmpegPath, [
            '-y',
            '-i', input,
            '-vn',
            '-codec:a', 'libmp3lame',
            '-b:a', '128k',
            '-f', 'mp3',
            output
        ]);

        const buffer = await fs.readFile(output);

        if (!buffer.length || buffer.length > MAX_SIZE) {
            throw new Error('Converted audio exceeds 16MB.');
        }

        return buffer;
    } finally {
        await fs.rm(dir, { recursive: true, force: true });
    }
}

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Search and send YouTube audio',
    aliases: ['song', 'yta', 'mp3'],
    usage: '.play <song name or link>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args?.join(' ').trim();

            if (!query) {
                return reply(
                    '🎵 *YouTube Play*\n\n' +
                    '*Usage:* `.play Saiyaara`\n' +
                    '*Example:* `.play song name`'
                );
            }

            await reply(`🔍 Searching for "${query}"...`);

            let videoUrl;
            let title = 'YouTube Audio';

            if (ytdl.validateURL(query)) {
                videoUrl = query;
            } else {
                const result = await yts(query);

                if (!result.videos?.length) {
                    throw new Error('Song not found.');
                }

                videoUrl = result.videos[0].url;
                title = result.videos[0].title;
            }

            await reply(`⬇️ Downloading: ${title}`);

            let buffer;
            let apiUrl = await getApiAudio(videoUrl);

            if (apiUrl) {
                try {
                    buffer = await downloadApiAudio(apiUrl);
                } catch (error) {
                    console.log('[PLAY] API download failed:', error.message);
                }
            }

            if (!buffer) {
                console.log('[PLAY] Trying ytdl fallback...');
                buffer = await downloadWithYtdl(videoUrl);
            }

            const safeTitle = title
                .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
                .slice(0, 80)
                .trim() || 'Audio';

            await sock.sendMessage(
                jid,
                {
                    audio: buffer,
                    mimetype: 'audio/mpeg',
                    fileName: `${safeTitle}.mp3`,
                    ptt: false
                },
                { quoted: msg }
            );

        } catch (error) {
            console.error('[PLAY ERROR]', error);

            await reply(
                `❌ *Failed to play!*\n\n` +
                `*Reason:* ${error.message}\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`
            );
        }
    }
};
