import { downloadMediaMessage } from '@whiskeysockets/baileys';

// 🗄️ Messages ko temporary yaad rakhne ke liye cache
const msgCache = new Map();

export default {
    name: 'antidelete',
    category: 'Admin',
    description: 'Sends deleted messages to bot DM',
    
    // 👇 Yeh function menu mein show hone ke liye zaroori tha
    async run({ reply }) {
        await reply('🕵️‍♂️ *Anti-Delete is Active!*\n\nJab koi message delete karega, main aapko DM mein bata dunga.');
    }, 

    // 👇 Yeh function background mein kaam karega
    async onMessage(sock, m) {
        try {
            if (!m.isGroup || m.key.fromMe) return;

            const botNumber = sock.user.id.split(':')[0] + '@s.whatsapp.net';

            // 🚨 1. Check karein ke kya koi message delete hua hai
            const protocolMsg = m.message?.protocolMessage;
            if (protocolMsg && protocolMsg.type === 0) { // Type 0 = Delete
                
                const deletedMsgId = protocolMsg.key.id;
                const deletedBy = m.sender || m.participant;

                if (msgCache.has(deletedMsgId)) {
                    const originalMsg = msgCache.get(deletedMsgId);
                    
                    const senderName = originalMsg.pushName || 'Unknown';
                    const senderJid = originalMsg.key.participant || originalMsg.key.remoteJid;
                    const groupJid = originalMsg.key.remoteJid;
                    
                    let groupName = 'Unknown Group';
                    try {
                        const meta = await sock.groupMetadata(groupJid);
                        groupName = meta.subject;
                    } catch (e) {}

                    const infoText = `🚨 *ANTI-DELETE DETECTED* 🚨\n\n` +
                                     `👤 *Sender:* ${senderName} (@${senderJid.split('@')[0]})\n` +
                                     `🗑️ *Deleted By:* @${deletedBy.split('@')[0]}\n` +
                                     `👥 *Group:* ${groupName}\n\n` +
                                     `👇 *Deleted Message:*`;

                    // 1️⃣ Info message bhejein
                    await sock.sendMessage(botNumber, { 
                        text: infoText,
                        mentions: [senderJid, deletedBy]
                    });

                    // 2️⃣ Original message bhejein
                    const type = Object.keys(originalMsg.message || {})[0];

                    if (type === 'conversation' || type === 'extendedTextMessage') {
                        const text = originalMsg.message.conversation || originalMsg.message.extendedTextMessage.text;
                        await sock.sendMessage(botNumber, { text: text });
                    } 
                    else if (['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage'].includes(type)) {
                        try {
                            const buffer = await downloadMediaMessage(originalMsg, 'buffer', {}, sock);
                            
                            if (type === 'imageMessage') {
                                await sock.sendMessage(botNumber, { image: buffer, caption: originalMsg.message.imageMessage.caption || '' });
                            } else if (type === 'videoMessage') {
                                await sock.sendMessage(botNumber, { video: buffer, caption: originalMsg.message.videoMessage.caption || '' });
                            } else if (type === 'audioMessage') {
                                await sock.sendMessage(botNumber, { audio: buffer, mimetype: 'audio/mp4' });
                            } else if (type === 'stickerMessage') {
                                await sock.sendMessage(botNumber, { sticker: buffer });
                            }
                        } catch (mediaErr) {
                            await sock.sendMessage(botNumber, { text: `⚠️ [Media error]` });
                        }
                    }
                    
                    msgCache.delete(deletedMsgId);
                }
                return;
            }

            // 💾 2. Save message to cache
            if (m.message && !m.message.protocolMessage) {
                msgCache.set(m.key.id, m);
                
                // Sirf aakhri 50 messages save rakhein
                if (msgCache.size > 50) {
                    const firstKey = msgCache.keys().next().value;
                    msgCache.delete(firstKey);
                }
            }

        } catch (err) {
            console.error('Anti-Delete Error:', err.message);
        }
    }
};
