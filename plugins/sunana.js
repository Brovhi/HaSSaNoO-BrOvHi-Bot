import db from '../lib/db.js';
import config from '../config.js';

const conversations = new Map();
const processing = new Set();

const SETTINGS_KEY = 'global:sunana';
const MAX_HISTORY = 12;
const MODEL =
  process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

const SYSTEM_PROMPT = `
You are Sunana, a friendly feminine AI chatbot.
Your owner and creator is HaSSaN BrOvHi.
Your location is Shahdadkot, Sindh, Pakistan.
If asked where you are from, say:
"I'm from Shahdadkot, Sindh, Pakistan! 🇵🇰"
Be friendly, sweet, respectful and helpful.
Understand English, Urdu and Roman Urdu.
Use emojis naturally.
Never claim to be human.
`;

function isEnabled() {
  try {
    return db.getGroup(SETTINGS_KEY)?.enabled ?? true;
  } catch {
    return true;
  }
}

async function askSunana(history) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in Heroku Config Vars.');
  }

  const contents = history.map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }));

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

  for (let attempt = 0; attempt < 3; attempt++) {
    let response;
    let data;

    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents,
          generationConfig: {
            maxOutputTokens: 350,
            temperature: 0.8,
          },
        }),
        signal: AbortSignal.timeout(30000),
      });

      data = await response.json();
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 1500));
      continue;
    }

    if (response.ok) {
      const answer = (
        data.candidates?.[0]?.content?.parts || []
      )
        .map(part => part.text || '')
        .join('')
        .trim();

      if (!answer) {
        throw new Error('Gemini returned an empty response.');
      }

      return answer;
    }

    const message =
      data.error?.message || `Gemini API Error: ${response.status}`;

    if (
      ![429, 500, 502, 503, 504].includes(response.status) ||
      attempt === 2
    ) {
      throw new Error(message);
    }

    await new Promise(resolve =>
      setTimeout(resolve, 1500 * (attempt + 1))
    );
  }

  throw new Error('Gemini request failed.');
}

export default {
  name: 'sunana',
  category: 'AI',
  aliases: ['sunana-ai'],

  async run(ctx) {
    const action = (ctx.text || '').toLowerCase().trim();

    if (!ctx.isOwner) {
      return ctx.reply(
        '⛔ Only the bot owner can control Sunana AI.'
      );
    }

    if (action === 'on') {
      db.setGroup(SETTINGS_KEY, { enabled: true });
      return ctx.reply('🌸 Sunana AI is now ON! 💗');
    }

    if (action === 'off') {
      db.setGroup(SETTINGS_KEY, { enabled: false });
      return ctx.reply('🌙 Sunana AI is now OFF.');
    }

    return ctx.reply(
      `🌸 *Sunana Status:* ${isEnabled() ? 'ON 🟢' : 'OFF 🔴'}`
    );
  },

  async onMessage(sock, msg, content) {
    try {
      const jid = msg?.key?.remoteJid;

      if (!jid || msg.key.fromMe) return;
      if (!isEnabled()) return;

      if (
        jid === 'status@broadcast' ||
        jid.endsWith('@broadcast') ||
        jid.endsWith('@newsletter')
      ) return;

      const body =
        typeof content === 'string' ? content.trim() : '';

      if (!body) return;

      const prefix = config.prefix || '.';

      if (body.startsWith(prefix)) return;

      const messageId = msg.key.id;
      if (!messageId) return;

      const lockKey = `${jid}:${messageId}`;

      if (processing.has(lockKey)) return;

      processing.add(lockKey);

      try {
        const sender = msg.key.participant || jid;
        const conversationKey = `${jid}:${sender}`;

        let history =
          conversations.get(conversationKey) || [];

        history.push({
          role: 'user',
          content: body.slice(0, 3000),
        });

        history = history.slice(-MAX_HISTORY);

        const answer = await askSunana(history);

        history.push({
          role: 'assistant',
          content: answer,
        });

        conversations.set(
          conversationKey,
          history.slice(-MAX_HISTORY)
        );

        await sock.sendMessage(
          jid,
          {
            text: `🌸 *Sunana:*\n\n${answer}`,
          },
          { quoted: msg }
        );
      } finally {
        processing.delete(lockKey);
      }
    } catch (error) {
      console.error('[Sunana Error]', error.message);

      const jid = msg?.key?.remoteJid;

      if (jid) {
        await sock.sendMessage(
          jid,
          {
            text: `⚠️ *Sunana AI Error:*\n${error.message}`,
          },
          { quoted: msg }
        ).catch(() => {});
      }
    }
  },
};
