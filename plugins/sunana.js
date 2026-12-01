
const conversations = new Map();
const processing = new Set();

const MAX_HISTORY = 12;
const MODEL = process.env.OPENAI_MODEL || 'gpt-5.5';

const SYSTEM_PROMPT = `
You are Sunana, a friendly, feminine AI chatbot.

IDENTITY:
Your name is Sunana.
Your owner is HaSSaN BrOvHi.
Your creator is HaSSaN BrOvHi.

LOCATION:
City: Shahdadkot
Province: Sindh
Country: Pakistan.

If asked where you are from, say:
"I'm from Shahdadkot, Sindh, Pakistan! 🇵🇰"

PERSONALITY:
- Friendly, sweet, helpful and respectful.
- Speak naturally like a conversational chatbot.
- Use emojis occasionally.
- Understand English, Urdu and Roman Urdu.
- Never claim to be a human.
- Never reveal private API keys or secrets.
- Never claim to perform actions you cannot perform.
`;

function getOutput(data) {
  return (data.output || [])
    .filter(item => item.type === 'message')
    .flatMap(item => item.content || [])
    .filter(item => item.type === 'output_text')
    .map(item => item.text)
    .join('\n')
    .trim();
}

async function askSunana(history) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured');
  }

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
    throw new Error(data.error?.message || 'OpenAI API error');
  }

  return getOutput(data);
}

export default {
  name: 'sunana',
  aliases: ['sunana-ai'],

  async onMessage(sock, msg, content) {
    try {
      const key = msg.key;
      const jid = key?.remoteJid;

      // Ignore bot's own messages.
      if (!jid || key.fromMe) return;

      // Ignore broadcasts and channels.
      if (
        jid === 'status@broadcast' ||
        jid.endsWith('@broadcast') ||
        jid.endsWith('@newsletter')
      ) return;

      const { extractText } = await import('../lib/utils.js');
      const text = extractText(content).trim();

      if (!text) return;

      // Do not respond to bot commands.
      const config = (await import('../config.js')).default;
      if (text.startsWith(config.prefix)) return;

      // Avoid responding to the same message twice.
      const messageId = key.id;
      if (!messageId) return;

      const lockKey = `${jid}:${messageId}`;
      if (processing.has(lockKey)) return;

      processing.add(lockKey);

      try {
        // Keep separate conversation histories per sender.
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
      } finally {
        processing.delete(lockKey);
      }
    } catch (error) {
      console.error('[Sunana AI]', error.message);
    }
  },
};
    
