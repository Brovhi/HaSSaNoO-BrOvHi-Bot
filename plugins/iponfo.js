export default {
    name: 'ipinfo',
    category: 'Tools',
    description: 'Get details of an IP address',
    aliases: ['ip'],
    usage: '.ipinfo <ip_address>',
    async run({ args, reply }) {
        try {
            const ip = args[0];
            if (!ip) return await reply('🌐 *Usage:* `.ipinfo 8.8.8.8`');
            
            const res = await fetch(`http://ip-api.com/json/${ip}`);
            const data = await res.json();
            
            if (data.status === 'fail') throw new Error('Invalid IP Address.');
            
            await reply(`🌐 *IP Info for ${ip}*\n\n📍 *Country:* ${data.country}\n🏙️ *City:* ${data.city}\n📡 *ISP:* ${data.isp}\n🕒 *Timezone:* ${data.timezone}`);
        } catch (err) { await reply(`❌ *Error:* ${err.message}`); }
    }
};
