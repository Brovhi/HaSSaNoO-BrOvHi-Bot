export default {
  name: 'ping',
  aliases: ['speed'],
  category: 'General',
  description: 'Check bot latency',
  async run({ sock, jid, msg }) {
    const start = Date.now();
    const sent = await sock.sendMessage(jid, { text: '🏓 Pinging…' }, { quoted: msg });
    const ms = Date.now() - start;

    const filled = Math.max(1, Math.min(10, 10 - Math.floor(ms / 150)));
    const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
    const rating = ms < 300 ? 'Excellent 🚀' : ms < 800 ? 'Good ✅' : ms < 1500 ? 'Average ⚠️' : 'Slow 🐢';

    await sock.sendMessage(jid, {
      text: `🏓 *Pong!*\n\n⚡ Latency: *${ms} ms*\n📶 [${bar}]\n📊 Speed: ${rating}`,
      edit: sent.key, // edits the "Pinging…" message instead of sending a new one
    });
  },
};
