export default {
  name: 'mode',
  aliases: ['public', 'private'],
  category: 'Owner',
  description: 'Switch the bot between public and private',
  usage: '.mode public | .mode private  (or .public / .private)',
  owner: true,

  async run(ctx) {
    const { command, args, access, reply } = ctx;
    const target = ['public', 'private'].includes(command) ? command : args[0]?.toLowerCase();
    const now = access.getMode();

    if (!target) {
      return reply(
        `⚙️ *Bot mode:* ${now === 'private' ? '🔒 PRIVATE' : '🌍 PUBLIC'}\n\n` +
        `• *.mode public* — everyone can use commands\n` +
        `• *.mode private* — only you and sudo users`,
      );
    }
    if (!['public', 'private'].includes(target)) return reply('Usage: *.mode public* or *.mode private*');

    access.setMode(target);
    await reply(
      target === 'private'
        ? '🔒 *Private mode ON.* Only the owner and sudo users can use commands.'
        : '🌍 *Public mode ON.* Everyone can use commands.',
    );
  },
};
