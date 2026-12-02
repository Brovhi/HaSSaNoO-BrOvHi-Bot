import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import ffmpegPath from 'ffmpeg-static';
import ffprobe from 'ffprobe-static';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const MAX_DURATION = 30;
const CHUNK_DURATION = 10;
const MAX_STICKER_SIZE = 500 * 1024;

const PACK_NAME = 'HaSSaNoO BrOvHi MD';
const AUTHOR_NAME = 'Hassan Brovhi';

function unwrapMessage(message) {
    let content = message;

    while (content) {
        if (content.ephemeralMessage?.message) {
            content = content.ephemeralMessage.message;
        } else if (content.viewOnceMessage?.message) {
            content = content.viewOnceMessage.message;
        } else if (content.viewOnceMessageV2?.message) {
            content = content.viewOnceMessageV2.message;
        } else if (content.viewOnceMessageV2Extension?.message) {
            content = content.viewOnceMessageV2Extension.message;
        } else if (content.documentWithCaptionMessage?.message) {
            content = content.documentWithCaptionMessage.message;
        } else {
            break;
        }
    }

    return content;
}

function getMediaType(message) {
    const content = unwrapMessage(message?.message || message);

    if (content?.imageMessage) return 'image';
    if (content?.videoMessage) return 'video';

    return null;
}

function getQuotedMessage(message, jid) {
    const content = unwrapMessage(message?.message || message);

    const contextInfo =
        content?.extendedTextMessage?.contextInfo ||
        content?.imageMessage?.contextInfo ||
        content?.videoMessage?.contextInfo;

    if (!contextInfo?.quotedMessage) return null;

    return {
        key: {
            remoteJid: jid,
            fromMe: false,
            id: contextInfo.stanzaId || 'quoted-message',
            participant: contextInfo.participant
        },
        message: contextInfo.quotedMessage
    };
}

async function makeVideoSticker(input, output, start, duration, fps, quality) {
    const filter =
        `fps=${fps},` +
        'scale=512:512:force_original_aspect_ratio=decrease,' +
        'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,' +
        'format=yuva420p';

    await execFileAsync(ffmpegPath, [
        '-hide_banner',
        '-loglevel', 'error',
        '-y',
        '-ss', String(start),
        '-t', String(duration),
        '-i', input,
        '-an',
        '-vf', filter,
        '-c:v', 'libwebp_anim',
        '-lossless', '0',
        '-q:v', String(quality),
        '-loop', '0',
        '-preset', 'picture',
        '-f', 'webp',
        output
    ]);
}

async function createVideoStickers(buffer, sendSticker) {
    if (!ffmpegPath || !ffprobe?.path) {
        throw new Error('FFmpeg or FFprobe binary is unavailable. Check your package installation.');
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hassan-sticker-'));
    const input = path.join(tempDir, 'input.mp4');

    try {
        await fs.writeFile(input, buffer);

        const { stdout } = await execFileAsync(ffprobe.path, [
            '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            input
        ]);

        const duration = Number.parseFloat(stdout.trim());

        if (!Number.isFinite(duration) || duration <= 0) {
            throw new Error('Could not read video duration.');
        }

        if (duration > MAX_DURATION + 0.5) {
            throw new Error('Video must be 30 seconds or shorter.');
        }

        const parts = Math.ceil(duration / CHUNK_DURATION);

        for (let i = 0; i < parts; i++) {
            const start = i * CHUNK_DURATION;
            const partDuration = Math.min(CHUNK_DURATION, duration - start);
            const output = path.join(tempDir, `sticker-${i}.webp`);

            let created = false;

            for (const settings of [
                { fps: 10, quality: 55 },
                { fps: 8, quality: 40 },
                { fps: 6, quality: 30 }
            ]) {
                await makeVideoSticker(
                    input,
                    output,
                    start,
                    partDuration,
                    settings.fps,
                    settings.quality
                );

                const stat = await fs.stat(output);

                if (stat.size <= MAX_STICKER_SIZE) {
                    created = true;
                    break;
                }
            }

            if (!created) {
                throw new Error(`Video part ${i + 1} is too large to send as a sticker.`);
            }

            const stickerBuffer = await fs.readFile(output);
            await sendSticker(stickerBuffer);
        }
    } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
    }
}

export default {
    name: 'sticker',
    aliases: ['s', 'stk', 'stiker', 'stick'],
    description: 'Convert images and videos into stickers',
    usage: '.sticker (reply to an image or video)',

    async run(ctx) {
        try {
            const sock = ctx.sock;
            const jid = ctx.jid;
            const message = ctx.msg || ctx.message;

            if (!sock || !jid || !message) {
                return ctx.reply('❌ Could not access the WhatsApp message.');
            }

            const quoted = getQuotedMessage(message, jid);
            const mediaMessage = getMediaType(message) ? message : quoted;

            if (!mediaMessage) {
                return ctx.reply('📸 Send or reply to an image/video with .sticker');
            }

            const mediaType = getMediaType(mediaMessage);

            if (!mediaType) {
                return ctx.reply('❌ Please send an image or video.');
            }

            const buffer = await downloadMediaMessage(
                mediaMessage,
                'buffer',
                {}
            );

            if (!buffer?.length) {
                return ctx.reply('❌ Could not download that media.');
            }

            const sendSticker = async (sticker) => {
                await sock.sendMessage(jid, { sticker });
            };

            if (mediaType === 'image') {
                const sticker = new Sticker(buffer, {
                    pack: PACK_NAME,
                    author: AUTHOR_NAME,
                    type: StickerTypes.CROPPED,
                    quality: 75
                });

                const stickerBuffer = await sticker.toBuffer();
                await sendSticker(stickerBuffer);

                return;
            }

            await createVideoStickers(buffer, sendSticker);
        } catch (error) {
            console.error('[STICKER ERROR]', error);

            const message = error?.message || 'Unknown error';

            return ctx.reply(`❌ Sticker creation failed.\n${message}`);
        }
    }
};
