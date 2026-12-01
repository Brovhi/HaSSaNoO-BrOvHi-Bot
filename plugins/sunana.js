import db from '../lib/db.js';
import config from '../config.js';
import { extractText } from '../lib/utils.js';

const conversations = new Map();
const processing = new Set();

const SETTINGS_KEY = 'global:sunana';
const MAX_HISTORY = 12;
const MODEL = process.env.OPENAI_MODEL || 'gpt-5.5';

const isEnabled = () => db.getGroup(SETTINGS_KEY).enabled ?? true;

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
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Missing OPENAI_API_KEY');

  const response = await fetch(
    'https://api.openai.com/v1/responses',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        instructions: SYSTEM_PROMPT,
        input: history,
        max_output_tokens: 350,
        store: false,
      }),
      signal: AbortSignal.timeout(30000),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || 'API error');
  }

  return (data.output || [])
    .filter(x => x.type === 'message')
    .flatMap(x => x.content || [])
    .filter(x => x.type === 'output_text')
    .map(x => x.text)
    .join('\n').trim();
}

export default {
  name: 'sunana',
  aliases: ['sunana-ai'],
  owner: true,

  async run(ctx) {
    const action = ctx.text.toLowerCase().trim();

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
      if (!answer) return;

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
      
