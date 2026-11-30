export default {
    name: 'define',
    category: 'Tools',
    description: 'Get the meaning of an English word',
    aliases: ['dict', 'meaning'],
    usage: '.define <word>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const word = args[0]?.toLowerCase();
            if (!word) {
                return await reply('📖 *Dictionary*\n\n*Usage:* `.define <word>`\n*Example:* `.define serendipity`');
            }

            await reply('⏳ Searching dictionary...');

            const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                }
            });

            const contentType = res.headers.get('content-type');
            
            // Check if API returned HTML instead of JSON (Cloudflare block)
            if (!contentType || !contentType.includes('application/json')) {
                throw new Error('Dictionary service is temporarily unavailable. Please try again later.');
            }

            const json = await res.json();

            // Handle "Word Not Found" (valid JSON 404)
            if (json.title === 'No Definitions Found') {
                throw new Error('Word not found. Please check the spelling.');
            }

            // Handle unexpected structure
            if (!Array.isArray(json) || !json[0]?.meanings?.[0]) {
                throw new Error('Could not parse definition for this word.');
            }

            const data = json[0];
            const meaning = data.meanings[0];
            const definition = meaning.definitions[0].definition;
            const example = meaning.definitions[0].example 
                ? `\n\n💡 *Example:* ${meaning.definitions[0].example}` 
                : '';

            const text = 
                `📖 *Word:* ${data.word}\n` +
                `📝 *Type:* ${meaning.partOfSpeech}\n\n` +
                `📚 *Definition:*\n${definition}${example}\n\n` +
                `> Powered by 👑 HaSSaN BrOvHi 👑`;

            await reply(text);

        } catch (err) {
            console.error('Dictionary error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
