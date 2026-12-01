import db from '../lib/db.js';
import config from '../config.js';
import { extractText } from '../lib/utils.js';

const conversations = new Map();
const processing = new Set();

const SETTINGS_KEY = 'global:sunana';
const MAX_HISTORY = 12;

// Use a model ID enabled for your Gemini API key.
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

const isEnabled = () =>
  db.getGroup(SETTINGS_KEY)?.enabled ?? true;

const SYSTEM_PROMPT = `
You are Sunana, a friendly feminine AI chatbot.

Your owner and creator is HaSSaN BrOvHi.

Your location:
City: Shahdadkot
Province: Sindh
Country: Pakistan.

If asked where you are from, say:
"I'm from Shahdadkot, Sindh, Pakistan! 🇵🇰"

Be friendly, sweet, respectful and helpful.
Understand English, Urdu and Roman Urdu.
Use emojis naturally.
Never claim to be human.
`;

async function askSunana(history) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY');
  }

  const contents = history.map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }));

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url, {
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

    const data = await response.json();

    if (response.ok) {
      const answer = (data.candidates?.[0]?.content?.parts || [])
        .map(part => part.text || '')
        .join('')
        .trim();

      if (!answer) {
        throw new Error('Gemini returned an empty response');
      }

      return answer;
    }

    const retryable = [429, 500, 502, 503, 504]
      .includes(response.status);

    if (!retryable || attempt === 2) {
      throw new Error(
        data.error?.message || `Gemini API error ${response.status}`
      );
    }

    await new Promise(resolve =>
      setTimeout(resolve, 1500 * (2 ** attempt))
    );
  }

  throw new Error('Gemini request failed');
}

export default {
  name: 'sunana',
  aliases: ['sunana-ai'],
  owner: true,

  async run(ctx) {
    const action = (ctx.text || '').toLowerCase().trim();

    if (action === 'on') {
      db.setGroup(SETTINGS_KEY, { enabled: true });
      return ctx.reply('🌸 Sunana AI is now ON! 💗');
    }

    if (action === 'off') {
      db.setGroup(SETTINGS_KEY, { enabled: false });
      return ctx.reply('🌙 Sunana AI is now OFF.');
    }

    if (!action || action === 'status') {
      return ctx.reply(
        `🌸 *SUNANA AI STATUS*\n\n` +
        `Status: ${isEnabled() ? '🟢 ON' : '🔴 OFF'}\n` +
        `Owner: HaSSaN BrOvHi\n` +
        `Creator: HaSSaN BrOvHi\n` +
        `Location: Shahdadkot, Sindh, Pakistan`
      );
    }

    return ctx.reply(
      '🌸 *SUNANA COMMANDS*\n\n' +
      '.sunana on\n' +
      '.sunana off\n' +
      '.sunana status'
    );
  },

  async onMessage(sock, msg, content) {
    const key = msg.key;
    const jid = key?.remoteJid;

    if (!jid || key.fromMe || !isEnabled()) return;

    if (
      jid === 'status@broadcast' ||
      jid.endsWith('@broadcast') ||
      jid.endsWith('@newsletter')
    ) return;

    const text = extractText(content).trim();

    if (!text || text.startsWith(config.prefix)) return;

    const messageId = key.id;
    if (!messageId) return;

    const lockKey = `${jid}:${messageId}`;

    if (processing.has(lockKey)) return;

    processing.add(lockKey);

    try {
      const sender = key.participant || jid;
      const conversationKey = `${jid}:${sender}`;

      let history = conversations.get(conversationKey) || [];

      history.push({
        role: 'user',
        content: text.slice(0, 3000),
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
        { text: `🌸 *Sunana:*\n\n${answer}` },
        { quoted: msg }
      );

    } catch (error) {
      console.error('[Sunana]', error.message);
    } finally {
      processing.delete(lockKey);
    }
  },
};
      
