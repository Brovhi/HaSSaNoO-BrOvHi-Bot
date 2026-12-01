import { getContent, getContextInfo, userOf } from '../lib/utils.js';

const digits = (s) => String(s).replace(/\D/g, '');

/** Collects target users from @mentions, a replied-to message, or typed numbers. */
function targetsFrom(ctx) {
  const out = new Set();
  const info = getContextInfo(getContent(ctx.msg.message));
  for (const j of info?.mentionedJid || []) out.add(userOf(j));
  if (ctx.quoted?.participant) out.add(userOf(ctx.quoted.participant));
  for (const a of ctx.args) {
    const d = digits(a);
    if (d.length >= 8 && d.length <= 15) out.add(d);
  }
  return [...out];
}

export default {
  name: 'sudo',
  aliases: ['addsudo', 'delsudo', 'sudolist'],
  category: 'Owner',
  description: 'Give or remove owner-level access',
  usage: '.sudo add <number|@user|reply>  •  .sudo del …  •  .sudo list',
  owner: true,

  async run(ctx) {
    const { command, args, access, reply, isRealOwner } = ctx;
    const action =
      command === 'addsudo' ? 'add' : command === 'delsudo' ? 'del' : command === 'sudolist' ? 'list'
      : (args[0] || 'list').toLowerCase();

    if (action === 'list') {
      const list = access.getSudo();
      return reply(
        list.length
          ? `👑 *Sudo users (${list.length})*\n` + list.map((u, i) => `${i + 1}. +${u}${access.isEnvSudo(u) ? ' _(permanent)_' : ''}`).join('\n')
          : '👑 No sudo users yet.\nAdd one with *.sudo add 923001234567*',
      );
    }

    if (!['add', 'del', 'remove'].includes(action)) {
      return reply('Usage:\n*.sudo add <number | @user | reply>*\n*.sudo del <number | @user | reply>*\n*.sudo list*');
    }
    if (!isRealOwner) return reply('⛔ Only the main owner can add or remove sudo users.');

    const targets = targetsFrom(ctx);
    if (!targets.length) return reply('Give me a number, tag someone, or reply to their message.\nExample: *.sudo add 923001234567*');

    const done = [];
    for (const u of targets) {
      if (action === 'add') access.addSudo(u);
      else {
        if (access.isEnvSudo(u)) { await reply(`ℹ️ +${u} is set in the SUDO config var. Remove it there.`); continue; }
        access.delSudo(u);
      }
      done.push(`+${u}`);
    }
    if (done.length) {
      await reply(action === 'add'
        ? `✅ Sudo access given to ${done.join(', ')}`
        : `🗑️ Sudo access removed from ${done.join(', ')}`);
    }
  },
};
        
