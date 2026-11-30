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

            // Limit to prevent spam/API crash
            if (text.length > 500) {
                return await reply('❌ Text is too long. Please keep it under 500 characters.');
            }

            await reply('⏳ Generating audio...');

            // StreamElements API (Free, no keys, no 200-char limit)
            const url = `https://api.streamelements.com/kappa/v2/speech?voice=Brian&text=${encodeURIComponent(text)}`;
            
            const res = await fetch(url);
            if (!res.ok) throw new Error('Failed to generate audio.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            // Send as standard Audio (ptt: false)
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
