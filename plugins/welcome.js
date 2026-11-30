import { parseToggle, userOf } from '../lib/utils.js';
import { getGroupMetadata } from '../lib/groupCache.js';
import db from '../lib/db.js';

export default {
  name: 'welcome',
  category: 'Admin',
  description: 'Welcome new members (on/off)',
  usage: '.welcome on|off',
  group: true,
  admin: true,

  async run({ jid, args, reply, db }) {
    const state = parseToggle(args[0]);
    if (state === null) {
      return reply(`👋 Welcome is *${db.getGroup(jid).welcome ? 'ON' : 'OFF'}*.\nUsage: .welcome on|off`);
    }
    db.setGroup(jid, { welcome: state });
    await reply(`👋 Welcome messages turned *${state ? 'ON ✅' : 'OFF ❌'}*.`);
  },

  // Triggered by group-participants.update
  async participantsUpdate(sock, { id, action, participants }) {
    if (action !== 'add' || !db.getGroup(id).welcome) return;

    const botUser = userOf(sock.user?.id);
    const members = participants.filter((p) => userOf(p) !== botUser);
    if (!members.length) return;

    const meta = await getGroupMetadata(sock, id).catch(() => null);
    const tags = members.map((p) => `@${userOf(p)}`).join(' ');
    await sock.sendMessage(id, {
      text:
        `🎉 *Welcome* ${tags}!\n\n` +
        `You've joined *${meta?.subject || 'the group'}*.\n` +
        `Please read the rules and enjoy your stay. 💫`,
      mentions: members,
    });
  },
};
