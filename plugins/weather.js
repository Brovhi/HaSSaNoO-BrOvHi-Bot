export default {
    name: 'weather',
    category: 'Tools',
    description: 'Get live weather of any city',
    aliases: ['mausam', 'temp'],
    usage: '.weather <city>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const city = args.join(' ');
            if (!city) return await reply('🌤️ *Weather*\n\n*Usage:* `.weather <city>`\n*Example:* `.weather Karachi`');

            await reply('⏳ Fetching weather...');

            // 1. Get coordinates for the city
            const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`);
            const geoJson = await geoRes.json();

            if (!geoJson.results || geoJson.results.length === 0) {
                throw new Error('City not found. Please check the spelling.');
            }

            const { latitude, longitude, name, country } = geoJson.results[0];

            // 2. Get weather using coordinates
            const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
            const weatherJson = await weatherRes.json();

            const w = weatherJson.current_weather;

            const text = 
                `🌍 *Weather for ${name}, ${country}*\n\n` +
                `🌡️ *Temperature:* ${w.temperature}°C\n` +
                `💨 *Wind Speed:* ${w.windspeed} km/h\n` +
                `🧭 *Direction:* ${w.winddirection}°\n` +
                `⏰ *Time:* ${w.time.replace('T', ' ')}\n\n` +
                `> Powered by 👑 HaSSaN BrOvHi 👑`;

            await reply(text);

        } catch (err) {
            console.error('Weather error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
