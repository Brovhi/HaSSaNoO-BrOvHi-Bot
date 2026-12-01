export default {
    name: 'news',
    category: 'Tools',
    description: 'Get latest news headlines',
    aliases: ['khabar', 'headlines'],
    usage: '.news <topic>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const topic = args.join(' ') || 'Pakistan';
            await reply(`📰 Fetching latest news for *${topic}*...`);

            // Free News API (No key needed for this specific endpoint)
            const apiUrl = `https://saurav.tech/NewsAPI/everything/cnn.json`; // Fallback fixed API
            
            // Using a simpler free RSS-to-JSON converter for custom topics
            const res = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=https://news.google.com/rss/search?q=${encodeURIComponent(topic)}&hl=en-PK&gl=PK&ceid=PK:en`);
            const json = await res.json();

            if (!json.items || json.items.length === 0) throw new Error('No news found for this topic.');

            const articles = json.items.slice(0, 5);
            let text = `📰 *Top News for: ${topic}*\n\n`;

            articles.forEach((article, index) => {
                text += `*${index + 1}. ${article.title}*\n`;
                text += `🔗 ${article.link}\n\n`;
            });

            text += `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;
            await reply(text);

        } catch (err) {
            console.error('News error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
