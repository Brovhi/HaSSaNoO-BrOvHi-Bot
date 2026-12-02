import db from '../lib/db.js';
import config from '../config.js';
import {
  extractText,
  getContextInfo,
  userOf,
} from '../lib/utils.js';
import {
  downloadMediaMessage,
} from '@whiskeysockets/baileys';
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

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

const TTS_MODEL =
  process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts';

const TTS_VOICE =
  process.env.GEMINI_TTS_VOICE || 'Kore';

// ── GEMINI DIAGNOSTICS ─────────────────────────────────

function logGeminiFailure(stage, model, details = {}) {
  console.error('[SUNANA API CHECK]', {
    stage,
    model,
    ...details,
  });
}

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
      logGeminiFailure('TEXT_AI', MODEL, {
        error: error.message,
        attempt: attempt + 1,
      });

      if (attempt === 2) throw error;

      await new Promise(r => setTimeout(r, 1500));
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

    logGeminiFailure('TEXT_AI', MODEL, {
      status: response.status,
      error: data.error,
      attempt: attempt + 1,
    });

    // Do not retry quota/rate-limit errors.
    if (
      ![500, 502, 503, 504].includes(response.status) ||
      attempt === 2
    ) {
      throw new Error(
        data.error?.message || `Gemini API Error: ${response.status}`
      );
    }

    await new Promise(r =>
      setTimeout(r, 1500 * (attempt + 1))
    );
  }

  throw new Error('Gemini request failed.');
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

    data = await response.json();

  } catch (error) {
    logGeminiFailure('VOICE_UNDERSTANDING', MODEL, {
      error: error.message,
    });

    throw error;
  }

  if (!response.ok) {
    logGeminiFailure('VOICE_UNDERSTANDING', MODEL, {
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

// ── PCM TO WAV ─────────────────────────────────────────

function pcmToWav(pcm) {
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(24000, 24);
  header.writeUInt32LE(48000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

// ── WAV TO WHATSAPP OPUS ───────────────────────────────

async function convertToVoiceNote(wav) {
  if (!ffmpegPath) {
    throw new Error('FFmpeg binary not found.');
  }

  return new Promise((resolve, reject) => {
    const ffmpeg = spawn(ffmpegPath, [
      '-hide_banner',
      '-loglevel', 'error',
      '-i', 'pipe:0',
      '-c:a', 'libopus',
      '-b:a', '32k',
      '-ac', '1',
      '-ar', '48000',
      '-f', 'ogg',
      'pipe:1',
    ]);

    const output = [];
    const errors = [];

    ffmpeg.stdout.on('data', chunk => output.push(chunk));
    ffmpeg.stderr.on('data', chunk => errors.push(chunk));

    ffmpeg.on('error', reject);

    ffmpeg.on('close', code => {
      if (code !== 0) {
        return reject(
          new Error(
            Buffer.concat(errors).toString() ||
            `FFmpeg exited with code ${code}`
          )
        );
      }

      resolve(Buffer.concat(output));
    });

    ffmpeg.stdin.on('error', error => {
      if (error.code !== 'EPIPE') reject(error);
    });

    ffmpeg.stdin.end(wav);
  });
}

// ── GEMINI TEXT TO SPEECH ──────────────────────────────

async function textToVoiceNote(text) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY.');
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent`;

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
        contents: [
          {
            parts: [
              {
                text: text,
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: TTS_VOICE,
              },
            },
          },
        },
      }),
      signal: AbortSignal.timeout(60000),
    });

    data = await response.json();

  } catch (error) {
    logGeminiFailure('VOICE_GENERATION', TTS_MODEL, {
      error: error.message,
    });

    throw error;
  }

  if (!response.ok) {
    logGeminiFailure('VOICE_GENERATION', TTS_MODEL, {
      status: response.status,
      error: data.error,
    });

    throw new Error(
      data.error?.message ||
      `Gemini TTS error: ${response.status}`
    );
  }

  const audioPart =
    data.candidates?.[0]?.content?.parts?.find(
      part => part.inlineData?.data
    );

  if (!audioPart) {
    throw new Error('Gemini TTS returned no audio.');
  }

  const mimeType =
    (audioPart.inlineData.mimeType || '').toLowerCase();

  const audioBuffer = Buffer.from(
    audioPart.inlineData.data,
    'base64'
  );

  if (!audioBuffer.length) {
    throw new Error('Gemini returned empty audio.');
  }

  let wav;

  if (mimeType.includes('wav')) {
    wav = audioBuffer;
  } else if (
    mimeType.includes('pcm') ||
    mimeType.includes('l16')
  ) {
    wav = pcmToWav(audioBuffer);
  } else {
    throw new Error(
      `Unsupported Gemini audio format: ${mimeType}`
    );
  }

  return await convertToVoiceNote(wav);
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
  description: 'Control Sunana AI and chat with her using voice notes',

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
      : '💗 Just send a message and Sunana will reply with a voice note.';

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
    let sentError = false;

    try {
      const jid = msg?.key?.remoteJid;

      if (
        !jid ||
        jid === 'status@broadcast' ||
        jid.endsWith('@broadcast') ||
        jid.endsWith('@newsletter')
      ) return;

      if (!isEnabled(jid)) return;

      // Understand incoming voice notes OR normal text.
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

        // Generate Gemini text.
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

        // Convert Gemini answer into a voice note.
        const voiceNote = await textToVoiceNote(answer);

        // Send WhatsApp voice note.
        const sent = await sock.sendMessage(
          jid,
          {
            audio: voiceNote,
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true,
          },
          { quoted: msg }
        );

        rememberSunanaMessage(sent?.key?.id);

      } catch (error) {
        console.error('[Sunana Error]', error.message);
        sentError = true;

        const detail = isOwnerish(msg)
          ? `\n\n_${String(error.message).slice(0, 160)}_`
          : '';

        await sock
          .sendMessage(
            jid,
            {
              text:
                `${TAG}\n\nSorry, I couldn't send my voice note right now 💗${detail}`,
            },
            { quoted: msg }
          )
          .catch(() => {});
      } finally {
        processing.delete(lockKey);

        sock
          .sendPresenceUpdate('paused', jid)
          .catch(() => {});
      }

    } catch (error) {
      if (!sentError) {
        console.error('[Sunana Error]', error.message);
      }
    }
  },
};
      
