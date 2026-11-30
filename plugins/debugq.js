export default {
    name: 'debugq',
    category: 'Tools',
    description: 'Show quoted message structure',
    aliases: ['dq'],
    usage: '.debugq (reply to any message)',

    async run({ m, sock, reply }) {
        const lines = [];
        lines.push('=== QUOTED DEBUG ===');
        lines.push(`m.type: ${m?.type}`);
        lines.push(`m.mtype: ${m?.mtype}`);
        lines.push(`m.body: ${m?.body?.slice(0, 50)}`);

        lines.push(`m.quoted: ${m?.quoted ? 'EXISTS' : 'UNDEFINED'}`);
        if (m?.quoted) {
            lines.push(`  keys: ${Object.keys(m.quoted).join(',')}`);
            lines.push(`  type: ${m.quoted.type}`);
            lines.push(`  mtype: ${m.quoted.mtype}`);
            lines.push(`  has message: ${!!m.quoted.message}`);
            if (m.quoted.message) {
                lines.push(`  message keys: ${Object.keys(m.quoted.message).join(',')}`);
            }
            lines.push(`  has download: ${typeof m.quoted.download}`);
        }

        lines.push(`m.msg: ${m?.msg ? 'EXISTS' : 'UNDEFINED'}`);
        if (m?.msg) lines.push(`  keys: ${Object.keys(m.msg).join(',')}`);

        lines.push(`m.message keys: ${m?.message ? Object.keys(m.message).join(',') : 'NONE'}`);

        // contextInfo
        const ctx = m?.message?.extendedTextMessage?.contextInfo;
        lines.push(`contextInfo: ${ctx ? 'EXISTS' : 'NONE'}`);
        if (ctx) {
            lines.push(`  has quotedMessage: ${!!ctx.quotedMessage}`);
            if (ctx.quotedMessage) {
                lines.push(`  quotedMessage keys: ${Object.keys(ctx.quotedMessage).join(',')}`);
            }
        }

        lines.push('=== END ===');

        console.log(lines.join('\n'));
        await reply('```\n' + lines.join('\n') + '\n```');
    }
};
