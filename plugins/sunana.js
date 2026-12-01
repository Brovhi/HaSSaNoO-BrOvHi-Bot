import db from '../lib/db.js';
import config from '../config.js';

const conversations = new Map();
const processing = new Set();

const SETTINGS_KEY = 'global:sunana';
const MAX_HISTORY = 12;

// Sahi Gemini Model
const MODEL = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

const isEnabled = () => {
  try {
    return db.getGroup(SETTINGS_KEY)?.enabled ?? true;
  } catch (e) {
    return true;
  }
};

const SYSTEM_PROMPT = `
You are Sunana, a friendly feminine AI chatbot.
Your owner and creator is HaSSaN BrOvHi.
Your location: Shahdadkot, Sindh, Pakistan.
If asked where you are from, say: "I'm from Shahdadkot, Sindh, Pakistan! 🇵🇰"
Be friendly, sweet, respectful and helpful.
Understand English, Urdu and Roman Urdu.
Use emojis naturally.
Never claim to be human.
`;

async function askSunana(history) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY Heroku mein set nahi hai.');

  const contents = history.map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }));

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: { maxOutputTokens: 350, temperature: 0.8 },
      }),
      signal: AbortSignal.timeout(30000),
    });

    const data = await response.json();

    if (response.ok) {
      const answer = (data.candidates?.[0]?.content?.parts || [])
        .map(part => part.text || '')
        .join('')
        .trim();

      if (!answer) throw new Error('Gemini ne khali jawab bheja.');
      return answer;
    }

    if (attempt === 2) {
      // Asli error wapas bhejein taake WhatsApp par dikhe
      throw new Error(data.error?.message || `API Error: ${response.status}`);
    }

    await new Promise(resolve => setTimeout(resolve, 1500));
  }
}

export default {
  name: 'sunana',
  category: 'AI',
  aliases: ['sunana-ai'],
  
  async run(ctx) {
    const action = (ctx.text || '').toLowerCase().trim();

    if (!ctx.isOwner) {
      return ctx.reply('⛔ Only the bot Owner can turn Sunana AI ON or OFF.');
    }

    if (action === 'on') {
      db.setGroup(SETTINGS_KEY, { enabled: true });
      return ctx.reply('🌸 Sunana AI is now ON! 💗');
    }

    if (action === 'off') {
      db.setGroup(SETTINGS_KEY, { enabled: false });
      return ctx.reply('🌙 Sunana AI is now OFF.');
    }

    return ctx.reply(`🌸 *Status:* ${isEnabled() ? 'ON 🟢' : 'OFF 🔴'}`);
  },

  // 👇 Yahan humne Error Handling add ki hai
  async before(ctx) {
    const { sock, msg, jid, body, prefix, sender, reply } = ctx;

    if (!isEnabled()) return false;
    if (body.startsWith(prefix)) return false;
    if (jid === 'status@broadcast' || jid.endsWith('@broadcast') || jid.endsWith('@newsletter')) return false;
    if (!body) return false;

    const messageId = msg.key.id;
    const lockKey = `${jid}:${messageId}`;
    if (processing.has(lockKey)) return false;

    processing.add(lockKey);

    try {
      const conversationKey = `${jid}:${sender}`;
      let history = conversations.get(conversationKey) || [];

      history.push({ role: 'user', content: body.slice(0, 3000) });
      history = history.slice(-MAX_HISTORY);

      const answer = await askSunana(history);

      history.push({ role: 'assistant', content: answer });
      conversations.set(conversationKey, history.slice(-MAX_HISTORY));

      await sock.sendMessage(jid, { text: `🌸 *Sunana:*\n\n${answer}` }, { quoted: msg });
      
      return true; 
    } catch (error) {
      console.error('[Sunana Error]', error.message);
      // 🛑 Agar API fail ho jaye, toh user ko chat mein error dikhayein
      await reply(`⚠️ *Sunana AI Error:*\n${error.message}\n\n_Check your API key in Heroku settings._`);
      return false;
    } finally {
      processing.delete(lockKey);
    }
  }
};
