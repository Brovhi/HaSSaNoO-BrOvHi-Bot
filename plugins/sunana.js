import db from '../lib/db.js';
import config from '../config.js';
import {
  extractText,
  getContextInfo,
  userOf,
} from '../lib/utils.js';
import { downloadMediaMessage } from '@whiskeysockets/baileys';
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

// Gemini TTS
const GEMINI_TTS_MODEL =
  process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts';

const GEMINI_TTS_VOICE =
  process.env.GEMINI_TTS_VOICE || 'Kore';

// ElevenLabs backup
const ELEVENLABS_VOICE_ID =
  process.env.ELEVENLABS_VOICE_ID ||
  'cgSgspJ2msm6clMCkdW9';

const ELEVENLABS_MODEL =
  process.env.ELEVENLABS_MODEL || 'eleven_v3';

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

// ── AUDIO CONVERSION ───────────────────────────────────

function pcmToWav(pcm, sampleRate = 24000) {
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

async function convertToVoiceNote(inputAudio) {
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

      const result = Buffer.concat(output);

      if (!result.length) {
        return reject(new Error('FFmpeg produced empty audio.'));
      }

      resolve(result);
    });

    ffmpeg.stdin.on('error', error => {
      if (error.code !== 'EPIPE') reject(error);
    });

    ffmpeg.stdin.end(inputAudio);
  });
}

// ── GEMINI TTS WITH AUTOMATIC RETRIES ──────────────────

async function geminiTextToVoiceNote(text) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY.');
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_TTS_MODEL}:generateContent`;

  // Initial attempt plus three retries.
  const retryDelays = [2000, 5000, 10000];

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [{
              text: text.trim(),
              speechMetadata: {
                style: 'A warm, friendly, natural feminine voice. Speak clearly and conversationally.',
              },
            }],
          }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: GEMINI_TTS_VOICE,
                },
              },
            },
          },
        }),
        signal: AbortSignal.timeout(90000),
      });

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error('Gemini TTS returned invalid JSON.');
      }

      if (!response.ok) {
        const message =
          data.error?.message ||
          `Gemini TTS HTTP ${response.status}`;

        const error = new Error(message);
        error.retryable = [
          408, 429, 500, 502, 503, 504,
        ].includes(response.status);

        throw error;
      }

      const parts =
        data.candidates?.[0]?.content?.parts || [];

      const audioPart = parts.find(
        part => part.inlineData?.data
      );

      if (!audioPart) {
        const finishReason =
          data.candidates?.[0]?.finishReason || 'no audio returned';

        const error = new Error(
          `Gemini TTS returned no audio: ${finishReason}`
        );

        error.retryable = true;
        throw error;
      }

      const audioBuffer = Buffer.from(
        audioPart.inlineData.data,
        'base64'
      );

      if (!audioBuffer.length) {
        const error = new Error('Gemini TTS returned empty audio.');
        error.retryable = true;
        throw error;
      }

      const mimeType =
        audioPart.inlineData.mimeType || 'audio/wav';

      // Gemini normally returns WAV for a non-streaming request.
      const wavBuffer = mimeType.includes('pcm')
        ? pcmToWav(audioBuffer)
        : audioBuffer;

      console.log('[SUNANA TTS] Gemini TTS succeeded.');

      return await convertToVoiceNote(wavBuffer);

    } catch (error) {
      logFailure('GEMINI_TTS', {
        model: GEMINI_TTS_MODEL,
        attempt: attempt + 1,
        error: error.message,
      });

      const canRetry =
        error.retryable === true ||
        error.name === 'TimeoutError' ||
        error.name === 'AbortError';

      if (!canRetry || attempt === retryDelays.length) {
        throw error;
      }

      await sleep(retryDelays[attempt]);
    }
  }

  throw new Error('Gemini TTS failed after retries.');
}

// ── ELEVENLABS BACKUP TTS ──────────────────────────────

async function elevenLabsTextToVoiceNote(text) {
  const apiKey = process.env.ELEVENLABS_API_KEY;

  if (!apiKey) {
    throw new Error('Missing ELEVENLABS_API_KEY.');
  }

  if (!ELEVENLABS_VOICE_ID) {
    throw new Error('Missing ElevenLabs voice ID.');
  }

  if (!text?.trim()) {
    throw new Error('No text was provided for voice generation.');
  }

  const url =
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(ELEVENLABS_VOICE_ID)}?output_format=mp3_44100_128`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xi-api-key': apiKey,
    },
    body: JSON.stringify({
      text: text.trim(),
      model_id: ELEVENLABS_MODEL,
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!response.ok) {
    let details = '';

    try {
      const data = await response.json();

      details =
        data.detail?.message ||
        data.detail?.status ||
        data.error ||
        JSON.stringify(data);
    } catch {
      details = await response.text().catch(() => '');
    }

    throw new Error(
      `ElevenLabs API error ${response.status}: ${String(details).slice(0, 250)}`
    );
  }

  const mp3Buffer = Buffer.from(
    await response.arrayBuffer()
  );

  if (!mp3Buffer.length) {
    throw new Error('ElevenLabs returned empty audio.');
  }

  console.log('[SUNANA TTS] ElevenLabs backup succeeded.');

  return await convertToVoiceNote(mp3Buffer);
}

// ── GEMINI FIRST, ELEVENLABS SECOND ────────────────────

async function textToVoiceNote(text) {
  try {
    return await geminiTextToVoiceNote(text);
  } catch (geminiError) {
    console.error(
      '[SUNANA TTS] Gemini failed. Trying ElevenLabs backup:',
      geminiError.message
    );
  }

  return await elevenLabsTextToVoiceNote(text);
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

        // Generate AI reply.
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

        // Try Gemini TTS, then ElevenLabs backup.
        try {
          const voiceNote = await textToVoiceNote(answer);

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

        } catch (voiceError) {
          console.error(
            '[SUNA
