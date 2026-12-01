export default {
    name: 'fakeaddress',
    category: 'Tools',
    description: 'Generate a random fake address',
    aliases: ['fakeadd', 'myaddress'],
    usage: '.fakeaddress',

    async run({ sock, msg, jid, reply }) {
        try {
            await reply('⏳ Generating a fake address...');

            // Random Data API (Free)
            const res = await fetch('https://random-data-api.com/api/v2/addresses');
            const data = await res.json();

            const caption = 
                `🏠 *Fake Identity Address*\n\n` +
                `📍 *Street:* ${data.street_address}\n` +
                `🏙️ *City:* ${data.city}\n` +
                `🗺️ *State:* ${data.state}\n` +
                `🌍 *Country:* ${data.country}\n` +
                `📮 *Zip Code:* ${data.zip_code}\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            await reply(caption);
        } catch (err) {
            console.error('FakeAddress error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
