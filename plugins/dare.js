export default {
    name: 'dare',
    category: 'Fun',
    description: 'Dare challenge',
    async run({ reply }) {
        const dares = [
            "Apni aakhri WhatsApp chat ka screenshot group mein bhejo.",
            "Apne profile picture ke bina 1 ghanta raho.",
            "Group ke 3 logo ko 'I love you' bhejo.",
            "Apni aawaz mein koi gaana ga kar voice note bhejo.",
            "Apne crush ko 'Hi' bhejo aur screenshot bhejo."
        ];
        await reply(`🔥 *Dare:* ${dares[Math.floor(Math.random() * dares.length)]}`);
    }
};
