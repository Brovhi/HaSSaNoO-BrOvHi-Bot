export default {
    name: 'trt',
    category: 'Tools',
    description: 'Translate any language to English',
    aliases: ['translate', 'eng'],
    usage: '.trt <text> (or reply to a message)',

    async run({ sock, msg, jid, args, quoted, reply }) {
        try {
            let textToTranslate = args.join(' ');

            // Agar text nahi likha, toh reply kiye gaye message ko check karein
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

            // Google Translate API with Browser User-Agent (Fixes the HTML error)
            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(textToTranslate)}`;
            
            const res = await fetch(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36'
                }
            });

            const json = await res.json();

            // Extract the translated text from Google's array response
            const translatedText = json[0].map(item => item[0]).join('');

            if (!translatedText) {
                throw new Error('Translation failed. Service might be busy.');
            }

            await reply(`🌐 *Translated to English:*\n\n${translatedText}\n\n> Powered by 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('Translate error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
