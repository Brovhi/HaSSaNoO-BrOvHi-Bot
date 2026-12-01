import axios from 'axios';

export default {
    name: 'tg',
    category: 'Downloader',
    description: 'Download Telegram stickers to WhatsApp',
    aliases: ['telesticker', 'tgsticker'],
    usage: '.tg <telegram_sticker_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();
            if (!url || !url.includes('t.me/addstickers/')) {
                return await reply('🎨 *Telegram Sticker Downloader*\n\n*Usage:* `.tg <link>`\n*Example:* `.tg https://t.me/addstickers/PackName`');
            }

            const botToken = process.env.TELEGRAM_BOT_TOKEN;
            if (!botToken) {
                throw new Error('TELEGRAM_BOT_TOKEN is missing in Heroku Config Vars. Please add it.');
            }

            await reply('⏳ Fetching stickers from Telegram...');

            // 1. Extract pack name from URL
            const packName = url.split('/').pop().split('?')[0];

            // 2. Get Sticker Set info from Telegram API
            const setRes = await axios.get(`https://api.telegram.org/bot${botToken}/getStickerSet?name=${packName}`);
            
            if (!setRes.data.ok) {
                throw new Error('Invalid sticker pack or Telegram API error.');
            }

            const stickers = setRes.data.result.stickers;
            if (!stickers || stickers.length === 0) {
                throw new Error('No stickers found in this pack.');
            }

            // Sirf pehli 3 stickers bhejenge taake spam na ho
            const stickersToSend = stickers.slice(0, 3);

            for (const sticker of stickersToSend) {
                // 3. Get File Path
                const fileRes = await axios.get(`https://api.telegram.org/bot${botToken}/getFile?file_id=${sticker.file_id}`);
                
                if (!fileRes.data.ok) continue;

                const filePath = fileRes.data.result.file_path;

                // 4. Download Sticker
                const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${filePath}`;
                const imgRes = await axios.get(downloadUrl, { responseType: 'arraybuffer' });
                const buffer = Buffer.from(imgRes.data);

                // 5. Send to WhatsApp
                // Note: Agar sticker animated (.tgs) hai toh WhatsApp direct support nahi karta.
                // Isliye hum check kar rahe hain ke file webp hai ya nahi.
                if (filePath.endsWith('.webp')) {
                    await sock.sendMessage(jid, { sticker: buffer }, { quoted: msg });
                } else {
                    // Agar animated ya video sticker hai, toh abhi ke liye skip kar dein
                    console.log('Skipped non-webp sticker:', filePath);
                }
            }

        } catch (err) {
            console.error('Telegram error:', err.message);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
