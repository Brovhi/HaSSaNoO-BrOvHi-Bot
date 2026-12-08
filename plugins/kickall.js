// .kickall — removes every member who is NOT an admin. Needs two steps so it can't happen by accident:
//   .kickall            shows how many people would be removed
//   .kickall confirm    (within 60 seconds) does it, a few people at a time
// Only a GROUP ADMIN can use it (bot owner status is not enough), and the bot must be admin too.
import { userOf, findParticipant, isAdminParticipant } from '../lib/utils.js';

const pending = new Map(); // "group:sender" -> time of the first .kickall
const running = new Set(); // groups being cleaned right now
const WAIT = 60_000;
const BATCH = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default {
  name: 'kickall',
  aliases: ['removeall'],
  category: 'Admin',
  description: 'Remove all non-admin members (asks to confirm)',
  usage: '.kickall  then  .kickall confirm',
  group: true,
  admin: true,
  botAdmin: true,

  async run(ctx) {
    const { jid, sender, participants, args, reply, sock, isAdmin, botUsers } = ctx;
    if (!isAdmin) return reply('🛡️ Only a *group admin* can use .kickall.'); // no owner bypass: this is destructive

    const key = `${jid}:${sender}`;
    const sub = (args[0] || '').toLowerCase();
    if (running.has(jid)) return reply('⏳ A clean-up is already running in this group.');

    if (sub === 'cancel') { pending.delete(key); return reply('✅ Cancelled.'); }

    const me = findParticipant(participants, [...botUsers].map((u) => `${u}@s.whatsapp.net`));
    const targets = participants
      .filter((p) => !isAdminParticipant(p) && p !== me && !botUsers.has(userOf(p.id)))
      .map((p) => p.id);
    if (!targets.length) return reply('👥 There are no non-admin members to remove.');

    if (sub !== 'confirm') {
      pending.set(key, Date.now());
      return reply(
        `⚠️ *This will remove ${targets.length} member(s)* — everyone except admins.\n\n` +
        `To continue, send *.kickall confirm* within 60 seconds.\nTo stop, send *.kickall cancel*.`,
      );
    }

    if (Date.now() - (pending.get(key) || 0) > WAIT) {
      pending.delete(key);
      return reply('⌛ Please send *.kickall* first, then *.kickall confirm* within 60 seconds.');
    }
    pending.delete(key);
    running.add(jid);

    await reply(`🧹 Removing ${targets.length} member(s)… this takes a little while.`);
    let removed = 0;
    let failed = 0;
    const delayMs = Number(process.env.KICKALL_DELAY_MS) || 2500; // go slowly: WhatsApp dislikes mass removals
    try {
      for (let i = 0; i < targets.length; i += BATCH) {
        const batch = targets.slice(i, i + BATCH);
        try {
          await sock.groupParticipantsUpdate(jid, batch, 'remove');
          removed += batch.length;
        } catch (e) {
          failed += batch.length;
          console.error('[kickall] batch failed:', e?.message);
        }
        if (i + BATCH < targets.length) await sleep(delayMs);
      }
    } finally {
      running.delete(jid);
    }
    return reply(`✅ Done. Removed *${removed}*${failed ? `, could not remove *${failed}*` : ''}.`);
  },
};
              
