export default {
    name: 'joke',
    category: 'Fun',
    description: 'Random desi joke',
    async run({ reply }) {
        const jokes = [
            "Banda: Yaar mujhe bhookh lagi hai. Dost: Kha le na. Banda: Paisa nahi hai. Dost: Toh main kya karun? Banda: Teri bhi bhookh lag gayi hogi, saath mein khaate hain. 😐",
            "Teacher: Homework kyun nahi kiya? Student: Sir, internet nahi tha. Teacher: Toh WhatsApp pe kya kar rahe the? Student: 💀",
            "Biwi: Mujhe sasural nahi jana. Shohar: Main bhi nahi jaunga. Ab dono ghar pe hi hain. 🤡",
            "WhatsApp pe likha tha '5 minute mein aata hoon' — 3 saal ho gaye, ab tak nahi aaya. 💀"
        ];
        await reply(jokes[Math.floor(Math.random() * jokes.length)]);
    }
};
