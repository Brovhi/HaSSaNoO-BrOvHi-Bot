export default {
    name: 'debugq',
    category: 'Tools',
    description: 'Show what m actually contains',
    aliases: ['dq'],
    usage: '.debugq (reply to image)',

    async run({ m, sock, reply, args, text }) {
        const lines = [];
        lines.push('=== M DEBUG ===');

        // What args/text look like
        lines.push(`args: ${JSON.stringify(args)}`);
        lines.push(`text: ${JSON.stringify(text)}`);

        // Try every property your framework might use
        const props = ['body', 'text', 'message', 'msg', 'quoted', 'reply_message',
                       'chat', 'from', 'sender', 'key', 'id', 'type', 'mtype',
                       'isMedia', 'isImage', 'mimetype', 'caption'];

        for (const p of props) {
            const v = m?.[p];
            if (v === undefined) {
                lines.push(`${p}: undefined`);
            } else if (typeof v === 'object' && v !== null) {
                lines.push(`${p}: OBJECT [${Object.keys(v).slice(0, 8).join(',')}${Object.keys(v).length > 8 ? '...' : ''}]`);
            } else {
                lines.push(`${p}: ${String(v).slice(0, 60)}`);
            }
        }

        // List ALL keys of m
        lines.push(`--- ALL m KEYS ---`);
        lines.push(Object.keys(m || {}).join(','));

        lines.push('=== END ===');

        console.log(lines.join('\n'));
        await reply('```\n' + lines.join('\n') + '\n```');
    }
};
