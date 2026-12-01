import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';

export default {
    name: 'steal',
    category: 'Tools',
    description: 'Steal a sticker and change its pack name',
    aliases: ['take', 'snatch'],
    usage: '.steal <pack_name> | <author_name>',

    async run({ sock, msg, jid, quoted, args, reply }) {
        try {
            if (!quoted?.message?.stickerMessage) {
                return await reply('🎭 Reply to a *sticker* with `.steal My Pack | My Name`');
            }

            await reply('⏳ Stealing sticker...');

            // Get custom pack name and author
            const text = args.join(' ');
            let packName = 'HaSSaN BrOvHi';
            let authorName = '👑 BrovHi 👑';

            if (text.includes('|')) {
                const parts = text.split('|');
                packName = parts[0].trim();
                authorName = parts[1].trim();
            } else if (text) {
                packName = text;
            }

            // Download sticker
            const target = {
                key: { remoteJid: jid, id: quoted.id, participant: quoted.participant },
                message: quoted.message,
            };
            const buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });

            // Create new sticker with custom metadata
            const sticker = await new Sticker(buffer)
                .setPack(packName)
                .setAuthor(authorName)
                .setType(StickerTypes.FULL)
                .setQuality(100)
                .toBuffer();

            await sock.sendMessage(jid, { sticker }, { quoted: msg });

        } catch (err) {
            console.error('Steal error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
