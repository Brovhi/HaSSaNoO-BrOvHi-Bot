import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'vv',
    category: 'Tools',
    description: 'Send image as view once',
    aliases: ['viewonce', 'once'],
    usage: '.vv (reply to an image)',

    async run({ m, sock, reply }) {
        try {
            // 🔍 Check for image (direct or quoted)
            const isDirect = m.type === 'imageMessage';
            const isQuoted = m.quoted && (
                m.quoted.type === 'imageMessage' ||
                m.quoted.mtype === 'imageMessage' ||
                m.quoted.message?.imageMessage ||
                m.quoted.imageMessage
            );

            if (!isDirect && !isQuoted) {
                return await reply(
                    '❌ *Reply to an image* with *.vv* to send it as View Once.\n\n*Example:* Send image → reply `.vv`'
                );
            }

            try { if (m.react) await m.react('⏳'); } catch(e) {}

            // 📥 Download image
            let buffer;

            // Try framework's download method first
            const target = isQuoted ? m.quoted : m;
            if (typeof target.download === 'function') {
                buffer = await target.download();
            }
            // Fallback to Baileys native
            else {
                const key = target.key || m.key;
                const message =
                    target.message ||
                    (target.imageMessage ? { imageMessage: target.imageMessage } : null) ||
                    m.message;

                buffer = await downloadMediaMessage(
                    { key, message },
                    'buffer',
                    {},
                    { logger: console }
                );
            }

            if (!buffer || buffer.length === 0) {
                throw new Error('Could not download image.');
            }

            // 📤 Send as View Once
            await sock.sendMessage(
                m.chat || m.from,
                {
                    image: buffer,
                    viewOnce: true,
                    caption: '👁️ View Once',
                },
                { quoted: m }
            );

            try { if (m.react) await m.react('✅'); } catch(e) {}

        } catch (err) {
            console.error('VV Plugin Error:', err);
            try { if (m.react) await m.react('❌'); } catch(e) {}
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
