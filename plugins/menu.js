export default {
  name: 'menu',
  category: 'General',
  aliases: ['help', 'commands'],
  description: 'Display the dynamic bot menu',
  usage: '.menu',

  async run(ctx) {
    const {
      sock,
      msg,
      jid,
      reply,
      plugins = [],
      prefix = '.',
      config = {},
      pushName = 'User',
    } = ctx;

    const BOT_IMAGE =
      'https://res.cloudinary.com/dtz0urit6/image/upload/q_auto:best,f_jpg/cloudinary-tools-uploads/ggvi20mjk7ffyq8gwr2i';

    try {
      // Validate plugin list
      const pluginList = Array.isArray(plugins) ? plugins : [];

      // Filter hidden or invalid plugins
      const visiblePlugins = pluginList.filter(
        (plugin) =>
          plugin &&
          typeof plugin.name === 'string' &&
          plugin.name.trim() &&
          plugin.hidden !== true
      );

      // Group plugins dynamically by category
      const categories = new Map();

      for (const plugin of visiblePlugins) {
        const category =
          typeof plugin.category === 'string' && plugin.category.trim()
            ? plugin.category.trim()
            : 'Other';

        if (!categories.has(category)) {
          categories.set(category, []);
        }

        categories.get(category).push(plugin);
      }

      // Sort categories and commands alphabetically
      const sortedCategories = [...categories.entries()].sort(
        ([a], [b]) => a.localeCompare(b)
      );

      for (const [, commands] of sortedCategories) {
        commands.sort((a, b) => a.name.localeCompare(b.name));
      }

      // Build menu caption
      const botName = config.botName || 'HaSSaNoO BrOvHi MD';
      const totalPlugins = visiblePlugins.length;

      const lines = [
        '╭━━━〔 👑 *BOT MENU* 〕━━━╮',
        '',
        `┃ 🤖 *Bot:* ${botName}`,
        `┃ 👤 *User:* ${pushName}`,
        `┃ ⚡ *Prefix:* ${prefix}`,
        `┃ 📦 *Plugins:* ${totalPlugins}`,
        '',
        '╰━━━━━━━━━━━━━━━━━━━━╯',
      ];

      for (const [category, commands] of sortedCategories) {
        lines.push('');
        lines.push(`╭─❖ *${category.toUpperCase()}*`);

        // Display two commands per line
        for (let i = 0; i < commands.length; i += 2) {
          const first = commands[i];
          const second = commands[i + 1];

          const firstName = `${first.owner === true ? '👑 ' : ''}${prefix}${first.name}`;
          const secondName = second
            ? `${second.owner === true ? '👑 ' : ''}${prefix}${second.name}`
            : '';

          lines.push(
            second
              ? `│ ${firstName}  •  ${secondName}`
              : `│ ${firstName}`
          );
        }

        lines.push('╰──────────────❖');
      }

      lines.push('');
      lines.push('> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑');

      const caption = lines.join('\n');

      // Send menu image with caption
      await sock.sendMessage(
        jid,
        {
          image: { url: BOT_IMAGE },
          caption,
        },
        { quoted: msg }
      );

    } catch (error) {
      console.error('[MENU PLUGIN ERROR]', error);

      // Fallback: send text menu if image sending fails
      try {
        const fallback = [
          '╭━━━〔 👑 *BOT MENU* 〕━━━╮',
          `┃ 🤖 *Bot:* ${config?.botName || 'HaSSaNoO BrOvHi MD'}`,
          `┃ 👤 *User:* ${pushName || 'User'}`,
          `┃ ⚡ *Prefix:* ${prefix || '.'}`,
          '╰━━━━━━━━━━━━━━━━━━━━╯',
          '',
          '> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑',
        ].join('\n');

        await reply(fallback);
      } catch (fallbackError) {
        console.error('[MENU FALLBACK ERROR]', fallbackError);
      }
    }
  },
};
