import axios from 'axios';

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

        // ❌ COOLDOWN HATA DIYA HAI TESTING KE LIYE ❌
        // if (cooldowns.has(sender) && now - cooldowns.get(sender) < 3 * 60 * 1000) return false;

        console.log(`\n============================`);
        console.log(`[Sunana DM] Naya Message Mila!`);
        console.log(`Sender: ${sender}`);
        console.log(`Text: ${body}`);

        try {
            // 3. Time Check
            const hour = new Date().getHours();
            let timeStatus = '';
            if (hour >= 5 && hour < 12) timeStatus = 'Morning (Hassan is sleeping)';
            else if (hour >= 12 && hour < 17) timeStatus = 'Afternoon (Hassan is busy)';
            else if (hour >= 17 && hour < 22) timeStatus = 'Evening (Hassan will be online soon)';
            else timeStatus = 'Night (Hassan is sleeping)';

            // 4. Gemini AI
            const apiKey = process.env.GEMINI_API_KEY;
            if (!apiKey) {
                console.log('[Sunana DM] ERROR: GEMINI_API_KEY is missing!');
                return false;
            }

            const prompt = `You are "Sunana", the AI assistant of Hassan. 
Time: ${timeStatus}. 
User message: "${body}"
Reply in Urdu only. Keep it under 2 sentences. Welcome them politely.`;

            console.log('[Sunana DM] Calling Gemini API...');
            const res = await axios.post(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
                {
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.7, maxOutputTokens: 100 }
                }
            );

            const urduReply = res.data.candidates[0].content.parts[0].text.trim();
            console.log(`[Sunana DM] AI Reply (Urdu): ${urduReply}`);

            // 5. Text Reply Bhejein
            await sock.sendMessage(jid, { text: `🤖 *Sunana AI:*\n\n${urduReply}` }, { quoted: msg });
            console.log('[Sunana DM] Text Reply Sent!');

            // 6. Voice Note Bhejein
            try {
                console.log('[Sunana DM] Generating Voice Note...');
                const textForTts = urduReply.substring(0, 190); 
                const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(textForTts)}&tl=ur&client=tw-ob`;
                
                const ttsRes = await axios.get(ttsUrl, {
                    responseType: 'arraybuffer',
                    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
                });

                const audioBuffer = Buffer.from(ttsRes.data);
                await sock.sendMessage(jid, { audio: audioBuffer, mimetype: 'audio/mp4', ptt: true }, { quoted: msg });
                console.log('[Sunana DM] Voice Note Sent Successfully!');
            } catch (ttsError) {
                console.log(`[Sunana DM] Voice API Error: ${ttsError.message}`);
            }

            console.log(`============================\n`);
            return true;

        } catch (error) {
            console.error(`[Sunana DM API Error]`, error.response?.data || error.message);
            console.log(`============================\n`);
            return false;
        }
    }
};
