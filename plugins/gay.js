export default {
    name: 'gay',
    category: 'Fun',
    description: 'Calculate gay percentage',
    async run({ m, message, msg, reply }) {
        const msgObj = m || message || msg;
        const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;
        const target = contextInfo?.participant || msgObj?.key?.participant || msgObj?.sender;
        
        const percent = Math.floor(Math.random() * 101);
        const user = target ? target.split('@')[0] : 'You';
        
        await reply(`🏳️‍🌈 *Gay Meter*\n@${user} is *${percent}%* Gay!`, { mentions: [target] });
    }
};
