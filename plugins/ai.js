export default {
    name: 'ai',
    category: 'AI',
    description: 'Ask anything to AI',
    aliases: ['ask', 'gpt'],
    usage: '.ai <question>',
    
    async run({ m, sock, reply, text, args }) {
        try {
            // 🛡️ Safe Text Extraction
            let query = '';
            if (m && m.body) {
                query = m.body.split(' ').slice(1).join(' ').trim();
            } else if (args && Array.isArray(args)) {
                query = args.join(' ').trim();
            } else if (text) {
                query = text.replace(/^\.?(ai|ask|gpt)\s*/i, '').trim();
            }

            if (!query) {
                return await reply(`🧠 *Usage:* .ai <your question>\n\n*Example:* .ai Who made you?`);
            }

            try { if (m && m.react) await m.react('🧠'); } catch(e) {}
            try { if (sock && m) await sock.sendPresenceUpdate('composing', m.chat || m.from); } catch(e) {}

            // 🎭 AI Personality (Aapki branding)
            const systemPrompt = `You are HaSSaN BrOvHi MD, a smart WhatsApp AI bot created by HaSSaN BrOvHi.
Rules:
1. If asked who made you or who is your owner, say: "I am created by 👑 HaSSaN BrOvHi 👑. He is a genius developer and my boss."
2. If asked where you are from, say: "I am from Pakistan, Sindh, Shahdadkot. 🇵🇰"
3. Keep your replies short, friendly, and human-like.
4. Do not use markdown (like **bold** or *italic*), just plain text and emojis.`;

            const finalPrompt = `${systemPrompt}\n\nUser: ${query}\nAI:`;
            
            let aiReply = null;

            // 🟢 API 1: Siputzx (Synthetic)
            try {
                const res1 = await fetch(`https://api.siputzx.my.id/api/ai/gpt3?text=${encodeURIComponent(finalPrompt)}`);
                const json1 = await res1.json();
                if (json1.status && json1.data) aiReply = json1.data;
            } catch (e) { console.log('AI API 1 failed'); }

            // 🟢 API 2: Nexoracle (Fallback)
            if (!aiReply) {
                try {
                    const res2 = await fetch(`https://api.nexoracle.com/ai/gpt?apikey=free&q=${encodeURIComponent(finalPrompt)}`);
                    const json2 = await res2.json();
                    if (json2.status && json2.result) aiReply = json2.result;
                } catch (e) { console.log('AI API 2 failed'); }
            }

            // 🟢 API 3: Pollinations (Fallback)
            if (!aiReply) {
                try {
                    const res3 = await fetch(`https://text.pollinations.ai/${encodeURIComponent(finalPrompt)}`);
                    if (res3.ok) aiReply = await res3.text();
                } catch (e) { console.log('AI API 3 failed'); }
            }

            // Agar sab fail ho jayein
            if (!aiReply) {
                throw new Error('All AI servers are currently busy. Please try again in a few minutes.');
            }

            // Reply to user
            await reply(`🧠 *AI Response:*\n\n${aiReply.trim()}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('AI Plugin Error:', err);
            await reply(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
