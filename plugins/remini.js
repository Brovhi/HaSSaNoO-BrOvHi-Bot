import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'remini',
    category: 'Tools',
    description: 'Enhance image quality using AI',
    aliases: ['hd', 'enhance'],
    usage: '.remini (reply to an image)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            if (!quoted?.message) return await reply('🪄 Reply to an *image* with `.remini`');
            
            let qMsg = quoted.message;
            if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
            if (!qMsg?.imageMessage) return await reply('❌ The replied message must be an image.');

            await reply('⏳ Enhancing image quality...');

            const buffer = await downloadMediaMessage(
                { key: { remoteJid: jid, id: quoted.id, participant: quoted.participant }, message: qMsg }, 
                'buffer', {}, { logger: console }
            );

            // Upload to get URL
            const formData = new FormData();
            formData.append('reqtype', 'fileupload');
            formData.append('fileToUpload', new Blob([buffer]), `image.jpg`);
            const uploadRes = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: formData });
            const imageUrl = await uploadRes.text();

            if (!imageUrl.startsWith('http')) throw new Error('Upload failed.');

            // Enhance API
            const resultRes = await fetch(`https://api.nexoracle.com/image-creative/remini?apikey=free&url=${encodeURIComponent(imageUrl)}`);
            const json = await resultRes.json();

            if (!json.status || !json.result) throw new Error('Server busy. Try again.');

            await sock.sendMessage(jid, { 
                image: { url: json.result },
                caption: `🪄 *Enhanced by AI*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('Remini error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
