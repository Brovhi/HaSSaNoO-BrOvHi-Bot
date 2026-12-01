export default {
    name: 'prayer',
    category: 'Islamic',
    description: 'Get daily prayer times for any city',
    aliases: ['namaz', 'salah'],
    usage: '.prayer <city>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const city = args.join(' ') || 'Karachi'; // Default city
            await reply(`🕌 Fetching prayer times for *${city}*...`);

            // Aladhan API (Free, No Key Required)
            const apiUrl = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=&method=1`;
            const res = await fetch(apiUrl);
            const json = await res.json();

            if (json.code !== 200 || !json.data) {
                throw new Error('City not found. Please check the spelling.');
            }

            const timings = json.data.timings;
            const date = json.data.date.readable;

            const caption = 
                `🕌 *Prayer Times for ${city}*\n` +
                `📅 *Date:* ${date}\n\n` +
                `🌅 *Fajr:* ${timings.Fajr}\n` +
                `☀️ *Dhuhr:* ${timings.Dhuhr}\n` +
                `🌤️ *Asr:* ${timings.Asr}\n` +
                `🌇 *Maghrib:* ${timings.Maghrib}\n` +
                `🌙 *Isha:* ${timings.Isha}\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            await reply(caption);

        } catch (err) {
            console.error('Prayer error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
