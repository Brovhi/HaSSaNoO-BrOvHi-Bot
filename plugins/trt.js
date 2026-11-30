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

            // MyMemory API (100% Free, No keys, No HTML errors)
            const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(textToTranslate)}&langpair=auto|en`;
            const res = await fetch(url);
            const json = await res.json();

            if (!json.responseData || !json.responseData.translatedText) {
                throw new Error('Translation failed. Service might be busy.');
            }

            await reply(`🌐 *Translated to English:*\n\n${json.responseData.translatedText}\n\n> Powered by 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('Translate error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
