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
            if (!url || !url.includes('t.me/')) {
                return await reply('🎨 *Telegram Sticker Downloader*\n\n*Usage:* `.tg <link>`\n*Example:* `.tg https://t.me/addstickers/PackName`');
            }

            await reply('⏳ Fetching stickers from Telegram...');

            let stickers = [];

            // API 1: Siputzx Telegram API
            try {
                const res = await axios.get(`https://api.siputzx.my.id/api/d/telesticker?url=${encodeURIComponent(url)}`, { timeout: 20000 });
                if (res.data?.status && res.data?.result) {
                    stickers = res.data.result;
                }
            } catch (e) { console.log('TG API 1 failed'); }

            // API 2: Nexoracle Fallback
            if (stickers.length === 0) {
                try {
                    const res = await axios.get(`https://api.nexoracle.com/downloader/telesticker?apikey=free&url=${encodeURIComponent(url)}`, { timeout: 20000 });
                    if (res.data?.status && res.data?.result) {
                        stickers = res.data.result;
                    }
                } catch (e) { console.log('TG API 2 failed'); }
            }

            if (!stickers || stickers.length === 0) {
                throw new Error('No stickers found. The link might be invalid or the pack is empty.');
            }

            // Sirf pehli 3 stickers bhejenge taake spam na ho
            const stickersToSend = stickers.slice(0, 3);

            for (let i = 0; i < stickersToSend.length; i++) {
                const stickerUrl = stickersToSend[i];
                
                // Sticker download karein
                const stickerRes = await axios.get(stickerUrl, { responseType: 'arraybuffer' });
                const buffer = Buffer.from(stickerRes.data);

                // WhatsApp par sticker bhejein
                await sock.sendMessage(jid, { 
                    sticker: buffer 
                }, { quoted: msg });
            }

        } catch (err) {
            console.error('Telegram error:', err.message);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
