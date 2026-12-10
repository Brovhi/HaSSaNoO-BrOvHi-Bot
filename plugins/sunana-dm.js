import axios from 'axios';

// Yahan apna Owner number dalein (bina + ke)
const OWNER_NUMBER = '923237195389'; 

// Cooldown tracking
const cooldowns = new Map();

export default {
    name: 'sunana-dm',
    category: 'AI',
    description: 'Sunana AI Auto-Reply for DMs (Urdu Voice)',

    async before(ctx) {
        const { sock, msg, jid, body, isGroup, sender, prefix } = ctx;

        // 1. Sirf DMs check
        if (isGroup) return false;

        // 2. Khali message ya commands ignore karein
        if (!body || body.startsWith(prefix)) return false;

        // 3. Owner ke messages ignore karein
        const senderNum = sender.split('@')[0];
        if (senderNum === OWNER_NUMBER) {
            return false;
        }

        // 4. Cooldown check
        const now = Date.now();
        if (cooldowns.has(sender) && now - cooldowns.get(sender) < 3 * 60 * 1000) {
            console.log(`[Sunana DM] Cooldown active for ${senderNum}`);
            return false;
        }
        cooldowns.set(sender, now);

        console.log(`[Sunana DM] Received message from ${senderNum}: ${body}`);

        try {
            // 5. Time Check
            const hour = new Date().getHours();
            let timeStatus = '';
            if (hour >= 5 && hour < 12) timeStatus = 'Morning (Hassan so raha hai)';
            else if (hour >= 12 && hour < 17) timeStatus = 'Afternoon (Hassan busy hai)';
            else if (hour >= 17 && hour < 22) timeStatus = 'Evening (Hassan online aayega jald)';
            else timeStatus = 'Night (Hassan so raha hai)';

            // 6. Gemini AI
            const apiKey = process.env.GEMINI_API_KEY;
            if (!apiKey) {
                console.log('[Sunana DM] ERROR: GEMINI_API_KEY is missing!');
                return false;
            }

            const prompt = `You are "Sunana", the personal AI assistant of Hassan Brovhi. 
The current time is: ${timeStatus}. 
A user sent you this message: "${body}"

Rules for your reply:
1. Reply STRICTLY in Urdu language (Urdu script, not Roman).
2. Keep the reply very short (maximum 1 or 2 sentences).
3. Welcome the user politely.
4. Based on the current time, inform them that Hassan is sleeping, busy, or will reply soon.
5. Do NOT use any English words. ONLY URDU.`;

            console.log('[Sunana DM] Calling Gemini API...');
            const res = await axios.post(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
                {
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.7, maxOutputTokens: 150 }
                }
            );

            const urduReply = res.data.candidates[0].content.parts[0].text.trim();
            console.log(`[Sunana DM] AI Reply: ${urduReply}`);

            // 7. Google TTS (Urdu Voice)
            console.log('[Sunana DM] Generating Voice Note...');
            const textForTts = urduReply.substring(0, 190); // Limit for Google TTS
            const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(textForTts)}&tl=ur&client=tw-ob`;
            
            const ttsRes = await axios.get(ttsUrl, {
                responseType: 'arraybuffer',
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
            });

            const audioBuffer = Buffer.from(ttsRes.data);

            // 8. Send Voice Note
            await sock.sendMessage(jid, {
                audio: audioBuffer,
                mimetype: 'audio/mp4',
                ptt: true 
            }, { quoted: msg });

            console.log('[Sunana DM] Voice Note sent successfully!');
            return true;

        } catch (error) {
            console.error('[Sunana DM Error]', error.response?.data || error.message);
            return false;
        }
    }
};
