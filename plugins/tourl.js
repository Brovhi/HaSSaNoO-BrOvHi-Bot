import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'tourl',
    aliases: ['geturl', 'upload'],
    category: 'Tools',
    description: 'Convert image and video to URL',
    usage: '.tourl',

    async run({ sock, msg, jid, reply }) {
        try {
            const context =
                msg.message?.extendedTextMessage?.contextInfo;

            const quoted = context?.quotedMessage;

            const unwrap = (m) => {
                while (m) {
                    if (m.ephemeralMessage?.message) {
                        m = m.ephemeralMessage.message;
                    } else if (m.viewOnceMessage?.message) {
                        m = m.viewOnceMessage.message;
                    } else if (m.viewOnceMessageV2?.message) {
                        m = m.viewOnceMessageV2.message;
                    } else {
                        break;
                    }
                }
                return m;
            };

            const current = unwrap(msg.message);
            const quotedContent = unwrap(quoted);

            const types = {
                imageMessage: 'jpg',
                videoMessage: 'mp4'
            };

            let media = current;
            let key = msg.key;
            let type = Object.keys(types).find(k => media?.[k]);

            if (!type && quotedContent) {
                media = quotedContent;
                type = Object.keys(types).find(k => media?.[k]);

                key = {
                    remoteJid: jid,
                    id: context.stanzaId,
                    participant: context.participant
                };
            }

            if (!type) {
                return reply(
                    '🔗 Reply to an image or video with .tourl'
                );
            }

            await reply('⏳ Downloading media...');

            const buffer = await downloadMediaMessage(
                { key, message: media },
                'buffer',
                {},
                { logger: console }
            );

            if (!buffer?.length) {
                throw new Error('Media download failed.');
            }

            await reply('☁️ Uploading media...');

            const form = new FormData();
            form.append('reqtype', 'fileupload');
            form.append(
                'fileToUpload',
                new Blob([buffer]),
                `upload.${types[type]}`
            );

            const response = await fetch(
                'https://catbox.moe/user/api.php',
                {
                    method: 'POST',
                    body: form,
                    signal: AbortSignal.timeout(90000)
                }
            );

            const result = (await response.text()).trim();

            if (!response.ok || !result.startsWith('https://')) {
                throw new Error(
                    `Upload rejected: HTTP ${response.status} - ${result.slice(0, 150)}`
                );
            }

            await reply(
                `✅ *UPLOAD SUCCESSFUL!*\n\n` +
                `🔗 ${result}\n\n` +
                `👑 HaSSaNoO BrOvHi MD Bot`
            );

        } catch (error) {
            console.error('[TOURL ERROR]', error);
            await reply(`❌ URL Maker: ${error.message}`);
        }
    }
};
