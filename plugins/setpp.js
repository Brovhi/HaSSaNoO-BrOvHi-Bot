import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'setpp',
    category: 'Owner',
    description: 'Change bot profile picture',
    aliases: ['setbotpp'],
    usage: '.setpp (reply to an image)',
    owner: true, // Sirf owner use kar sakta hai

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            if (!quoted?.message) {
                return await reply('❌ Reply to an *image* with `.setpp` to change the bot\'s profile picture.');
            }

            let qMsg = quoted.message;
            if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;

            if (!qMsg?.imageMessage) {
                return await reply('❌ The replied message must be an image.');
            }

            await reply('⏳ Changing bot profile picture...');

            const target = {
                key: { remoteJid: jid, id: quoted.id, participant: quoted.participant },
                message: qMsg,
            };

            const buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });
            
            // Bot ki DP change karein
            await sock.updateProfilePicture(sock.user.id, { url: buffer });

            await reply('✅ *Success!* Bot profile picture has been updated.');
        } catch (err) {
            console.error('setpp error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
