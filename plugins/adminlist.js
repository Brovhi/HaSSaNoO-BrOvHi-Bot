export default {
    name: 'adminlist',
    category: 'Group',
    description: 'List all group admins',
    async run({ m, message, msg, client, sock, reply }) {
        const msgObj = m || message || msg;
        const clientObj = client || sock;
        const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

        if (!chatId || !chatId.endsWith('@g.us')) {
            return await reply('⚠️ This command only works in groups.');
        }

        try {
            const meta = await clientObj.groupMetadata(chatId);
            const admins = meta.participants.filter(p => p.admin !== null).map(p => `@${p.id.split('@')[0]}`);
            
            if (admins.length === 0) return await reply('❌ No admins found.');
            await reply(`👑 *GROUP ADMINS (${admins.length}):*\n\n${admins.join('\n')}`, { mentions: admins.map(a => a.replace('@', '') + '@s.whatsapp.net') });
        } catch (e) {
            await reply(`❌ Failed to get admins: ${e.message}`);
        }
    }
};
