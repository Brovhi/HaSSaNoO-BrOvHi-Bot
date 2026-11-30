const { bot, isUrl } = require('../lib')
const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args))

const OWNER_NAME = '👑 𝐇𝐚𝐒𝐒𝐚𝐧 𝐁𝐫𝐎𝐯𝐇𝐢 👑'

// Helper function jo ek API ko try karta hai
async function tryAPI(url, apiUrl, extractor) {
    try {
        const res = await fetch(apiUrl)
        if (!res.ok) return null
        const json = await res.json()
        const videoUrl = extractor(json)
        if (videoUrl && isUrl(videoUrl)) {
            return { url: videoUrl, title: json.title || json.result?.title || 'YouTube Video' }
        }
    } catch (e) {
        console.log(`API failed: ${apiUrl}`, e.message)
    }
    return null
}

bot(
  {
    pattern: 'ytv ?(.*)',
    desc: `YouTube Video Downloader — By ${OWNER_NAME}`,
    type: 'download',
  },
  async (message, match) => {
    let url = match || (message.reply_message && message.reply_message.text)
    
    if (!url || !isUrl(url) || (!url.includes('youtube.com') && !url.includes('youtu.be'))) {
      return await message.send(
        `╭━━━━━•❥•━━━━━╮
   📺 𝖸𝖮𝖴𝖳𝖴𝖡𝖤 𝖵𝖨𝖣𝖤𝖮 📺
╰━━━━━•❥•━━━━━╯

*Example :*
.ytv <youtube link>

> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`
      )
    }

    const statusMsg = await message.send('_⏳ Downloading YouTube video... (Trying multiple sources)_')

    try {
      let result = null

      // 1. Try btch-downloader-api (jo Instagram ke liye chali thi)
      result = await tryAPI(
          url,
          `https://btch-downloader-api-green.vercel.app/api/download/youtube?url=${encodeURIComponent(url)}`,
          (json) => json.result?.link || json.result?.mp4 || json.result?.url || json.normalized?.media?.[0]?.url
      )

      // 2. Agar fail ho, toh Nexoracle try karein
      if (!result) {
          result = await tryAPI(
              url,
              `https://api.nexoracle.com/downloader/ytmp4?apikey=free&url=${encodeURIComponent(url)}`,
              (json) => json.result?.url || json.result?.link
          )
      }

      if (!result) {
          throw new Error('All download sources failed. The video might be age-restricted, private, or the API is temporarily down. Please try again in a few minutes.')
      }

      const caption = `📺 *${result.title}*\n\n*Downloaded by ${OWNER_NAME}* 🖤\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`

      await message.sendFromUrl(result.url, { caption })
      
      try { await message.client.sendMessage(message.jid, { delete: statusMsg.key }) } catch (e) {}

    } catch (err) {
      console.error('YT Video Error:', err)
      await message.send(`❌ *Download failed!*\n\n*Reason:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`)
      try { await message.client.sendMessage(message.jid, { delete: statusMsg.key }) } catch (e) {}
    }
  }
)
