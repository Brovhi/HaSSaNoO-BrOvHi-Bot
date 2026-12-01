export default {
    name: 'quran',
    category: 'Islamic',
    description: 'Get Quran Surah text and translation',
    aliases: ['surah', 'quran'],
    usage: '.quran <surah_number>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const surahNum = parseInt(args[0]);
            if (!surahNum || surahNum < 1 || surahNum > 114) {
                return await reply('🕌 *Quran Surah*\n\n*Usage:* `.quran 1` (For Surah Al-Fatiha)\n_Enter a number between 1 and 114._');
            }

            await reply(`⏳ Fetching Surah ${surahNum}...`);

            // AlQuran Cloud API (Arabic & English)
            const apiUrl = `https://api.alquran.cloud/v1/surah/${surahNum}/editions/quran-uthmani,en.asad`;
            const res = await fetch(apiUrl);
            const json = await res.json();

            if (json.code !== 200 || !json.data) {
                throw new Error('Could not fetch Surah data.');
            }

            const arabicData = json.data[0];
            const englishData = json.data[1];

            // Sirf pehli 5 ayats bhejenge taake message bohot lamba na ho
            let ayatsText = '';
            const limit = Math.min(5, arabicData.ayahs.length);

            for (let i = 0; i < limit; i++) {
                ayatsText += `*[${arabicData.ayahs[i].numberInSurah}]* ${arabicData.ayahs[i].text}\n`;
                ayatsText += `_${englishData.ayahs[i].text}_\n\n`;
            }

            const caption = 
                `🕌 *Surah ${arabicData.englishName}*\n` +
                `📖 *Meaning:* ${arabicData.englishNameTranslation}\n` +
                `🔢 *Total Ayats:* ${arabicData.numberOfAyahs}\n\n` +
                `${ayatsText}` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            await reply(caption);

        } catch (err) {
            console.error('Quran error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
