Skip to content
Brovhi/ai.ji Secret
Created 3 weeks ago
Clone this repository at &lt;script src=&quot;https://gist.github.com/Brovhi/17a76b8248a10e4f4e6b8a65f63e115b.js&quot;&gt;&lt;/script&gt;
<script src="https://gist.github.com/Brovhi/17a76b8248a10e4f4e6b8a65f63e115b.js"></script>
Code
Revisions
1
ai.ji
/**
 * ═══════════════════════════════════════════════
 * 🧠 Plugin Name   : BrOvHi AI (No API Key Needed)
 * 👑 Author        : HaSSaN BrOvHi
 * ⚙️ Command       : .ai <question>
 * ═══════════════════════════════════════════════
 */

const { bot } = require('../lib')
const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args))

const OWNER_NAME = '👑 𝐇𝐚𝐒𝐒𝐚𝐧 𝐁𝐫𝐎𝐯𝐇𝐢 👑'

bot(
  {
    pattern: 'ai ?(.*)',
    fromMe: false,
    desc: `Free AI Chatbot — By ${OWNER_NAME}`,
    type: 'ai',
  },
  async (message, match) => {
    let query = match || (message.reply_message && message.reply_message.text)
    
    if (!query) {
      return await message.send(`*Example :* \n.ai Who is HaSSaN BrOvHi?\n.ai Where are you from?\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`)
    }

    const statusMsg = await message.send('_🧠 Thinking..._')

    try {
      // AI ko sikhaya gaya hai ke wo kya jawab de
      const systemPrompt = `You are BrOvHi, a smart WhatsApp bot created by HaSSaN BrOvHi. 
Rules:
1. If asked who made you or who is HaSSaN BrOvHi, say: "HaSSaN BrOvHi is my creator. He is a genius developer, the King of this bot, and a true boss. 👑🔥"
2. If asked where are you from, say: "I am from Pakistan, Sindh, Shahdadkot. 🇵🇰"
3. Keep your replies short, friendly, and human-like.`
      
      const fullPrompt = encodeURIComponent(`${systemPrompt}\n\nUser: ${query}\nBrOvHi AI:`)

      // Free Pollinations API (No Key required)
      const res = await fetch(`https://text.pollinations.ai/${fullPrompt}`)
      const reply = await res.text()

      if (!reply || reply.trim() === '') {
        throw new Error('AI ne koi jawab nahi diya. Dobara try karein.')
      }

      await message.send(`🧠 *BrOvHi AI:*\n\n${reply}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`)
      
      // Loading message delete karein
      try { await message.client.sendMessage(message.jid, { delete: statusMsg.key }) } catch (e) {}

    } catch (err) {
      console.error('AI Error:', err)
      await message.send(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`)
      try { await message.client.sendMessage(message.jid, { delete: statusMsg.key }) } catch (e) {}
    }
  }
)
Comment
 

Leave a comment
Footer
© 2026 GitHub, Inc.
Footer navigation
Terms
Privacy
Security
Status
Community
Docs
Contact
Manage cookies
Do not share my personal information
