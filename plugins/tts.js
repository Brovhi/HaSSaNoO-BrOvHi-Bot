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

            // Split text into chunks of 190 characters (Google TTS limit)
            const chunks = [];
            let currentChunk = '';
            const words = text.split(' ');

            for (const word of words) {
                if ((currentChunk + ' ' + word).length > 190) {
                    chunks.push(currentChunk.trim());
                    currentChunk = word;
                } else {
                    currentChunk += ' ' + word;
                }
            }
            if (currentChunk.trim()) chunks.push(currentChunk.trim());

            const buffers = [];

            // Fetch audio for each chunk
            for (const chunk of chunks) {
                const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=en&client=tw-ob`;
                const res = await fetch(url, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                    }
                });
                
                if (res.ok) {
                    buffers.push(Buffer.from(await res.arrayBuffer()));
                }
            }

            if (buffers.length === 0) throw new Error('Failed to generate audio.');

            // Combine all audio chunks into one single audio file
            const finalBuffer = Buffer.concat(buffers);

            // Send as standard Audio
            await sock.sendMessage(
                jid, 
                { 
                    audio: finalBuffer, 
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
