export default {
    name: 'hadees',
    category: 'Islamic',
    description: 'Random Hadith',
    async run({ reply }) {
        const hadees = [
            "📜 *Hadith:* The best among you are those who have the best manners and character. (Sahih Bukhari)",
            "📜 *Hadith:* None of you will have faith till he wishes for his brother what he likes for himself. (Sahih Bukhari)",
            "📜 *Hadith:* Allah does not look at your appearance or wealth, but He looks at your hearts and actions. (Sahih Muslim)",
            "📜 *Hadith:* A Muslim is the one from whose tongue and hands other Muslims are safe. (Sahih Bukhari)"
        ];
        await reply(hadees[Math.floor(Math.random() * hadees.length)]);
    }
};
