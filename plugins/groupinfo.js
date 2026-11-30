import { isAdminParticipant, userOf } from '../lib/utils.js';

export default {
  name: 'groupinfo',
  aliases: ['ginfo'],
  category: 'General',
  description: 'Show group details',
  group: true,
  async run({ reply, groupMetadata: g, participants }) {
    const admins = participants.filter(isAdminParticipant);
    const created = g.creation ? new Date(g.creation * 1000).toLocaleDateString('en-GB') : 'Unknown';
    const list = admins.map((a, i) => `  ${i + 1}. @${userOf(a.id)}`).join('\n') || '  —';

    await reply(
      `📛 *Group:* ${g.subject}\n` +
      `👥 *Members:* ${participants.length}\n` +
      `🛡️ *Admins:* ${admins.length}\n${list}\n` +
      `📅 *Created:* ${created}\n\n` +
      `📝 *Description:*\n${g.desc?.toString().trim() || 'No description'}`,
      { mentions: admins.map((a) => a.id) },
    );
  },
};
