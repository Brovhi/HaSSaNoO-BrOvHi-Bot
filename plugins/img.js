export default {
    name: 'img',
    category: 'Tools',
    description: 'Search and download images from Pinterest/Google',
    aliases: ['image', 'pinterest', 'pic', 'gimage'],
    usage: '.img <search_query>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args.join(' ').trim();
            
            if (!query) {
                return await reply('📸 *Image Search*\n\n*Usage:* `.img <query>`\n*Example:* `.img Hassan Brovhi`');
            }

            await reply(`🔍 Searching images for "${query}"...`);

            let imageUrls = [];

            // 🟢 API 1: Siputzx Pinterest API
            try {
                const res1 = await fetch(`https://api.siputzx.my.id/api/s/pinterest?query=${encodeURIComponent(query)}`);
                const json1 = await res1.json();
                
                if (json1.status && json1.data && Array.isArray(json1.data)) {
                    // Extract URLs from the response
                    imageUrls = json1.data.map(item => item.image_url || item.url).filter(url => url && url.startsWith('http'));
                }
            } catch (e) { 
                console.log('API 1 failed'); 
            }

            // 🟢 API 2: Nexoracle Fallback
            if (imageUrls.length === 0) {
                try {
                    const res2 = await fetch(`https://api.nexoracle.com/search/pinterest?apikey=free&q=${encodeURIComponent(query)}`);
                    const json2 = await res2.json();
                    
                    if (json2.status && json2.result && Array.isArray(json2.result)) {
                        imageUrls = json2.result.filter(url => typeof url === 'string' && url.startsWith('http'));
                    }
                } catch (e) { 
                    console.log('API 2 failed'); 
                }
            }

            // Agar koi image nahi mili
            if (imageUrls.length === 0) {
                throw new Error('No images found. Please try a different keyword.');
            }

            // Hum sirf pehli 3 images bhejenge taake spam na ho
            const imagesToSend = imageUrls.slice(0, 3);

            for (let i = 0; i < imagesToSend.length; i++) {
                const imgUrl = imagesToSend[i];
                
                // Image ko buffer mein download karein
                const imgRes = await fetch(imgUrl);
                if (!imgRes.ok) continue;
                const buffer = Buffer.from(await imgRes.arrayBuffer());

                // Image send karein
                await sock.sendMessage(jid, {
                    image: buffer,
                    caption: `📸 *Result ${i + 1}* for: ${query}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`
                }, { quoted: msg });
            }

        } catch (err) {
            console.error('IMG Search error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
