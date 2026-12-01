export default {
    name: 'rps',
    category: 'Fun',
    description: 'Play Rock, Paper, Scissors',
    aliases: ['rockpaperscissors'],
    usage: '.rps <rock/paper/scissors>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const userMove = args[0]?.toLowerCase();
            const validMoves = ['rock', 'paper', 'scissors'];

            if (!userMove || !validMoves.includes(userMove)) {
                return await reply('🎮 *Rock, Paper, Scissors*\n\n*Usage:* `.rps rock`\n*Options:* rock, paper, scissors');
            }

            const botMove = validMoves[Math.floor(Math.random() * validMoves.length)];
            let result = '';

            if (userMove === botMove) {
                result = "🤝 It's a tie!";
            } else if (
                (userMove === 'rock' && botMove === 'scissors') ||
                (userMove === 'paper' && botMove === 'rock') ||
                (userMove === 'scissors' && botMove === 'paper')
            ) {
                result = "🎉 You win!";
            } else {
                result = "🤖 I win!";
            }

            await reply(`🎮 *Rock, Paper, Scissors*\n\n👤 *You chose:* ${userMove}\n🤖 *Bot chose:* ${botMove}\n\n🏆 *Result:* ${result}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        } catch (err) {
            console.error('RPS error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
