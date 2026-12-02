import {
    downloadMediaMessage
} from '@whiskeysockets/baileys';

import {
    Sticker,
    StickerTypes
} from 'wa-sticker-formatter';

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

const MAX_DURATION = 30;
const CHUNK_DURATION = 10;
const MAX_STICKER_SIZE = 500 * 1024;

const PACK = 'HaSSaN BrOvHi — No Need To Prove. 👑';

export default {
    name: 'sticker',
    category: 'Tools',
    description: 'Convert images and videos into square stickers',
    aliases: ['s', 'stk', 'stiker', 'stick'],
    usage: '.stk (reply to image or video)',

    async run({ sock, msg, jid, quoted, reply }) {
        let tempDir;

        try {
            function unwrap(message) {
                let current = message;

                while (current) {
                    if (current.ephemeralMessage?.message) {
                        current = current.ephemeralMessage.message;
                    } else if (current.viewOnceMessage?.message) {
                        current = current.viewOnceMessage.message;
                    } else if (current.viewOnceMessageV2?.message) {
                        current = current.viewOnceMessageV2.message;
                    } else if (current.documentWithCaptionMessage?.message) {
                        current = current.documentWithCaptionMessage.message;
                    } else {
                        break;
                    }
                }

                return current;
            }

            function findMedia(message) {
                const data = unwrap(message);

                if (data?.imageMessage) {
                    return {
                        message: data,
                        type: 'image'
                    };
                }

                if (data?.videoMessage) {
                    return {
                        message: data,
                        type: 'video'
                    };
                }

                return null;
            }

            let target = null;
            let mediaType = null;

            // Direct media
            const direct = findMedia(msg?.message);

            if (direct) {
                target = {
                    key: msg.key,
                    message: direct.message
                };

                mediaType = direct.type;
            }

            // Quoted media
            if (!target && quoted?.message) {
                const found = findMedia(quoted.message);

                if (found) {
                    target = {
                        key: {
                            remoteJid: jid,
                            id: quoted.id,
                            participant: quoted.participant,
                            fromMe: quoted.fromMe || false
                        },
                        message: found.message
                    };

                    mediaType = found.type;
                }
            }

            if (!target) {
                return reply(
                    '❌ Reply to an image, GIF or video with *.stk*'
                );
            }

            await reply('⏳ Processing your media...');

            const buffer = await downloadMediaMessage(
                target,
                'buffer',
                {},
                { logger: console }
            );

            if (!buffer?.length) {
                throw new Error('Media download failed.');
            }

            // IMAGE STICKER
            if (mediaType === 'image') {
                const sticker = await new Sticker(buffer)
                    .setPack(PACK)
                    .setAuthor(AUTHOR)
                    .setType(StickerTypes.FULL)
                    .setQuality(75)
                    .toBuffer();

                await sock.sendMessage(
                    jid,
                    { sticker },
                    { quoted: msg }
                );

                return;
            }

            // VIDEO STICKERS
            tempDir = await fs.mkdtemp(
                path.join(os.tmpdir(), 'hassan-sticker-')
            );

            const input = path.join(tempDir, 'input.mp4');

            await fs.writeFile(input, buffer);

            // Get video duration
            const probe = await exec('ffprobe', [
                '-v', 'error',
                '-show_entries', 'format=duration',
                '-of', 'default=noprint_wrappers=1:nokey=1',
                input
            ]);

            const duration = Number(probe.stdout.trim());

            if (!Number.isFinite(duration) || duration <= 0) {
                throw new Error('Could not read video duration.');
            }

            if (duration > MAX_DURATION + 0.5) {
                throw new Error(
                    'Maximum video length is 30 seconds.'
                );
            }

            const totalParts = Math.ceil(
                duration / CHUNK_DURATION
            );

            await reply(
                `🎬 Video detected: ${duration.toFixed(1)} seconds\n` +
                `✂️ Creating ${totalParts} animated sticker(s)...`
            );

            for (let i = 0; i < totalParts; i++) {
                const start = i * CHUNK_DURATION;

                const partDuration = Math.min(
                    CHUNK_DURATION,
                    duration - start
                );

                const output = path.join(
                    tempDir,
                    `sticker-${i + 1}.webp`
                );

                // Retry with stronger compression if needed.
                const attempts = [
                    { fps: 10, quality: 55 },
                    { fps: 8, quality: 40 },
                    { fps: 6, quality: 30 }
                ];

                let created = false;

                for (const settings of attempts) {
                    await fs.rm(output, { force: true });

                    await exec('ffmpeg', [
                        '-y',
                        '-ss', String(start),
                        '-i', input,
                        '-t', String(partDuration),
                        '-vf',
                        `fps=${settings.fps},scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p`,
                        '-an',
                        '-c:v', 'libwebp_anim',
                        '-loop', '0',
                        '-quality', String(settings.quality),
                        '-compression_level', '6',
                        '-preset', 'picture',
                        '-vsync', '0',
                        '-f', 'webp',
                        output
                    ], {
                        timeout: 120000,
                        maxBuffer: 10 * 1024 * 1024
                    });

                    const stat = await fs.stat(output);

                    if (
                        stat.size > 0 &&
                        stat.size <= MAX_STICKER_SIZE
                    ) {
                        created = true;
                        break;
                    }
                }

                if (!created) {
                    throw new Error(
                        `Sticker ${i + 1} is too large to send.`
                    );
                }

                const stickerBuffer = await fs.readFile(output);

                await sock.sendMessage(
                    jid,
                    { sticker: stickerBuffer },
                    { quoted: msg }
                );
            }

            await reply(
                '✅ All video sticker parts created successfully!'
            );

        } catch (err) {
            console.error('[STICKER ERROR]', err);

            await reply(
                '❌ Sticker creation failed.\n\n' +
                `${err.message}`
            );

        } finally {
            if (tempDir) {
                await fs.rm(tempDir, {
                    recursive: true,
                    force: true
                }).catch(() => {});
            }
        }
    }
};
            
