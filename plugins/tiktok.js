export default {
    name: 'tt',
    category: 'Downloader',
    description: 'Download TikTok video',
    
    async run({ m, message, msg, reply, args, text }) {
        try {
            let url = null;

            // 🛡️ 1. Pehle args check karein (Command ke baad ki cheezein)
            if (args && Array.isArray(args)) {
                url = args.find(a => String(a).includes('http'));
            }

            // 🛡️ 2. Agar args mein nahi mila, toh text ko String banakar check karein
            if (!url) {
                const raw = String(m?.body || message?.body || text || '');
                if (raw.includes('http')) {
                    url = raw.split(' ').find(word => word.includes('http'));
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
            console.error('TikTok Error:', err);
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
