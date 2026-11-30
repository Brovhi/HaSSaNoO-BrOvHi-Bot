export default {
    name: 'tt',
    category: 'General',
    description: 'Download TikTok video',
    
    async run({ m, msg, reply, args }) {
        try {
            // 🛡️ args (command ke baad ke words) se link dhoondein
            let link = null;
            if (args && Array.isArray(args)) {
                link = args.find(a => a.includes('http'));
            }
            
            // Agar args mein na mile toh message text se dhoondein
            if (!link && m && m.body) {
                const match = m.body.match(/(https?:\/\/[^\s]+)/g);
                if (match) link = match[0];
            }

            if (!link || !link.includes('tiktok')) {
                return await reply('⚠️ Please provide a TikTok link. Example: .tt <link>');
            }

            await reply('⏳ Downloading...');

            // API Request
            const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(link)}`);
            const json = await res.json();

            if (json.code !== 0) throw new Error('Video not found or private.');

            // Buffer Download
            const videoRes = await fetch(json.data.play);
            const buffer = Buffer.from(await videoRes.arrayBuffer());

            await reply({ video: buffer, caption: 'Downloaded by HaSSaN BrOvHi 👑' });

        } catch (err) {
            console.error(err);
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
