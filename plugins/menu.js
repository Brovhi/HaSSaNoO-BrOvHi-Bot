export default {
  name: 'menu',
  category: 'General',
  description: 'Premium dynamic bot menu',
  aliases: ['help', 'commands'],

  async run(ctx) {
    const {
      sock,
      jid,
      reply,
      plugins = [],
      prefix = '.',
      config = {},
      pushName = 'User'
    } = ctx;

    const BOT_IMAGE =
      'https://res.cloudinary.com/dtz0urit6/image/upload/q_auto:best,f_jpg/cloudinary-tools-uploads/ggvi20mjk7ffyq8gwr2i';

    const botName = config.botName || 'HaSSaNoO BrOvHi MD';

    // Exclude hidden and invalid plugins.
    const visiblePlugins = plugins.filter(plugin =>
      plugin &&
      plugin.name &&
      plugin.hidden !== true
    );

    // Group commands dynamically by category.
    const categories = new Map();

    for (const plugin of visiblePlugins) {
      const category =
        typeof plugin.category === 'string' &&
        plugin.category.trim()
          ? plugin.category.trim()
          : 'Other';

      if (!categories.has(category)) {
        categories.set(category, []);
      }

      categories.get(category).push(plugin);
    }

    const pad = (value, width = 22) => {
      const text = String(value);
      return text.length >= width
        ? text
        : text + ' '.repeat(width - text.length);
    };

    const lines = [];

    lines.push('╭━━━━━━━━━━━━━━━━━━━━━━╮');
    lines.push('       ✦  WELCOME  ✦');
    lines.push('╰━━━━━━━━━━━━━━━━━━━━━━╯');
    lines.push('');
    lines.push(`👑 *${botName}*`);
    lines.push(`👤 User      : ${pushName || 'User'}`);
    lines.push(`⚡ Prefix    : ${prefix}`);
    lines.push(`🧩 Plugins   : ${visiblePlugins.length}`);
    lines.push(`📂 Categories: ${categories.size}`);
    lines.push('');
    lines.push('╭─────── ❖ COMMAND CENTER ❖ ───────╮');

    const sortedCategories = [...categories.entries()]
      .sort(([a], [b]) => a.localeCompare(b));

    for (const [category, categoryPlugins] of sortedCategories) {
      lines.push('');
      lines.push(`╭─❖ 「 ${category.toUpperCase()} 」`);
      lines.push('│');

      categoryPlugins.sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      const commands = categoryPlugins.map(plugin => {
        const crown = plugin.owner === true ? ' 👑' : '';
        return `${prefix}${plugin.name}${crown}`;
      });

      // Two commands per line.
      for (let i = 0; i < commands.length; i += 2) {
        const left = commands[i];
        const right = commands[i + 1] || '';

        lines.push(
          `│  ${pad(left, 22)}${right}`
        );
      }

      lines.push('╰──────────────❖');
    }

    lines.push('');
    lines.push('╭━━━━━━━━━━━━━━━━━━━━━━╮');
    lines.push('       ✦ BOT STATUS ✦');
    lines.push('╰━━━━━━━━━━━━━━━━━━━━━━╯');
    lines.push('');
    lines.push(`⚡ Fast • Dynamic • Powerful`);
    lines.push(`📌 Total Commands: ${visiblePlugins.length}`);
    lines.push('');
    lines.push('> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑');

    const caption = lines.join('\n');

    try {
      await sock.sendMessage(
        jid,
        {
          image: { url: BOT_IMAGE },
          caption,
          mimetype: 'image/jpeg'
        },
        { quoted: ctx.msg }
      );
    } catch (error) {
      console.error('MENU IMAGE ERROR:', error);

      try {
        await reply(caption);
      } catch (fallbackError) {
        console.error('MENU FALLBACK ERROR:', fallbackError);
      }
    }
  }
};
