export default {
  name: 'define',
  category: 'Utility',
  aliases: ['dictionary', 'meaning'],

  async run(ctx) {
    const word = (ctx.text || '').trim();

    if (!word) {
      return ctx.reply(
        '📚 *Dictionary*\n\nUsage: .define beautiful'
      );
    }

    if (!/^[a-zA-Z'-]{1,60}$/.test(word)) {
      return ctx.reply('❌ Please enter one English word.');
    }

    try {
      const response = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
        { signal: AbortSignal.timeout(15000) }
      );

      if (response.status === 404) {
        return ctx.reply(`❌ No definition found for "${word}".`);
      }

      if (!response.ok) {
        throw new Error('Dictionary service unavailable.');
      }

      const data = await response.json();
      const entry = data[0];

      const meanings = (entry.meanings || [])
        .slice(0, 3)
        .map((meaning, index) => {
          const definitions = (meaning.definitions || [])
            .slice(0, 2)
            .map(item => `• ${item.definition}`);

          return (
            `*${index + 1}. ${meaning.partOfSpeech || 'Meaning'}*\n` +
            definitions.join('\n')
          );
        });

      const phonetic =
        entry.phonetic ||
        entry.phonetics?.find(item => item.text)?.text ||
        'Not available';

      return ctx.reply(
        `📚 *DICTIONARY*\n\n` +
        `🔤 Word: *${word}*\n` +
        `🗣️ Pronunciation: ${phonetic}\n\n` +
        meanings.join('\n\n') +
        `\n\n_Source: Free Dictionary API_`
      );
    } catch (error) {
      console.error('[Define Plugin]', error.message);
      return ctx.reply(`⚠️ Dictionary error: ${error.message}`);
    }
  }
};
