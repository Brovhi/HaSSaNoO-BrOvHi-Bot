export default {
    name: 'ai',
    category: 'AI',
    description: 'Ask anything to AI',
    aliases: ['ask'],
    usage: '.ai <question>',
    
    // 👇 Maine yahan 'text' aur 'args' bhi add kar diye hain taake kisi bhi framework mein chal jaye
    async run({ m, sock, reply, text, args }) {
        try {
            // 🛡️ Safe Text Extraction (Crash-proof)
            let query = '';
            if (m && m.body) {
                query = m.body.split(' ').slice(1).join(' ').trim();
            } else if (args && Array.isArray(args)) {
                query = args.join(' ').trim();
            } else if (text) {
                query = text.replace(/^\.?(ai|ask)\s*/i, '').trim();
            }

            // Agar user ne koi sawal nahi poocha
            if (!query) {
                return await reply(`🧠 *Usage:* .ai <your question>\n\n*Example:* .ai Who made you?`);
            }

            // React (Safe check)
            try { 
                if (m && typeof m.react === 'function') await m.react('🧠'); 
            } catch(e) {}

            // Typing indicator (Safe check)
            try { 
                if (sock && m) await sock.sendPresenceUpdate('composing', m.chat || m.from); 
            } catch(e) {}

            // 🎭 AI Personality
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

            // Reply with branding
            await reply(`🧠 *AI Response:*\n\n${aiReply.trim()}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('AI Plugin Error:', err);
            await reply(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
