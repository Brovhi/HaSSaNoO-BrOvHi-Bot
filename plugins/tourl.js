import axios from 'axios';
import FormData from 'form-data';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

async function uploadToCatbox(buffer, filename) {
    const form = new FormData();

    form.append('reqtype', 'fileupload');
    form.append('fileToUpload', buffer, {
        filename,
        contentType: 'application/octet-stream'
    });

    const response = await axios.post(
        'https://catbox.moe/user/api.php',
        form,
        {
            headers: {
                ...form.getHeaders(),
                'User-Agent': 'Mozilla/5.0'
            },
            timeout: 120000,
            maxBodyLength: Infinity,
            maxContentLength: Infinity
        }
    );

    const url = String(response.data).trim();

    if (!url.startsWith('https://')) {
        throw new Error(`Catbox rejected upload: ${url}`);
    }

    return url;
}

export default {
    name: 'tourl',
    aliases: ['geturl', 'upload', 'link'],
    category: 'Tools',
    description: 'Convert WhatsApp media into a direct URL',
    usage: '.tourl (reply to media)',

    async run({ sock, msg, jid, reply }) {
        try {
            const unwrap = message => {
                let m = message;

                while (m) {
                    if (m.ephemeralMessage?.message) {
                        m = m.ephemeralMessage.message;
                    } else if (m.viewOnceMessage?.message) {
                        m = m.viewOnceMessage.message;
                    } else if (m.viewOnceMessageV2?.message) {
                        m = m.viewOnceMessageV2.message;
                    } else if (m.documentWithCaptionMessage?.message) {
                        m = m.documentWithCaptionMessage.message;
                    } else {
                        break;
                    }
                }

                return m;
            };

            const current = unwrap(msg.message || {});
            const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;

            let mediaMessage = null;
            let extension = 'bin';

            const mediaTypes = {
                imageMessage: 'jpg',
                videoMessage: 'mp4',
                audioMessage: 'ogg',
                documentMessage: 'bin',
                stickerMessage: 'webp'
            };

            for (const [key, ext] of Object.entries(mediaTypes)) {
                if (current[key]) {
                    mediaMessage = current[key];
                    extension = current[key].mimetype?.includes('pdf')
                        ? 'pdf'
                        : ext;
                    break;
                }
            }

            if (!mediaMessage && quoted) {
                const q = unwrap(quoted);

                for (const [key, ext] of Object.entries(mediaTypes)) {
                    if (q[key]) {
                        mediaMessage = q[key];
                        extension = q[key].mimetype?.includes('pdf')
                            ? 'pdf'
                            : ext;
                        break;
                    }
                }
            }

            if (!mediaMessage) {
                return reply(
                    '🔗 *MEDIA TO URL*\n\nReply to an image, video, audio, sticker or document with `.tourl`.'
                );
            }

            await reply('⏳ Downloading media...');

            const target = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage
                ? {
                    key: {
                        remoteJid: jid,
                        id: msg.message.extendedTextMessage.contextInfo.stanzaId,
                        participant: msg.message.extendedTextMessage.contextInfo.participant
                    },
                    message: unwrap(quoted)
                }
                : {
                    key: msg.key,
                    message: current
                };

            const buffer = await downloadMediaMessage(
                target,
                'buffer',
                {},
                { logger: console, reuploadRequest: sock.updateMediaMessage }
            );

            if (!buffer?.length) {
                throw new Error('Media download returned an empty file.');
            }

            if (buffer.length > 150 * 1024 * 1024) {
                throw new Error('File is larger than the 150 MB limit.');
            }

            await reply('☁️ Uploading to Catbox...');

            const url = await uploadToCatbox(
                buffer,
                `hassan-file.${extension}`
            );

            await reply(
                `✅ *UPLOAD SUCCESSFUL!*\n\n` +
                `📦 Size: ${(buffer.length / 1024 / 1024).toFixed(2)} MB\n` +
                `🔗 *Direct URL:*\n${url}\n\n` +
                `> Powered by HaSSaNoO BrOvHi MD Bot 👑`
            );

        } catch (error) {
            console.error('[ToURL ERROR]', error.response?.data || error);

            await reply(
                `❌ *TOURL ERROR*\n\n${error.response?.status || ''} ${error.message}\n\nPlease try again.`
            );
        }
    }
};
        
