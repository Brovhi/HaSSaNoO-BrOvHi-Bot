export default {
    name: 'persona',
    category: 'Tools',
    description: 'Generate a fake identity for privacy',
    aliases: ['fakeid', 'identity'],
    usage: '.persona',
    async run({ sock, msg, jid, reply }) {
        try {
            await reply('⏳ Generating a fake identity...');

            const res = await fetch('https://randomuser.me/api/');
            const json = await res.json();
            const data = json.results[0];

            const caption = 
                `🕵️ *Fake Identity Generated*\n\n` +
                `👤 *Name:* ${data.name.title} ${data.name.first} ${data.name.last}\n` +
                `⚧ *Gender:* ${data.gender}\n` +
                `🎂 *Age:* ${data.dob.age} years\n\n` +
                `📧 *Email:* ${data.email}\n` +
                `📱 *Phone:* ${data.phone}\n\n` +
                `🏠 *Address:*\n${data.location.street.number} ${data.location.street.name}\n${data.location.city}, ${data.location.state}\n${data.location.country} - ${data.location.postcode}\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            await sock.sendMessage(jid, { image: { url: data.picture.large }, caption }, { quoted: msg });
        } catch (err) {
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
