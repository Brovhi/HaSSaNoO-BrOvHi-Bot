import { formatUptime } from '../lib/utils.js';

const ORDER = ['General', 'Download', 'Tools', 'Admin', 'Owner'];
const ICONS = { General: '🌐', Download: '📥', Tools: '🎨', Admin: '🛡️', Owner: '👑' };
// Banner shown above the menu. Override with the MENU_IMAGE config var, or set to '' for text only.
const IMAGE = process.env.MENU_IMAGE ?? 'https://i.ibb.co/s9RGhV4j/6a46ba9690b9.jpg';
const LINE = '──────────────';

function access(p) {
  if (p.owner) return '👑 Owner only';
  if (p.admin) return '🛡️ Group admins';
  if (p.group) return '👥 Groups only';
  return '✅ Everyone';
}

/** ".menu play" -> detail card for one command */
function detailCard(p, prefix) {
  const aliases = (p.aliases || []).map((a) => prefix + a).join(', ') || '—';
  return (
    `╭─❖ *${prefix}${p.name.toUpperCase()}* ❖\n` +
    `│ 📝 ${p.description || '—'}\n` +
    `│ 💡 Usage: ${p.usage || prefix + p.name}\n` +
    `│ 🔁 Aliases: ${aliases}\n` +
    `│ 🔐 Access: ${access(p)}\n` +
    `╰${LINE}❖`
  );
}

export default {
  name: 'menu',
  aliases: ['help', 'commands', 'list'],
  category: 'General',
  description: 'Show all commands',
  usage: '.menu  or  .menu <command>',

  async run(ctx) {
    const { reply, plugins, prefix, config, args, sock, jid, msg, pushName } = ctx;
    const runnable = plugins.filter((p) => typeof p.run === 'function' && !p.hidden);

    // ── .menu <command> ──
    if (args[0]) {
      const q = args[0].toLowerCase().replace(prefix, '');
      const p = runnable.find((x) => x.name === q || (x.aliases || []).includes(q));
      return reply(p ? detailCard(p, prefix) : `❌ No command named *${q}*. Type *${prefix}menu* to see all commands.`);
    }

    // ── group by category ──
    const cats = {};
    for (const p of runnable) (cats[p.category || 'General'] ||= []).push(p);
    const names = [...ORDER.filter((c) => cats[c]), ...Object.keys(cats).filter((c) => !ORDER.includes(c))];

    const header =
      `╔════════════════════╗\n` +
      `   ✨ *${config.botName.toUpperCase()}* ✨\n` +
      `╚════════════════════╝\n\n` +
      `👋 Hello, *${pushName || 'there'}*!\n\n` +
      `╭─❖ *BOT INFO* ❖\n` +
      `│ 👑 Owner: ${config.ownerName}\n` +
      `│ 🔰 Prefix: [ ${prefix} ]\n` +
      `│ ⏱️ Uptime: ${formatUptime(process.uptime())}\n` +
      `│ 📦 Commands: ${runnable.length}\n` +
      `╰${LINE}❖`;

    const list =
      names
        .map((c) => {
          const rows = cats[c]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((p) => `│ ➤ ${prefix}${p.name}`)
            .join('\n');
          return `╭─❖ ${ICONS[c] || '📁'} *${c.toUpperCase()}* ❖\n${rows}\n╰${LINE}❖`;
        })
        .join('\n\n') +
      `\n\n💡 Type *${prefix}menu <command>* for details.\n_Powered by ${config.ownerName}_`;

    // ── send: banner image + menu (single message if it fits, otherwise two) ──
    if (IMAGE) {
      try {
        const full = `${header}\n\n${list}`;
        if (full.length <= 1000) {
          return await sock.sendMessage(jid, { image: { url: IMAGE }, caption: full }, { quoted: msg });
        }
        await sock.sendMessage(jid, { image: { url: IMAGE }, caption: header }, { quoted: msg });
        return await reply(list);
      } catch (e) {
        console.error('[menu] image failed, sending text:', e?.message);
      }
    }
    await reply(`${header}\n\n${list}`);
  },
};
