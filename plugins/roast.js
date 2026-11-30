export default {
    name: 'roast',
    category: 'Fun',
    description: 'Roast someone',
    async run({ reply }) {
        const roasts = [
            "Tu woh hai jiske paas WiFi hota hai par internet nahi. 😂",
            "Teri shakal dekh ke camera bhi hang ho jata hai. 🤡",
            "Tu itna slow hai ke tere se slow toh snail bhi sharma jaye. 🐌",
            "Teri aqal ka level itna neecha hai ke jiraffe ko bhi dekhna padta hai. 🦒",
            "Tu uss app ki tarah hai jo download toh ho jaye par open na ho. 📱💀"
        ];
        await reply(`🔥 *Roast:*\n${roasts[Math.floor(Math.random() * roasts.length)]}`);
    }
};
