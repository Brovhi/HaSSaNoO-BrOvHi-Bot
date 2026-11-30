export default {
    name: 'tt',
    category: 'General',
    description: 'Download TikTok video',
    
    async run({ m, message, msg, reply, args, text }) {
        try {
            const msgObj = m || message || msg;
            let url = null;

            // 🛡️ 1. Check args (Array)
            if (args && Array.isArray(args)) {
                url = args.find(a => typeof a === 'string' && a.includes('http'));
            }

            // 🛡️ 2. Check text (String check taake match crash na kare)
            if (!url) {
                let rawText = "";
                if (typeof text === 'string') rawText = text;
                else if (msgObj?.message?.conversation) rawText = msgObj.message.conversation;
                else if (msgObj?.message?.extendedTextMessage?.text) rawText = msgObj.message.extendedTextMessage.text;
                
                if (typeof rawText === 'string' && rawText.length > 0) {
                    const match = rawText.match(/(https?:\/\/[^\s]+)/g);
                    if (match) url = match[0];
                }
            }

            if (!url || !url.includes('tiktok')) {
                return await reply('⚠️ Please provide a TikTok link. Example: .tt <link>');
            }

            await reply('⏳ Downloading...');

            const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`);
            const json = await res.json();

            if (json.code !== 0) throw new Error('Video not found or private.');

            const videoRes = await fetch(json.data.play);
            const buffer = Buffer.from(await videoRes.arrayBuffer());

            await reply({ video: buffer, caption: 'Downloaded by HaSSaN BrOvHi 👑' });

        } catch (err) {
            console.error(err);
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
