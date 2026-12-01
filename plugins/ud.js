export default {
    name: 'ud',
    category: 'Tools',
    description: 'Search Urban Dictionary',
    aliases: ['urbandict', 'slang'],
    usage: '.ud <word>',
    async run({ args, reply }) {
        try {
            const word = args.join(' ');
            if (!word) return await reply('📖 *Usage:* `.ud sigma`');
            
            const res = await fetch(`https://api.urbandictionary.com/v0/define?term=${encodeURIComponent(word)}`);
            const json = await res.json();
            
            if (!json.list || json.list.length === 0) throw new Error('Word not found.');
            
            const def = json.list[0];
            // Clean brackets from definition
            const cleanDef = def.definition.replace(/\[|\]/g, '').substring(0, 500);
            
            await reply(`📖 *Word:* ${def.word}\n\n📝 *Meaning:*\n${cleanDef}...\n\n👍 *Upvotes:* ${def.thumbs_up}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        } catch (err) { await reply(`❌ *Error:* ${err.message}`); }
    }
};
