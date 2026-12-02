import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'tourl',
    aliases: ['geturl', 'upload'],
    category: 'Tools',
    description: 'Convert WhatsApp media into a direct URL',
    usage: '.tourl',

    async run({ sock, msg, jid, reply }) {
        try {
            const context =
                msg.message?.extendedTextMessage?.contextInfo;

            const quotedMessage = context?.quotedMessage;
            const currentMessage = msg.message;

            const unwrap = (message) => {
                let m = message;

                while (
                    m?.ephemeralMessage?.message ||
                    m?.viewOnceMessage?.message ||
                    m?.viewOnceMessageV2?.message
                ) {
                    m =
                        m.ephemeralMessage?.message ||
                        m.viewOnceMessage?.message ||
                        m.viewOnceMessageV2?.message;
                }

                return m;
            };

            const mediaTypes = {
                imageMessage: 'jpg',
                videoMessage: 'mp4',
                audioMessage: 'ogg',
                stickerMessage: 'webp',
                documentMessage: 'bin'
            };

            let media = unwrap(currentMessage);
            let targetKey = msg.key;
            let extension = null;

            let selected = Object.keys(mediaTypes).find(
                key => media?.[key]
            );

            if (!selected && quotedMessage) {
                media = unwrap(quotedMessage);
                selected = Object.keys(mediaTypes).find(
                    key => media?.[key]
                );

                targetKey = {
                    remoteJid: jid,
                    id: context.stanzaId,
                    participant: context.participant
                };
            }

            if (!selected) {
                return reply(
                    '🔗 Reply to an image, video, audio, sticker or document with .tourl'
                );
            }

            const mediaContent = media[selected];
            extension = mediaContent.mimetype?.includes('pdf')
                ? 'pdf'
                : mediaTypes[selected];

            await reply('⏳ Downloading media...');

            const buffer = await downloadMediaMessage(
                {
                    key: targetKey,
                    message: media
                },
                'buffer',
                {},
                {
                    logger: console,
                    reuploadRequest: sock.updateMediaMessage
                }
            );

            if (!buffer?.length) {
                throw new Error('Media download failed.');
            }

            await reply('☁️ Uploading to Catbox...');

            const form = new FormData();

            form.append('reqtype', 'fileupload');
            form.append(
                'fileToUpload',
                new Blob([buffer]),
                `hassan.${extension}`
            );

            const response = await fetch(
                'https://catbox.moe/user/api.php',
                {
                    method: 'POST',
                    body: form,
                    signal: AbortSignal.timeout(120000)
                }
            );

            if (!response.ok) {
                throw new Error(`Catbox HTTP ${response.status}`);
            }

            const url = (await response.text()).trim();

            if (!url.startsWith('https://')) {
                throw new Error(`Catbox response: ${url}`);
            }

            await reply(
                `✅ *UPLOAD SUCCESSFUL!*\n\n` +
                `🔗 *DIRECT LINK:*\n${url}\n\n` +
                `👑 HaSSaNoO BrOvHi MD Bot`
            );

        } catch (error) {
            console.error('[TOURL]', error);

            await reply(
                `❌ URL Maker Error:\n${error.message}`
            );
        }
    }
};
