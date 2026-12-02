import db from '../lib/db.js';
import config from '../config.js';

const conversations = new Map();
const processing = new Set();
const sunanaMessageIds = new Set();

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

function isEnabled(jid) {
  try {
    return db.getGroup(`sunana:${jid}`)?.enabled === true;
  } catch {
    return false;
  }
}

function unwrapMessage(message) {
  let current = message;

  while (current) {
    const next =
      current.ephemeralMessage?.message ||
      current.viewOnceMessage?.message ||
      current.viewOnceMessageV2?.message;

    if (!next) break;
    current = next;
  }

  return current;
}

function getText(message) {
  const m = unwrapMessage(message);

  return (
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.imageMessage?.caption ||
    m?.videoMessage?.caption ||
    ''
  ).trim();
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

    const error = data.error?.message ||
      `Gemini API Error: ${response.status}`;

    if (![429, 500, 502, 503, 504].includes(response.status) ||
        attempt === 2) {
      throw new Error(error);
    }

    await new Promise(resolve =>
      setTimeout(resolve, 1500 * (attempt + 1))
    );
  }

  throw new Error('Gemini request failed.');
}

export default {
  name: 'sunana',
  aliases: ['sunana-ai'],
  category: 'AI',
  description: 'Control Sunana AI and chat with her',

  async run(ctx) {
    if (!ctx.isOwner) {
      return ctx.reply('⛔ Only the bot owner can control Sunana.');
    }

    const jid = ctx.jid;
    const action = (ctx.text || '').toLowerCase().trim();

    if (action === 'on') {
      db.setGroup(`sunana:${jid}`, { enabled: true });
      return ctx.reply('🌸 Sunana is ON in this chat!\n💗 Reply to or mention Sunana to chat.');
    }

    if (action === 'off') {
      db.setGroup(`sunana:${jid}`, { enabled: false });
      return ctx.reply('🌙 Sunana is now OFF in this chat.');
    }

    return ctx.reply(
      `🌸 *SUNANA STATUS*\n\n${isEnabled(jid) ? '🟢 ON' : '🔴 OFF'}\n\nUse .sunana on or .sunana off`
    );
  },

  async onMessage(sock, msg, content) {
    try {
      const jid = msg?.key?.remoteJid;

      if (!jid || msg.key.fromMe) return;
      if (!isEnabled(jid)) return;

      if (
        jid === 'status@broadcast' ||
        jid.endsWith('@broadcast') ||
        jid.endsWith('@newsletter')
      ) return;

      const message = unwrapMessage(msg.message);
      const body = getText(message) ||
        (typeof content === 'string' ? content.trim() : '');

      if (!body) return;

      const prefix = config.prefix || '.';
      if (body.startsWith(prefix)) return;

      const context =
        message?.extendedTextMessage?.contextInfo ||
        message?.imageMessage?.contextInfo ||
        message?.videoMessage?.contextInfo;

      const quotedId = context?.stanzaId;

      const mentioned =
        context?.mentionedJid || [];

      const isReplyToSunana =
        quotedId && sunanaMessageIds.has(quotedId);

      const botJid = sock.user?.id?.split(':')[0] + '@s.whatsapp.net';

      const isMentioned =
        mentioned.some(id =>
          id.split('@')[0].split(':')[0] ===
          botJid.split('@')[0]
        );

      if (!isReplyToSunana && !isMentioned) return;

      const messageId = msg.key.id;
      if (!messageId) return;

      const lockKey = `${jid}:${messageId}`;
      if (processing.has(lockKey)) return;

      processing.add(lockKey);

      try {
        const sender = msg.key.participant || jid;
        const conversationKey = `${jid}:${sender}`;

        let history = conversations.get(conversationKey) || [];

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

        const sent = await sock.sendMessage(
          jid,
          {
            text: `🌸 *Sunana:*\n\n${answer}`,
          },
          { quoted: msg }
        );

        if (sent?.key?.id) {
          sunanaMessageIds.add(sent.key.id);

          // Keep the in-memory ID collection bounded.
          if (sunanaMessageIds.size > 1000) {
            const oldest = sunanaMessageIds.values().next().value;
            sunanaMessageIds.delete(oldest);
          }
        }
      } finally {
        processing.delete(lockKey);
      }
    } catch (error) {
      console.error('[Sunana Error]', error.message);
    }
  },
};
          
