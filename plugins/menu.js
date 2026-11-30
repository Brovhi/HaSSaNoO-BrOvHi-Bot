let handler = async (m, { conn, usedPrefix }) => {
  let name = conn.getName(m.sender)
  
  let menu = `
╔════════════════════════════════╗
║   ⚡ HaSSaN BrOvHi MD BoT ⚡    ║
╚════════════════════════════════╝

> SYSTEM ONLINE
> USER : ${name}
> SELECT OPTION

[ 01 ]  ›  AI CHAT
[ 02 ]  ›  DOWNLOADER
[ 03 ]  ›  TOOLS
[ 04 ]  ›  GAMES
[ 05 ]  ›  MEDIA
[ 06 ]  ›  GROUP
[ 07 ]  ›  INFO
[ 08 ]  ›  OWNER

────────────────────────
TYPE • NUMBER TO PROCEED
`.trim()

  await conn.sendMessage(m.chat, {
    text: menu,
    contextInfo: {
      externalAdReply: {
        title: 'HaSSaN BrOvHi MD BoT',
        body: '⚡ Cyber System Online',
        thumbnailUrl: 'https://telegra.ph/file/your-image-here.jpg', // optional
        sourceUrl: '',
        mediaType: 1,
        renderLargerThumbnail: true
      }
    }
  }, { quoted: m })
}

handler.help = ['menu']
handler.tags = ['main']
handler.command = /^(menu|help|bot)$/i

export default handler
