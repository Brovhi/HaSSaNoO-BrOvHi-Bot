import db from '../lib/db.js';
import config from '../config.js';
import {
  extractText,
  getContextInfo,
  userOf,
} from '../lib/utils.js';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

const conversations = new Map();
const processing = new Set();
const sunanaMessageIds = new Set();
const lastAsk = new Map();

const MAX_HISTORY = 12;
const MAX_CONVERSATIONS = 300;
const COOLDOWN_MS = 2500;
const TAG = '🌸 Sunana:';

const MODEL =
  process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

// ── DIAGNOSTICS ────────────────────────────────────────

function logFailure(stage, details = {}) {
  console.error('[SUNANA API CHECK]', {
    stage,
    ...details,
  });
}

// ── SYSTEM PROMPT ──────────────────────────────────────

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
Keep replies short and chatty, like a WhatsApp message.
Always respond using normal text messages.
`;

// ── ON/OFF STATE ───────────────────────────────────────

function isEnabled(jid) {
  try {
    const saved = db.getGroup(`sunana:${jid}`)?.enabled;

    if (saved !== undefined) return saved === true;

    return (
      !jid.endsWith('@g.us') &&
      String(process.env.SUNANA_DM).toLowerCase() === 'on'
    );
  } catch {
    return false;
  }
}

// ── OWNER CHECK ────────────────────────────────────────

function ownerUsers() {
  const g = db.getGroup('global:bot') || {};
  const fromEnv = (process.env.SUDO || '').split(/[,\s]+/);

  return new Set(
    [
      ...[config.ownerNumber].flat(),
      ...(g.sudo || []),
      ...fromEnv,
    ]
      .map(n => String(n).replace(/\D/g, ''))
      .filter(Boolean)
  );
}

const senderUsers = msg =>
  [
    msg.key.participant,
    msg.key.participantAlt,
    msg.key.remoteJid,
    msg.key.remoteJidAlt,
    msg.participant,
  ]
    .filter(Boolean)
    .map(userOf);

const isOwnerish = msg =>
  senderUsers(msg).some(u => ownerUsers().has(u));

const botMode = () => {
  const g = db.getGroup('global:bot') || {};

  return (
    g.mode ??
    (String(process.env.MODE).toLowerCase() === 'private'
      ? 'private'
      : 'public')
  );
};

// ── UNWRAP WHATSAPP MESSAGES ───────────────────────────

function unwrapMessage(message) {
  let current = message;

  for (let i = 0; i < 6 && current; i++) {
    const next =
      current.ephemeralMessage?.message ||
      current.viewOnceMessage?.message ||
      current.viewOnceMessageV2?.message ||
      current.viewOnceMessageV2Extension?.message ||
      current.documentWithCaptionMessage?.message ||
      current.editedMessage?.message;

    if (!next) break;

    current = next;
  }

  return current || {};
}

function isAudioMessage(msg, content) {
  const message = unwrapMessage(msg?.message || content);
  const contentMessage = unwrapMessage(content);

  return Boolean(
    message.audioMessage ||
    contentMessage.audioMessage
  );
}

// ── GEMINI TEXT AI ─────────────────────────────────────

async function askSunana(history) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in Heroku Config Vars.');
  }

  const contents = history.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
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
            maxOutputTokens: 800,
            temperature: 0.8,
          },
        }),
        signal: AbortSignal.timeout(30000),
      });

      data = await response.json();

    } catch (error) {
      logFailure('TEXT_AI', {
        error: error.message,
        attempt: attempt + 1,
      });

      if (attempt === 2) throw error;

      await sleep(1500 * (attempt + 1));
      continue;
    }

    if (response.ok) {
      const answer = (
        data.candidates?.[0]?.content?.parts || []
      )
        .map(p => p.text || '')
        .join('')
        .trim();

      if (!answer) {
        throw new Error(
          `Gemini returned an empty response: ${
            data.candidates?.[0]?.finishReason ||
            data.promptFeedback?.blockReason ||
            'no reason'
          }`
        );
      }

      return answer;
    }

    logFailure('TEXT_AI', {
      status: response.status,
      error: data.error,
      attempt: attempt + 1,
    });

    if (
      ![429, 500, 502, 503, 504].includes(response.status) ||
      attempt === 2
    ) {
      throw new Error(
        data.error?.message || `Gemini API Error: ${response.status}`
      );
    }

    await sleep(1500 * (attempt + 1));
  }

  throw new Error('Gemini text request failed.');
}

// ── UNDERSTAND INCOMING VOICE NOTES ────────────────────

async function understandVoiceNote(msg) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY.');
  }

  const message = unwrapMessage(msg?.message);
  const audioMessage = message.audioMessage;

  if (!audioMessage) return '';

  const audioBuffer = await downloadMediaMessage(
    msg,
    'buffer',
    {},
    {
      logger: console,
      reuploadRequest: async () => msg,
    }
  );

  if (!audioBuffer?.length) {
    throw new Error('Could not download the voice note.');
  }

  const mimeType = (
    audioMessage.mimetype || 'audio/ogg'
  ).split(';')[0];

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{
        parts: [
          {
            text: 'Understand this voice note. Transcribe the spoken words accurately in their original language. Return only the spoken words, without explanations.',
          },
          {
            inlineData: {
              mimeType,
              data: audioBuffer.toString('base64'),
            },
          },
        ],
      }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 1000,
      },
    }),
    signal: AbortSignal.timeout(60000),
  });

  const data = await response.json();

  if (!response.ok) {
    logFailure('VOICE_UNDERSTANDING', {
      status: response.status,
      error: data.error,
    });

    throw new Error(
      data.error?.message || `Gemini audio error: ${response.status}`
    );
  }

  return (
    data.candidates?.[0]?.content?.parts || []
  )
    .map(part => part.text || '')
    .join('')
    .trim();
}

// ── REMEMBER SUNANA MESSAGE IDS ────────────────────────

function rememberSunanaMessage(id) {
  if (!id) return;

  sunanaMessageIds.add(id);

  if (sunanaMessageIds.size > 1000) {
    const oldest = sunanaMessageIds.values().next().value;
    sunanaMessageIds.delete(oldest);
  }
}

// ── PLUGIN ─────────────────────────────────────────────

export default {
  name: 'sunana',
  aliases: ['sunana-ai'],
  category: 'AI',
  description: 'Control Sunana AI and chat with her using text',

  async run(ctx) {
    if (!ctx.isOwner) {
      return ctx.reply(
        '⛔ Only the bot owner can control Sunana.'
      );
    }

    const jid = ctx.jid;
    const action = (ctx.text || '').toLowerCase().trim();

    const how = ctx.isGroup
      ? '💗 Reply to Sunana, @mention her, or say Sunana in your message.'
      : '💗 Just send a message and Sunana will reply with text.';

    if (action === 'on') {
      db.setGroup(`sunana:${jid}`, { enabled: true });

      return ctx.reply(
        `🌸 Sunana is ON in this chat!\n${how}`
      );
    }

    if (action === 'off') {
      db.setGroup(`sunana:${jid}`, { enabled: false });

      return ctx.reply(
        '🌙 Sunana is now OFF in this chat.'
      );
    }

    return ctx.reply(
      `🌸 *SUNANA STATUS*\n\n${
        isEnabled(jid) ? '🟢 ON' : '🔴 OFF'
      }\n\nUse .sunana on or .sunana off`
    );
  },

  // ── HANDLE INCOMING MESSAGES ─────────────────────────

  async onMessage(sock, msg, content) {
    const jid = msg?.key?.remoteJid;

    try {
      if (
        !jid ||
        jid === 'status@broadcast' ||
        jid.endsWith('@broadcast') ||
        jid.endsWith('@newsletter')
      ) return;

      if (!isEnabled(jid)) return;

      const hasAudio = isAudioMessage(msg, content);

      let body = hasAudio
        ? await understandVoiceNote(msg)
        : extractText(content).trim();

      body = body.trim();

      if (!body || body.startsWith(config.prefix || '.')) {
        return;
      }

      const botUsers = [
        sock.user?.id,
        sock.user?.lid,
      ]
        .filter(Boolean)
        .map(userOf);

      // Avoid bot reply loops.
      if (msg.key.fromMe) {
        const selfChat = botUsers.includes(userOf(jid));

        if (
          !selfChat ||
          body.startsWith(TAG) ||
          sunanaMessageIds.has(msg.key.id)
        ) return;
      }

      // Private mode.
      if (
        botMode() === 'private' &&
        !msg.key.fromMe &&
        !isOwnerish(msg)
      ) return;

      // ── GROUP TRIGGERS ───────────────────────────────

      const isGroup = jid.endsWith('@g.us');

      if (isGroup) {
        const info = getContextInfo(content);

        const mentioned =
          (info?.mentionedJid || []).some(id =>
            botUsers.includes(userOf(id))
          );

        const quotedText = info?.quotedMessage
          ? extractText(info.quotedMessage)
          : '';

        const quotedFromBot =
          !!info?.participant &&
          botUsers.includes(userOf(info.participant));

        const repliedToSunana =
          sunanaMessageIds.has(info?.stanzaId) ||
          (quotedFromBot && quotedText.startsWith('🌸'));

        const calledByName = /\bsunana\b/i.test(body);

        if (
          !mentioned &&
          !repliedToSunana &&
          !calledByName
        ) return;
      }

      // ── PROCESSING LOCK ──────────────────────────────

      const messageId = msg.key.id;

      if (!messageId) return;

      const lockKey = `${jid}:${messageId}`;

      if (processing.has(lockKey)) return;

      const sender = msg.key.participant || jid;
      const now = Date.now();

      if (
        now - (lastAsk.get(sender) || 0) <
        COOLDOWN_MS
      ) return;

      lastAsk.set(sender, now);

      if (lastAsk.size > 1000) {
        lastAsk.clear();
      }

      processing.add(lockKey);

      try {
        const key = `${jid}:${sender}`;

        let history = conversations.get(key) || [];

        history.push({
          role: 'user',
          content: body.slice(0, 3000),
        });

        history = history.slice(-MAX_HISTORY);

        await sock
          .sendPresenceUpdate('recording', jid)
          .catch(() => {});

        // Generate Gemini text reply.
        const answer = await askSunana(history);

        history.push({
          role: 'assistant',
          content: answer,
        });

        conversations.delete(key);
        conversations.set(
          key,
          history.slice(-MAX_HISTORY)
        );

        if (conversations.size > MAX_CONVERSATIONS) {
          conversations.delete(
            conversations.keys().next().value
          );
        }

        // Send normal WhatsApp text only.
        const sent = await sock.sendMessage(
          jid,
          {
            text: `${TAG}\n\n${answer}`,
          },
          { quoted: msg }
        );

        rememberSunanaMessage(sent?.key?.id);

      } catch (error) {
        logFailure('MESSAGE_HANDLER', {
          error: error.message,
          jid,
        });

        const errorText = isOwnerish(msg)
          ? `⚠️ Sunana AI error: ${error.message}`
          : '🌸 Sorry, I could not reply right now. Please try again in a moment.';

        await sock.sendMessage(
          jid,
          { text: errorText },
          { quoted: msg }
        ).catch(() => {});

      } finally {
        processing.delete(lockKey);

        await sock
          .sendPresenceUpdate('paused', jid)
          .catch(() => {});
      }

    } catch (error) {
      logFailure('ON_MESSAGE', {
        error: error.message,
        jid,
      });
    }
  },
};
  
