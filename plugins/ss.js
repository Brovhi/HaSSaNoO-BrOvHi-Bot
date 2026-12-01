export default {
    name: 'ss',
    category: 'Tools',
    description: 'Take a screenshot of any website',
    aliases: ['ssweb', 'screenshot'],
    usage: '.ss <website_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            let url = args[0]?.trim();
            if (!url) return await reply('📸 *Website Screenshot*\n\n*Usage:* `.ss google.com`');
            
            // Agar user ne http:// nahi lagaya toh laga dein
            if (!url.startsWith('http')) {
                url = 'https://' + url;
            }

            await reply('⏳ Taking screenshot, please wait...');

            // Siputzx Screenshot API
            const apiUrl = `https://api.siputzx.my.id/api/tools/ssweb?url=${encodeURIComponent(url)}`;
            const res = await fetch(apiUrl);
            
            if (!res.ok) throw new Error('Screenshot server is down.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, { 
                image: buffer, 
                caption: `📸 *Screenshot:* ${url}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('SS error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
