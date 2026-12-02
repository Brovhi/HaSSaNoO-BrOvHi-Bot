import axios from 'axios';

export default {
    name: 'tg',
    category: 'Downloader',
    description: 'Download Telegram sticker packs to WhatsApp',
    aliases: ['telesticker', 'tgsticker'],
    usage: '.tg <telegram_sticker_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();

            if (!url || !/^https?:\/\/t\.me\/addstickers\/[a-zA-Z0-9_]+\/?$/.test(url)) {
                return reply(
                    '🎨 *Telegram Sticker Downloader*\n\n' +
                    '*Usage:* `.tg <link>`\n' +
                    '*Example:* `.tg https://t.me/addstickers/PackName`'
                );
            }

            const botToken = process.env.TG_BOT_TOKEN;

            if (!botToken) {
                return reply('❌ TG_BOT_TOKEN missing in Heroku Config Vars.');
            }

            const packName = url.match(/addstickers\/([a-zA-Z0-9_]+)/)[1];

            await reply('⏳ Fetching Telegram sticker pack...');

            const api = `https://api.telegram.org/bot${botToken}`;

            const setRes = await axios.get(
                `${api}/getStickerSet`,
                { params: { name: packName }, timeout: 20000 }
            );

            if (!setRes.data.ok) {
                throw new Error('Sticker pack not found or inaccessible.');
            }

            const stickers = setRes.data.result.stickers || [];
            const staticStickers = stickers.filter(
                s => !s.is_animated && !s.is_video
            );

            if (!staticStickers.length) {
                return reply('❌ This pack has no supported static stickers.');
            }

            await reply(
                `📦 *${setRes.data.result.title}*\n` +
                `🎨 Found ${staticStickers.length} static stickers.\n` +
                `⏳ Sending stickers...`
            );

            let sent = 0;
            let failed = 0;

            for (const sticker of staticStickers) {
                try {
                    const fileRes = await axios.get(
                        `${api}/getFile`,
                        {
                            params: { file_id: sticker.file_id },
                            timeout: 15000
                        }
                    );

                    if (!fileRes.data.ok) {
                        failed++;
                        continue;
                    }

                    const filePath = fileRes.data.result.file_path;

                    const downloadRes = await axios.get(
                        `https://api.telegram.org/file/bot${botToken}/${filePath}`,
                        {
                            responseType: 'arraybuffer',
                            timeout: 30000
                        }
                    );

                    const buffer = Buffer.from(downloadRes.data);

                    await sock.sendMessage(
                        jid,
                        { sticker: buffer },
                        { quoted: msg }
                    );

                    sent++;

                    // Small delay between messages
                    await new Promise(resolve => setTimeout(resolve, 300));

                } catch (error) {
                    failed++;
                    console.error('Sticker error:', error.message);
                }
            }

            await reply(
                `✅ *Sticker pack completed!*\n\n` +
                `📤 Sent: ${sent}\n` +
                `❌ Failed: ${failed}\n` +
                `📦 Total static stickers: ${staticStickers.length}`
            );

        } catch (err) {
            console.error('Telegram error:', err.message);
            await reply(`❌ *Telegram Error:* ${err.message}`);
        }
    }
};
