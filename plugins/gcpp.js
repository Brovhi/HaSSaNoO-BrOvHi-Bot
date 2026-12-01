export default {
    name: 'gcpp',
    category: 'Group',
    description: 'Get full HD group profile picture',
    aliases: ['grouppp', 'groupdp'],
    usage: '.gcpp',
    group: true, // Sirf group mein chalega

    async run({ sock, msg, jid, reply }) {
        try {
            await reply('⏳ Fetching group profile picture...');

            // Group ki DP ka URL fetch karein
            let ppUrl;
            try {
                ppUrl = await sock.profilePictureUrl(jid, 'image');
            } catch (e) {
                throw new Error('This group does not have a profile picture set.');
            }

            await sock.sendMessage(jid, { 
                image: { url: ppUrl }, 
                caption: `🖼️ *Group Profile Picture*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('gcpp error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
