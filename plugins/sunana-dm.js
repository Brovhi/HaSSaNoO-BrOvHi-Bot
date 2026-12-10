import axios from 'axios';

// Yahan apna Owner number dalein (bina + ke)
const OWNER_NUMBER = '923237195389'; 

// Cooldown tracking (taake bot spam na kare)
const cooldowns = new Map();

export default {
    name: 'sunana-dm',
    category: 'AI',
    description: 'Sunana AI Auto-Reply for DMs (Urdu Voice)',
    aliases: [],
    usage: 'Auto-replies to DMs',

    async before(ctx) {
        const { sock, msg, jid, body, isGroup, sender, prefix } = ctx;

        // 1. Sirf DMs (Private Chats) mein kaam karega. Groups mein nahi.
        if (isGroup) return false;

        // 2. Khali message ya commands ignore karein
        if (!body || body.startsWith(prefix)) return false;

        // 3. Owner ke messages ignore karein
        const senderNum = sender.split('@')[0];
        if (senderNum === OWNER_NUMBER || msg.key.fromMe) return false;

        // 4. Cooldown check (Har user ko 3 minute baad reply karega taake spam na ho)
        const now = Date.now();
        if (cooldowns.has(sender) && now - cooldowns.get(sender) < 3 * 60 * 1000) {
            return false;
        }
        cooldowns.set(sender, now);

        try {
            // 5. Time Check (Morning, Afternoon, Evening, Night)
            const hour = new Date().getHours();
            let timeStatus = '';
            
            if (hour >= 5 && hour < 12) timeStatus = 'Morning (Hassan so raha hai)';
            else if (hour >= 12 && hour < 17) timeStatus = 'Afternoon (Hassan busy hai)';
            else if (hour >= 17 && hour < 22) timeStatus = 'Evening (Hassan online aayega jald)';
            else timeStatus = 'Night (Hassan so raha hai)';

            // 6. Gemini AI ko prompt bhejna
            const apiKey = process.env.GEMINI_API_KEY;
            if (!apiKey) return false;

            const prompt = `You are "Sunana", the personal AI assistant of Hassan Brovhi. 
The current time is: ${timeStatus}. 
A user sent you this message: "${body}"

Rules for your reply:
1. Reply STRICTLY in Urdu language (Urdu script, not Roman).
2. Keep the reply very short (maximum 1 or 2 sentences) because it will be converted to a voice note.
3. Welcome the user politely.
4. Based on the current time, inform them that Hassan is sleeping, busy, or will reply soon.
5. Do NOT use any English words. ONLY URDU.`;

            const res = await axios.post(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
                {
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.7, maxOutputTokens: 150 }
                }
            );

            const urduReply = res.data.candidates[0].content.parts[0].text.trim();

            // 7. Urdu Text ko Voice Note mein badalna (Google TTS - Urdu)
            // Text ko chhota karte hain taake API fail na ho
            const textForTts = urduReply.substring(0, 190);
            const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(textForTts)}&tl=ur&client=tw-ob`;
            
            const ttsRes = await axios.get(ttsUrl, {
                responseType: 'arraybuffer',
                headers: { 'User-Agent': 'Mozilla/5.0' }
            });

            const audioBuffer = Buffer.from(ttsRes.data);

            // 8. Voice Note Send karna
            await sock.sendMessage(jid, {
                audio: audioBuffer,
                mimetype: 'audio/mp4',
                ptt: true // Voice Note (Mic icon)
            }, { quoted: msg });

            return true; // Message handle ho gaya, aage mat badho

        } catch (error) {
            console.error('[Sunana DM Error]', error.message);
            return false;
        }
    }
};
