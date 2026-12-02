import axios from 'axios';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export default {
    name: 'tg',
    category: 'Downloader',
    description: 'Download Telegram sticker packs to WhatsApp',
    aliases: ['telesticker', 'tgsticker'],
    usage: '.tg <telegram_sticker_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();
            const match = url?.match(
                /^https?:\/\/t\.me\/addstickers\/([a-zA-Z0-9_]+)\/?$/
            );

            if (!match) {
                return reply(
                    '🎨 *Telegram Sticker Downloader*\n\n' +
                    'Usage: `.tg <link>`\n' +
                    'Example: `.tg https://t.me/addstickers/HANGSEED_Mood`'
                );
            }

            const token = process.env.TG_BOT_TOKEN;

            if (!token) {
                return reply('❌ TG_BOT_TOKEN missing in Heroku Config Vars.');
            }

            const api = `https://api.telegram.org/bot${token}`;
            const packName = match[1];

            await reply('⏳ Fetching Telegram sticker pack...');

            const response = await axios.get(`${api}/getStickerSet`, {
                params: { name: packName },
                timeout: 20000
            });

            if (!response.data.ok) {
                throw new Error(
                    response.data.description || 'Unable to fetch pack.'
                );
            }

            const pack = response.data.result;
            const stickers = pack.stickers || [];

            if (!stickers.length) {
                return reply('❌ This sticker pack is empty.');
            }

            // Detect sticker format
            const getFormat = sticker => {
                if (sticker.format) return sticker.format;
                if (sticker.is_animated) return 'animated';
                if (sticker.is_video) return 'video';
                return 'static';
            };

            const staticStickers = stickers.filter(
                s => getFormat(s) === 'static'
            );

            const animated = stickers.filter(
                s => getFormat(s) === 'animated'
            );

            const videos = stickers.filter(
                s => getFormat(s) === 'video'
            );

            // Diagnostic logs
            console.log('TG PACK DEBUG:', JSON.stringify({
                title: pack.title,
                total: stickers.length,
                static: staticStickers.length,
                animated: animated.length,
                video: videos.length,
                firstSticker: stickers[0]
            }, null, 2));

            await reply(
                `📦 *${pack.title}*\n\n` +
                `🎨 Total: ${stickers.length}\n` +
                `🖼️ Static: ${staticStickers.length}\n` +
                `🎞️ Animated: ${animated.length}\n` +
                `🎥 Video: ${videos.length}\n\n` +
                `⏳ Starting download...`
            );

            let sent = 0;
            let failed = 0;

            for (let i = 0; i < staticStickers.length; i++) {
                const sticker = staticStickers[i];

                try {
                    const fileResponse = await axios.get(`${api}/getFile`, {
                        params: { file_id: sticker.file_id },
                        timeout: 15000
                    });

                    if (!fileResponse.data.ok) {
                        failed++;
                        continue;
                    }

                    const filePath = fileResponse.data.result.file_path;

                    const download = await axios.get(
                        `https://api.telegram.org/file/bot${token}/${filePath}`,
                        {
                            responseType: 'arraybuffer',
                            timeout: 30000,
                            maxContentLength: 10 * 1024 * 1024
                        }
                    );

                    const buffer = Buffer.from(download.data);

                    await sock.sendMessage(
                        jid,
                        { sticker: buffer },
                        { quoted: msg }
                    );

                    sent++;
                    await sleep(400);

                } catch (error) {
                    failed++;
                    console.error(
                        `TG sticker ${i + 1} error:`,
                        error.message
                    );
                }
            }

            await reply(
                `✅ *Telegram Pack Finished!*\n\n` +
                `📦 Pack: ${pack.title}\n` +
                `🎨 Total: ${stickers.length}\n` +
                `📤 Sent: ${sent}\n` +
                `❌ Failed: ${failed}\n` +
                `🎞️ Animated skipped: ${animated.length}\n` +
                `🎥 Video skipped: ${videos.length}\n\n` +
                `✨ HaSSaNoO BrOvHi MD Bot`
            );

        } catch (error) {
            console.error('Telegram downloader error:', error.message);
            await reply(`❌ *Telegram Error:* ${error.message}`);
        }
    }
};
                        
