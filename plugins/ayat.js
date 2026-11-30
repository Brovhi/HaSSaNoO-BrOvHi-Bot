export default {
    name: 'ayat',
    category: 'Islamic',
    description: 'Random Quran Ayat',
    async run({ reply }) {
        const ayats = [
            "📖 *Surah Al-Baqarah (2:286):* La yukallifullahu nafsan illa wus'aha. (Allah kisi jaan par uski taqat se zyada bojh nahi daalta).",
            "📖 *Surah Ash-Sharh (94:6):* Inna ma'al 'usri yusra. (Beshak mushkil ke sath aasani hai).",
            "📖 *Surah Ar-Rad (13:28):* Ala bi dhikrillahi tatma'innul qulub. (Yaad rakho, Allah ke zikr se hi dilon ko sukoon milta hai).",
            "📖 *Surah At-Talaq (65:3):* Wa man yatawakkal 'alallahi fahuwa hasbuh. (Jo Allah par bharosa kare, uske liye wohi kaafi hai)."
        ];
        await reply(ayats[Math.floor(Math.random() * ayats.length)]);
    }
};
