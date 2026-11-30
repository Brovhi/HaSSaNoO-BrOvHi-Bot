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

            let translatedText = '';

            // Try PopCat API first (Very reliable, Auto-detect)
            try {
                const res = await fetch(`https://api.popcat.xyz/translate?to=en&text=${encodeURIComponent(textToTranslate)}`);
                const json = await res.json();
                if (json.translated) translatedText = json.translated;
            } catch (e) {
                console.log('PopCat failed, trying Google...');
            }

            // Fallback to Google API if PopCat fails
            if (!translatedText) {
                const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(textToTranslate)}`;
                const res = await fetch(url, {
                    headers: { 'User-Agent': 'Mozilla/5.0' }
                });
                const json = await res.json();
                translatedText = json[0].map(item => item[0]).join('');
            }

            if (!translatedText) {
                throw new Error('Translation failed. Please try again.');
            }

            await reply(`🌐 *Translated to English:*\n\n${translatedText}\n\n> Powered by 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('Translate error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
