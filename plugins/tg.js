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
                return await reply('❌ *Error:* TELEGRAM_BOT_TOKEN missing in Heroku Config Vars.');
            }

            await reply('⏳ Fetching stickers from Telegram...');

            // Sahi tarike se Pack Name nikaalein
            const match = url.match(/addstickers\/([a-zA-Z0-9_]+)/);
            if (!match) return await reply('❌ Invalid Telegram sticker link.');
            const packName = match[1];

            // Telegram API Call (Timeout ke sath)
            const setRes = await axios.get(`https://api.telegram.org/bot${botToken}/getStickerSet?name=${packName}`, { timeout: 15000 });
            
            if (!setRes.data.ok) {
                throw new Error('Invalid sticker pack or API error.');
            }

            const stickers = setRes.data.result.stickers;
            
            // 🔍 Filter karein: Sirf static stickers (webp) rakhein
            const staticStickers = stickers.filter(s => !s.is_animated && !s.is_video);

            if (staticStickers.length === 0) {
                return await reply('❌ *Error:* Yeh pack sirf animated ya video stickers ka hai. WhatsApp bot abhi sirf static stickers support karta hai.');
            }

            // Sirf pehli 3 static stickers bhejenge
            const stickersToSend = staticStickers.slice(0, 3);

            for (const sticker of stickersToSend) {
                // File Path nikaalein
                const fileRes = await axios.get(`https://api.telegram.org/bot${botToken}/getFile?file_id=${sticker.file_id}`);
                
                if (!fileRes.data.ok) continue;

                const filePath = fileRes.data.result.file_path;
                const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${filePath}`;

                // Sticker download karein
                const imgRes = await axios.get(downloadUrl, { responseType: 'arraybuffer' });
                const buffer = Buffer.from(imgRes.data);

                // WhatsApp par bhejein
                await sock.sendMessage(jid, { sticker: buffer }, { quoted: msg });
            }

        } catch (err) {
            console.error('Telegram error:', err.message);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
