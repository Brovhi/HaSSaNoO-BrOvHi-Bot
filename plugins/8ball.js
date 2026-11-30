export default {
    name: '8ball',
    category: 'Fun',
    description: 'Ask the magic 8-ball',
    async run({ reply, args }) {
        if (!args || args.length === 0) return await reply('⚠️ Ask a question! Example: .8ball Kya mai jeetunga?');
        const answers = ["Haan bilkul! ✅", "Nahi, bhool jao ❌", "Shayad... 🤔", "Bina shak ke haan 🔥", "Kabhi nahi 💀", "Waqt aayega ⏳", "Mujhe nahi pata 🤷‍♂️", "Pakka ho jayega 🚀"];
        const ans = answers[Math.floor(Math.random() * answers.length)];
        await reply(`🎱 *Question:* ${args.join(' ')}\n*Answer:* ${ans}`);
    }
};
