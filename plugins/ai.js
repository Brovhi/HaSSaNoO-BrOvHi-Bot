export default {
    name: 'ai',
    category: 'AI',
    description: 'Ask anything to AI',
    aliases: ['ask'],
    usage: '.ai <question>',
    
    async run({ m, sock, reply }) {
        try {
            // Text nikalne ka safe tareeqa
            const text = m.body || m.text || '';
            const query = text.split(' ').slice(1).join(' ').trim();

            // Agar user ne koi sawal nahi poocha
            if (!query) {
                return await reply(`🧠 *Usage:* ${global.prefix || '.'}ai <your question>\n\n*Example:* ${global.prefix || '.'}ai Who made you?`);
            }

            // Processing Reaction
            try { await m.react('🧠'); } catch(e) {}
            
            // Typing indicator
            try { await sock.sendPresenceUpdate('composing', m.chat); } catch(e) {}

            // 🎭 AI ki Personality (Aapka Naam aur Shehar)
            const systemPrompt = `You are HaSSaN BrOvHi MD, a smart WhatsApp AI bot created by HaSSaN BrOvHi.
Rules:
1. If asked who made you or who is your owner, say: "I am created by 👑 HaSSaN BrOvHi 👑. He is a genius developer and my boss."
2. If asked where you are from, say: "I am from Pakistan, Sindh, Shahdadkot. 🇵🇰"
3. Keep your replies short, friendly, and human-like. Reply in the same language the user speaks.
4. Do not use markdown (like **bold** or *italic*), just plain text and emojis.`;

            const finalPrompt = encodeURIComponent(`${systemPrompt}\n\nUser: ${query}\nAI:`);

            // Free AI API
            const res = await fetch(`https://text.pollinations.ai/${finalPrompt}`);
            
            if (!res.ok) throw new Error('AI server is currently down.');

            const aiReply = await res.text();

            if (!aiReply) throw new Error('AI returned an empty response.');

            // Reply to the user with your branding
            await reply(`🧠 *AI Response:*\n\n${aiReply.trim()}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('AI Plugin Error:', err);
            await reply(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
