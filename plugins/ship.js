export default {
    name: 'ship',
    category: 'Fun',
    description: 'Calculate love percentage between two people',
    aliases: ['love', 'match'],
    usage: '.ship <name1> & <name2>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            let name1, name2;
            const text = args.join(' ');

            // Agar user ne "&" ya "and" se alag kiya hai
            if (text.includes('&')) {
                const parts = text.split('&');
                name1 = parts[0].trim();
                name2 = parts[1].trim();
            } else if (text.includes('and')) {
                const parts = text.split('and');
                name1 = parts[0].trim();
                name2 = parts[1].trim();
            } else {
                // Agar sirf ek naam diya hai toh bot khud apna naam daal dega
                name1 = msg.pushName || 'You';
                name2 = text || 'HaSSaN BrOvHi';
            }

            // Random percentage generate karein (1 se 100)
            const percentage = Math.floor(Math.random() * 100) + 1;

            let resultText = '';
            if (percentage > 80) resultText = 'Match made in Heaven! 💍❤️';
            else if (percentage > 50) resultText = 'Acha jodi hai! 🥰';
            else if (percentage > 20) resultText = 'Thoda mushkil hai, par try karo! 😅';
            else resultText = 'Bhai, yeh jodi nahi banne wali. 🏃‍♂️💨';

            const caption = 
                `❤️ *Love Calculator* ❤️\n\n` +
                `👤 ${name1}\n` +
                `➕\n` +
                `👤 ${name2}\n` +
                `───────────────\n` +
                `💖 *Love Score:* ${percentage}%\n` +
                `📝 *Status:* ${resultText}\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            await reply(caption);

        } catch (err) {
            console.error('Ship error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
