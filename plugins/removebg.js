import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'removebg',
    category: 'Tools',
    description: 'Remove background from an image',
    aliases: ['nobg', 'rmbg'],
    usage: '.removebg (reply to an image)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            if (!quoted?.message) {
                return await reply('🪄 Reply to an *image* with `.removebg`');
            }

            let qMsg = quoted.message;
            if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;

            if (!qMsg?.imageMessage) {
                return await reply('❌ The replied message must be an image.');
            }

            await reply('⏳ Removing background, please wait...');

            const target = {
                key: { remoteJid: jid, id: quoted.id, participant: quoted.participant },
                message: qMsg,
            };

            const buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });
            
            // Step 1: Upload image to get a URL (Nexoracle API needs a URL)
            const formData = new FormData();
            formData.append('reqtype', 'fileupload');
            formData.append('fileToUpload', new Blob([buffer]), `image.jpg`);

            const uploadRes = await fetch('https://catbox.moe/user/api.php', {
                method: 'POST',
                body: formData
            });
            const imageUrl = await uploadRes.text();

            if (!imageUrl.startsWith('http')) throw new Error('Failed to upload image to server.');

            // Step 2: Call Background Remover API
            const removeUrl = `https://api.nexoracle.com/image-creative/remove-bg?apikey=free&url=${encodeURIComponent(imageUrl)}`;
            const resultRes = await fetch(removeUrl);
            const json = await resultRes.json();

            if (!json.status || !json.result) throw new Error('Background remover server is busy.');

            // Step 3: Send the result
            await sock.sendMessage(jid, { 
                image: { url: json.result },
                caption: `🪄 *Background Removed*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('RemoveBG error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
