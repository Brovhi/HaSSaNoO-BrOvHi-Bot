export default {
    name: 'antistatus',
    category: 'Admin',
    description: 'Automatically kick users who post group status',
    
    async execute() {}, 
    
    async onMessage(sock, m) {
        try {
            if (!m.isGroup) return;

            // Check if the message is a group status
            const isStatus = m.message?.groupStatusMessageV2 || 
                             m.mtype === 'groupStatusMessageV2' || 
                             m.type === 'groupStatusMessageV2';

            if (isStatus) {
                
                const sender = m.sender || m.key?.participant;
                const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';

                if (sender === botId) return;

                // Check if sender is admin
                const groupMetadata = await sock.groupMetadata(m.chat);
                const participant = groupMetadata.participants.find(p => p.id === sender);
                
                // Admin ko chhor dein
                if (participant && participant.admin) return;

                // 🗑️ 1. Status Delete Karein
                await sock.sendMessage(m.chat, { delete: m.key });

                // 🥾 2. User ko Kick Karein
                await sock.groupParticipantsUpdate(m.chat, [sender], 'remove');

                // 🎭 3. Attitude Message Bhejein
                await sock.sendMessage(m.chat, { 
                    text: `🚫 *Status deleted!*\n\n@${sender.split('@')[0]} — *no free promotion here* 🤡\n*Pay the owner if you want to advertise* 💰\n\n— 👑 HaSSaN BrOvHi 👑`, 
                    mentions: [sender] 
                });

            }
        } catch (err) {
            console.error('AntiStatus Error:', err.message);
        }
    }
};
