import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'tourl',
    category: 'Tools',
    description: 'Convert image or video to a direct link',
    aliases: ['geturl', 'upload', 'link'],
    usage: '.tourl (reply to image/video)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            let target = null;
            let fileExt = 'png'; // default

            const content = msg?.message;
            const inner = content?.ephemeralMessage?.message || content;

            // Check direct media
            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
                fileExt = 'jpg';
            } else if (inner?.videoMessage) {
                target = { key: msg.key, message: inner };
                fileExt = 'mp4';
            } 
            // Check quoted media
            else if (quoted?.message) {
                let qMsg = quoted.message;
                if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
                if (qMsg.viewOnceMessage) qMsg = qMsg.viewOnceMessage.message;

                if (qMsg?.imageMessage) {
                    target = {
                        key: { remoteJid: jid, id: quoted.id, participant: quoted.participant },
                        message: qMsg,
                    };
                    fileExt = 'jpg';
                } else if (qMsg?.videoMessage) {
                    target = {
                        key: { remoteJid: jid, id: quoted.id, participant: quoted.participant },
                        message: qMsg,
                    };
                    fileExt = 'mp4';
                }
            }

            if (!target) {
                return await reply('🔗 *Media to Link*\n\nReply to an *image* or *video* with `.tourl` to get a direct link.');
            }

            await reply('⏳ Uploading media to server...');

            // 1. Download the media
            const buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });
            if (!buffer?.length) throw new Error('Failed to download media.');

            // 2. Prepare for upload
            const formData = new FormData();
            formData.append('reqtype', 'fileupload');
            formData.append('fileToUpload', new Blob([buffer]), `file.${fileExt}`);

            // 3. Upload to Catbox
            const res = await fetch('https://catbox.moe/user/api.php', {
                method: 'POST',
                body: formData
            });

            if (!res.ok) throw new Error('Upload failed. Server might be busy.');
            
            // Catbox returns the URL as plain text
            const mediaUrl = await res.text();

            if (!mediaUrl.startsWith('https://')) {
                throw new Error('Failed to generate link.');
            }

            await reply(`✅ *Upload Successful!*\n\n🔗 *Direct Link:*\n${mediaUrl}\n\n> Powered by 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('ToURL error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
