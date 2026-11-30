/**
 * ═══════════════════════════════════════════════
 * 🎵 Plugin Name   : YouTube Audio Downloader (Multi-API)
 * 👑 Author        : HaSSaN BrOvHi
 * 📝 Description   : Download YT audio by link or name.
 * ⚙️ Command       : .yta <link or song name>
 * ═══════════════════════════════════════════════
 */

const { bot, isUrl, getBuffer } = require('../lib')
const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args))

const OWNER_NAME = '👑 𝐇𝐚𝐒𝐒𝐚𝐧 𝐁𝐫𝐎𝐯𝐇𝐢 👑'

// 🔄 5 Different APIs to try
const AUDIO_APIS = [
  {
    name: 'Siputzx',
    url: (u) => `https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(u)}`,
    extract: (j) => j.data?.url || j.data?.dl || j.result?.url
  },
  {
    name: 'Nexoracle',
    url: (u) => `https://api.nexoracle.com/downloader/ytmp3?apikey=free&url=${encodeURIComponent(u)}`,
    extract: (j) => j.result?.url || j.result?.dlink || j.result?.link
  },
  {
    name: 'Ryzendesu',
    url: (u) => `https://api.ryzendesu.vip/api/downloader/ytmp3?url=${encodeURIComponent(u)}`,
    extract: (j) => j.result?.url || j.url || j.result?.link
  },
  {
    name: 'Akuari',
    url: (u) => `https://api.akuari.my.id/downloader/youtube?link=${encodeURIComponent(u)}`,
    extract: (j) => j.result?.audio || j.result?.mp3 || j.result?.link
  },
  {
    name: 'BTCH',
    url: (u) => `https://btch-downloader-api-green.vercel.app/api/download/youtube?url=${encodeURIComponent(u)}`,
    extract: (j) => j.result?.audio || j.normalized?.media?.[0]?.url || j.result?.link
  }
]

async function searchYouTube(query) {
  try {
    const res = await fetch(`https://api.siputzx.my.id/api/s/youtube?query=${encodeURIComponent(query)}`)
    const json = await res.json()
    if (json.status && json.data && json.data.length > 0) {
      return { url: json.data[0].url, title: json.data[0].title }
    }
  } catch (e) { console.log('Search failed:', e.message) }
  return null
}

async function fetchAudio(ytUrl) {
  for (const api of AUDIO_APIS) {
    try {
      console.log(`[YTA] Trying ${api.name}...`)
      const res = await fetch(api.url(ytUrl), { timeout: 15000 })
      if (!res.ok) continue
      const json = await res.json()
      const audioUrl = api.extract(json)
      if (audioUrl && isUrl(audioUrl)) {
        console.log(`[YTA] ✅ ${api.name} worked!`)
        return { 
          url: audioUrl, 
          title: json.result?.title || json.title || json.data?.title || 'YouTube Audio',
          thumb: json.result?.thumbnail || json.thumbnail || json.data?.thumbnail || null
        }
      }
    } catch (e) {
      console.log(`[YTA] ❌ ${api.name} failed:`, e.message)
    }
  }
  return null
}

bot(
  {
    pattern: 'yta ?(.*)',
    desc: `Download YouTube Audio — By ${OWNER_NAME}`,
    type: 'download',
  },
  async (message, match) => {
    let input = match || (message.reply_message && message.reply_message.text)
    
    if (!input) {
      return await message.send(`*Example :* \n.yta Saiyaara\n.yta <youtube link>\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`)
    }

    const statusMsg = await message.send('_🔍 Processing your request..._')

    try {
      let ytUrl = input.trim()
      let videoTitle = 'YouTube Audio'

      // 🛑 Step 1: Search agar link nahi hai
      if (!isUrl(ytUrl) || (!ytUrl.includes('youtube.com') && !ytUrl.includes('youtu.be'))) {
        await message.send(`_🔍 Searching YouTube for "${input}"..._`)
        const search = await searchYouTube(input)
        if (!search) throw new Error('Song not found. Please try a different name.')
        ytUrl = search.url
        videoTitle = search.title
      }

      await message.send(`_⬇️ Downloading Audio... (Trying multiple sources)_`)

      // 🎧 Step 2: Audio URL fetch karein (Multi-API)
      const audioData = await fetchAudio(ytUrl)
      
      if (!audioData) {
        throw new Error('All audio sources failed. YouTube API servers are down right now. Please try again after some time.')
      }

      if (audioData.title && audioData.title !== 'YouTube Audio') {
        videoTitle = audioData.title
      }

      // 🖼️ Step 3: Audio Buffer download
      const audioBuffer = await getBuffer(audioData.url)
      if (!audioBuffer || !audioBuffer.buffer) {
        throw new Error('Audio file download failed. Please try again.')
      }

      // 🖤 Step 4: Audio send karein
      const caption = `🎵 *${videoTitle}*\n\n*Downloaded by ${OWNER_NAME}* 🖤\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`

      await message.send(
        audioBuffer.buffer,
        {
          mimetype: 'audio/mpeg',
          fileName: `${videoTitle.replace(/[^a-zA-Z0-9 ]/g, '')}-HaSSaN.mp3`,
          caption: caption,
        },
        'audio'
      )

      try { await message.client.sendMessage(message.jid, { delete: statusMsg.key }) } catch (e) {}

    } catch (err) {
      console.error('YTA Error:', err)
      await message.send(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`)
      try { await message.client.sendMessage(message.jid, { delete: statusMsg.key }) } catch (e) {}
    }
  }
)
