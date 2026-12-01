export default {
    name: 'password',
    category: 'Tools',
    description: 'Generate a random strong password',
    aliases: ['pass', 'genpass'],
    usage: '.password <length>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            // Default length 16, agar user ne diya toh wo
            let length = parseInt(args[0]);
            if (!length || length < 8) length = 16; // Minimum 8 characters
            if (length > 100) length = 100; // Max limit

            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+';
            let password = '';

            for (let i = 0; i < length; i++) {
                password += chars.charAt(Math.floor(Math.random() * chars.length));
            }

            const caption = 
                `🔐 *Password Generator*\n\n` +
                `🔑 *Your Password:* \n\`${password}\`\n\n` +
                `⚠️ _Do not share this password with anyone._\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            await reply(caption);

        } catch (err) {
            console.error('Password error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
