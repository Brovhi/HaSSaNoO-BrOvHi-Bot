const ORDER = ['General', 'Admin', 'Owner'];
const ICONS = { General: '🌐', Admin: '🛡️', Owner: '👑' };

export default {
  name: 'menu',
  aliases: ['help', 'commands'],
  category: 'General',
  description: 'Show all commands',
  async run({ reply, plugins, prefix, config }) {
    // Group runnable plugins by category (built dynamically from loaded plugins)
    const cats = {};
    for (const p of plugins) {
      if (typeof p.run !== 'function' || p.hidden) continue;
      (cats[p.category || 'General'] ||= []).push(p);
    }
    const names = [...ORDER.filter((c) => cats[c]), ...Object.keys(cats).filter((c) => !ORDER.includes(c))];

    let out = `╭━━━〔 🤖 *${config.botName}* 〕━━━╮\n┃ Prefix: *${prefix}*\n╰━━━━━━━━━━━━━━━━━━━━╯\n`;
    for (const c of names) {
      out += `\n${ICONS[c] || '📁'} *${c.toUpperCase()}*\n`;
      for (const p of cats[c].sort((a, b) => a.name.localeCompare(b.name))) {
        out += `  ◦ ${prefix}${p.name} — ${p.description || ''}\n`;
      }
    }
    out += `\n_Powered by ${config.botName}_`;
    await reply(out.trim());
  },
};
