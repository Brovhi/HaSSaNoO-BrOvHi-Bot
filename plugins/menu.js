const MENU_IMG = 'https://i.ibb.co/s9RGhV4j/6a46ba9690b9.jpg'; // 👈 Aapki Menu Pic
const OWNER_NAME = '👑 HaSSaN BrOvHi 👑';
const ORDER = ['General', 'Downloader', 'AI', 'Admin', 'Owner'];
const ICONS = { General: '🌐', Downloader: '📥', AI: '🤖', Admin: '🛡️', Owner: '👑' };

export default {
  name: 'menu',
  aliases: ['help', 'commands'],
  category: 'General',
  description: 'Show all commands',
  
  async run({ m, sock, reply, plugins, prefix, config }) {
    try {
        // Group runnable plugins by category
        const cats = {};
        for (const p of plugins) {
          if (typeof p.run !== 'function' || p.hidden) continue;
          (cats[p.category || 'General'] ||= []).push(p);
        }
        
        const names = [
            ...ORDER.filter((c) => cats[c]), 
            ...Object.keys(cats).filter((c) => !ORDER.includes(c))
        ];

        // 👇 Menu Header (Aapke Naam ke sath)
        let out = `╭━━━〔 🤖 *${config.botName}* 〕━━━╮\n`;
        out += `┃ 👑 Owner: ${OWNER_NAME}\n`;
        out += `┃ 🔰 Prefix: *${prefix}*\n`;
        out += `┃ 📦 Total Plugins: *${plugins.length}*\n`;
        out += `╰━━━━━━━━━━━━━━━━━━━━╯\n`;

        // Categories aur Commands list karein
        for (const c of names) {
          out += `\n${ICONS[c] || '📁'} *${c.toUpperCase()}*\n`;
          for (const p of cats[c].sort((a, b) => a.name.localeCompare(b.name))) {
            out += `  ◦ ${prefix}${p.name} — ${p.description || ''}\n`;
          }
        }
        
        // 👇 Footer Branding
        out += `\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`;

        // 🛡️ Safe Chat ID
        const chatId = m?.chat || m?.from || (m?.key && m.key.remoteJid);

        // Image ke sath Menu bhejein
        if (sock && chatId) {
            await sock.sendMessage(chatId, {
                image: { url: MENU_IMG },
                caption: out.trim()
            }, { quoted: m });
        } else {
            // Agar sock/chatId na mile toh sirf text bhej de
            await reply(out.trim());
        }

    } catch (err) {
        console.error('Menu Error:', err);
        await reply(`❌ Failed to load menu.\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`);
    }
  },
};
