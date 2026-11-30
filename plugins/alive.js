import { formatUptime } from '../lib/utils.js';

export default {
  name: 'alive',
  category: 'General',
  description: 'Check if the bot is running',
  async run({ reply, config }) {
    const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    await reply(
      `╭━━━〔 🤖 *${config.botName}* 〕━━━╮\n` +
      `┃ ✨ I am alive and running!\n` +
      `┃ ⏱️ Uptime: ${formatUptime(process.uptime())}\n` +
      `┃ 💾 Memory: ${mem} MB\n` +
      `┃ 🔰 Prefix: ${config.prefix}\n` +
      `┃ 👑 Owner: ${config.ownerName}\n` +
      `╰━━━━━━━━━━━━━━━━━━━━╯`,
    );
  },
};
