export default {
    name: 'truth',
    category: 'Fun',
    description: 'Truth question',
    async run({ reply }) {
        const truths = [
            "Tumne aaj tak sabse bada jhoot kya bola hai?",
            "Tumhare phone mein sabse ajeeb photo kaunsi hai?",
            "Tumne aakhri baar kab aur kis ko roya tha?",
            "Tumhare crush ka naam kya hai?",
            "Tumne kabhi kisi ka dil jaan boojh kar dukhaya hai?"
        ];
        await reply(`🫣 *Truth:* ${truths[Math.floor(Math.random() * truths.length)]}`);
    }
};
