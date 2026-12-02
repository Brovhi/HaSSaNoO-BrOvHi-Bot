import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';

export default {
    name: 'sticker',
    category: 'Tools',
    description: 'Convert images, videos and GIFs into stickers',
    aliases: ['s', 'stk', 'stiker', 'stick'],
    usage: '.stk (reply to an image or video)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            let target = null;
            let mediaType = null;

            // Unwrap WhatsApp message wrappers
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
                    return { message: data, type: 'image' };
                }

                if (data?.videoMessage) {
                    return { message: data, type: 'video' };
                }

                return null;
            }

            // Direct image/video
            const direct = findMedia(msg?.message);

            if (direct) {
                target = {
                    key: msg.key,
                    message: direct.message
                };

                mediaType = direct.type;
            }

            // Replied image/video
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
                    '❌ Reply to an image, video or GIF with *.stk*'
                );
            }

            await reply('⏳ Creating your sticker...');

            const buffer = await downloadMediaMessage(
                target,
                'buffer',
                {},
                { logger: console }
            );

            if (!buffer?.length) {
                throw new Error('Media download failed.');
            }

            const options = {
                pack: 'HaSSaN BrOvHi MD',
                author: '👑 HaSSaN BrOvHi 👑',
                type: StickerTypes.FULL,
                quality: 65
            };

            // Animated sticker settings for videos and GIFs
            if (mediaType === 'video') {
                options.animated = true;
                options.fps = 10;
                options.loop = 0;
                options.startTime = 0;
                options.duration = 5;
            }

            const sticker = await new Sticker(buffer, options).toBuffer();

            await sock.sendMessage(
                jid,
                { sticker },
                { quoted: msg }
            );

        } catch (err) {
            console.error('[STICKER ERROR]', err);

            await reply(
                '❌ Sticker creation failed.\n\n' +
                'Check that FFmpeg is installed and the media format is supported.\n' +
                `Error: ${err.message}`
            );
        }
    }
};
                
