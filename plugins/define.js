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

            const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`);
            const json = await res.json();

            if (json.title === 'No Definitions Found') {
                throw new Error('Word not found. Please check the spelling.');
            }

            const data = json[0];
            const meaning = data.meanings[0];
            const definition = meaning.definitions[0].definition;
            
            // Check if example exists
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
            await reply(`❌ *Error:* ${err.message || 'Word not found.'}`);
        }
    }
};
