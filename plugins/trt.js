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

            // Free Google Translate API (Auto-detect language)
            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(textToTranslate)}`;
            const res = await fetch(url);
            const json = await res.json();

            // Parse the nested array response
            const translatedText = json[0].map(item => item[0]).join('');

            if (!translatedText) throw new Error('Translation failed.');

            await reply(`🌐 *Translated to English:*\n\n${translatedText}\n\n> Powered by 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('Translate error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
