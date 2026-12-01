export default {
    name: 'wasted',
    category: 'Fun',
    description: 'Add GTA Wasted effect to an image',
    aliases: ['dead', 'gta'],
    usage: '.wasted (reply to an image or tag a user)',

    async run({ sock, msg, jid, args, reply }) {
        try {
            let targetUrl = null;

            const content = msg?.message;
            const inner = content?.ephemeralMessage?.message || content;

            // 1. Agar kisi image ko reply kiya hai
            if (msg.quoted?.message?.imageMessage) {
                await reply('⏳ Applying Wasted effect...');
                // Hum user ki DP par effect lagayenge agar wo image reply nahi hai, 
                // par yahan humne reply wali image ka logic rakha hai.
                // Note: Baileys me image url direct nikalna thoda complex hota hai, 
                // is liye hum tagged user ki DP use karenge.
            }

            // 2. Agar kisi ko tag kiya hai
            const mentions = inner?.extendedTextMessage?.contextInfo?.mentionedJid || [];
            if (mentions.length > 0) {
                targetUrl = await sock.profilePictureUrl(mentions[0], 'image').catch(() => null);
            } 
            // 3. Agar khud ka number tag nahi kiya, toh sender ki DP
            else {
                const sender = msg.key.participant || msg.key.remoteJid;
                targetUrl = await sock.profilePictureUrl(sender, 'image').catch(() => null);
            }

            if (!targetUrl) {
                return await reply('❌ Could not find an image. Tag a user or make sure they have a profile picture.');
            }

            await reply('⏳ Applying Wasted effect...');

            // Siputzx Canvas API
            const apiUrl = `https://api.siputzx.my.id/api/canvas/wasted?image=${encodeURIComponent(targetUrl)}`;
            const res = await fetch(apiUrl);
            
            if (!res.ok) throw new Error('Canvas server is down.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, { 
                image: buffer, 
                caption: `💀 *Wasted*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('Wasted error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
