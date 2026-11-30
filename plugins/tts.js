export default {
    name: 'tts',
    category: 'Tools',
    description: 'Convert text to a voice note',
    aliases: ['say', 'voice'],
    usage: '.tts <text>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const text = args.join(' ');
            
            if (!text) {
                return await reply('🎙️ *Text to Speech*\n\n*Usage:* `.tts <text>`\n*Example:* `.tts Hello, welcome to my bot!`');
            }

            await reply('⏳ Generating audio...');

            // Direct Google TTS API
            const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=en&client=tw-ob`;
            
            const res = await fetch(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });

            if (!res.ok) throw new Error('Failed to generate audio.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            // Send as standard Audio (ptt: false fixes the playback error)
            await sock.sendMessage(
                jid, 
                { 
                    audio: buffer, 
                    mimetype: 'audio/mpeg', 
                    ptt: false 
                }, 
                { quoted: msg }
            );

        } catch (err) {
            console.error('TTS error:', err);
            await reply(`❌ *Error:* Failed to generate voice.`);
        }
    }
};
