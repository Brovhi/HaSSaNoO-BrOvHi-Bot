import { translate } from 'node-google-translator';

export default {
    name: 'trt',
    category: 'Tools',
    description: 'Translate any language to English',
    aliases: ['translate', 'eng'],
    usage: '.trt <text> (or reply to a message)',

    async run({ sock, msg, jid, args, quoted, reply }) {
        try {
            let textToTranslate = args.join(' ');

            // If no text typed, check if they replied to a message
            if (!textToTranslate && quoted?.message) {
                const qMsg = quoted.message;
                textToTranslate = 
                    qMsg.conversation || 
                    qMsg.extendedTextMessage?.text || 
                    qMsg.imageMessage?.caption || 
                    '';
            }

            if (!textToTranslate) {
                return await reply('🌐 *Translator*\n\n*Usage:* `.trt <text>`\n*Or reply to any message with* `.trt`');
            }

            await reply('⏳ Translating to English...');

            // Use the robust library (no API key needed)
            const result = await translate(textToTranslate, { to: 'en' });

            if (!result || !result.text) {
                throw new Error('Translation failed. The service might be busy.');
            }

            await reply(`🌐 *Translated to English:*\n\n${result.text}\n\n> Powered by 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('Translate error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
