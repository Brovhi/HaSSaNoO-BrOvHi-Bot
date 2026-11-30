export default {
    name: 'tt',
    category: 'General',
    description: 'Download TikTok video',
    
    async run({ m, msg, reply, text }) {
        try {
            let link = text ? text.match(/(https?:\/\/[^\s]+)/g) : null;
            if (!link || !link[0].includes('tiktok')) {
                return await reply('⚠️ Please provide a TikTok link.');
            }

            const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(link[0])}`);
            const json = await res.json();

            if (json.code !== 0) throw new Error('Video not found');

            const videoRes = await fetch(json.data.play);
            const buffer = Buffer.from(await videoRes.arrayBuffer());

            await reply({ video: buffer, caption: 'Downloaded by HaSSaN BrOvHi 👑' });
        } catch (err) {
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
