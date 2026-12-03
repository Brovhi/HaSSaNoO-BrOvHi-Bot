import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import db from '../lib/db.js';
import config from '../config.js';
import { extractText, getContextInfo, userOf } from '../lib/utils.js';

const conversations = new Map(); // "chat:sender" -> history (bounded)
const processing = new Set();
const sunanaMessageIds = new Set();
const lastAsk = new Map();

const MAX_HISTORY = 12;
const MAX_CONVERSATIONS = 300;
const COOLDOWN_MS = 2500;
const TAG = '🌸 *Sunana:*';
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

const TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.1-flash-tts-preview';
const VOICE = process.env.GEMINI_VOICE || 'Aoede'; // try: Kore, Leda, Zephyr (female) or Puck, Charon (male)
const FFMPEG = process.env.FFMPEG_PATH || ffmpegPath || 'ffmpeg';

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

// Added only when she answers with a voice note (her words are spoken aloud).
const VOICE_RULES = `
Your answer will be turned into a VOICE NOTE and spoken aloud:
- Use plain spoken sentences only: no emojis, no markdown, no asterisks, no lists, no links.
- Keep it short: 1 to 3 sentences, under 45 words.
- Reply in the user's language. If the user writes Roman Urdu, reply in Urdu script (اردو) so it is pronounced correctly.
`;

// ── on/off state ─────────────────────────────────────────────
// Saved per chat with ".sunana on/off". Heroku forgets saved settings when it restarts, so you can
// also set the config var SUNANA_DM=on to keep her ON by default in every private chat.
function isEnabled(jid) {
  try {
    const saved = db.getGroup(`sunana:${jid}`).enabled;
    if (saved !== undefined) return saved === true;
    return !jid.endsWith('@g.us') && String(process.env.SUNANA_DM).toLowerCase() === 'on';
  } catch {
    return false;
  }
}

// Voice-note replies: 'on' = voice only, 'both' = voice + text, 'off' = text only.
// Default is ON; set the config var SUNANA_VOICE=off|both to change the default.
function voiceMode(jid) {
  try {
    const saved = db.getGroup(`sunana:${jid}`).voice;
    if (['on', 'off', 'both'].includes(saved)) return saved;
  } catch { /* ignore */ }
  const env = String(process.env.SUNANA_VOICE || '').toLowerCase();
  return ['on', 'off', 'both'].includes(env) ? env : 'on';
}

// ── who is the owner / what mode is the bot in ───────────────
function ownerUsers() {
  const g = db.getGroup('global:bot');
  const fromEnv = (process.env.SUDO || '').split(/[,\s]+/);
  return new Set(
    [...[config.ownerNumber].flat(), ...(g.sudo || []), ...fromEnv]
      .map((n) => String(n).replace(/\D/g, ''))
      .filter(Boolean),
  );
}
const senderUsers = (msg) =>
  [msg.key.participant, msg.key.participantAlt, msg.key.remoteJid, msg.key.remoteJidAlt, msg.participant]
    .filter(Boolean)
    .map(userOf);
const isOwnerish = (msg) => senderUsers(msg).some((u) => ownerUsers().has(u));
const botMode = () =>
  db.getGroup('global:bot').mode ?? (String(process.env.MODE).toLowerCase() === 'private' ? 'private' : 'public');

// ── Gemini ───────────────────────────────────────────────────
async function askSunana(history, voice = false) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Missing GEMINI_API_KEY in Heroku Config Vars.');

  const contents = history.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

  for (let attempt = 0; attempt < 3; attempt++) {
    let response, data;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT + (voice ? VOICE_RULES : '') }] },
          contents,
          generationConfig: { maxOutputTokens: 800, temperature: 0.8 },
        }),
        signal: AbortSignal.timeout(30000),
      });
      data = await response.json();
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((r) => setTimeout(r, 1500));
      continue;
    }

    if (response.ok) {
      const answer = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
      if (!answer) throw new Error(`Gemini returned an empty response (${data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || 'no reason'}).`);
      return answer;
    }

    const error = data.error?.message || `Gemini API Error: ${response.status}`;
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 2) throw new Error(error);
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  throw new Error('Gemini request failed.');
}

// ── Text-to-speech → WhatsApp voice note (Ogg/Opus) ───────────
function pcmToOpus(pcm, rate) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, [
      '-hide_banner', '-loglevel', 'error',
      '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0',
      '-c:a', 'libopus', '-b:a', '32k', '-application', 'voip', '-f', 'ogg', 'pipe:1',
    ], { stdio: ['pipe', 'pipe', 'pipe'] });
    const out = [];
    let err = '';
    p.stdout.on('data', (d) => out.push(d));
    p.stderr.on('data', (d) => { err = (err + d).slice(-400); });
    const timer = setTimeout(() => p.kill('SIGKILL'), 30000);
    p.on('error', (e) => { clearTimeout(timer); reject(new Error(`ffmpeg not available (${e.code || e.message})`)); });
    p.on('close', (code) => {
      clearTimeout(timer);
      code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg failed: ${err.replace(/\s+/g, ' ').slice(-120)}`));
    });
    p.stdin.on('error', () => {});
    p.stdin.end(pcm);
  });
}

async function speak(text) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Missing GEMINI_API_KEY');
  // Emojis and markdown would be read out loud, so remove them.
  const clean = text.replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '').replace(/[*_~`#>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 600);
  if (!clean) throw new Error('nothing to say');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent`;
  let res, data;
  for (let attempt = 0; attempt < 2; attempt++) {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Say warmly and sweetly: ${clean}` }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
        },
      }),
      signal: AbortSignal.timeout(45000),
    });
    data = await res.json();
    if (res.ok || ![429, 500, 502, 503, 504].includes(res.status)) break;
    await new Promise((r) => setTimeout(r, 1500));
  }
  if (!res.ok) throw new Error(data.error?.message || `TTS error ${res.status}`);

  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part) throw new Error('TTS returned no audio');
  const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType || '')?.[1]) || 24000; // raw 16-bit mono PCM
  const pcm = Buffer.from(part.inlineData.data, 'base64');
  return { buf: await pcmToOpus(pcm, rate), seconds: Math.max(1, Math.round(pcm.length / (rate * 2))) };
}

export default {
  name: 'sunana',
  aliases: ['sunana-ai'],
  category: 'AI',
  description: 'Control Sunana AI and chat with her',

  async run(ctx) {
    if (!ctx.isOwner) return ctx.reply('⛔ Only the bot owner can control Sunana.');

    const jid = ctx.jid;
    const [action, option] = (ctx.text || '').toLowerCase().trim().split(/\s+/);
    const how = ctx.isGroup
      ? '💗 In this group: reply to Sunana, @mention me, or say "Sunana" in your message.'
      : '💗 Just send a message and Sunana will reply.';
    const vLabel = { on: '🎙️ voice notes', both: '🎙️ voice + text', off: '💬 text only' };

    if (action === 'voice') {
      if (!['on', 'off', 'both'].includes(option)) {
        return ctx.reply(`🎙️ Voice replies: *${vLabel[voiceMode(jid)]}*\n\n.sunana voice on — voice notes\n.sunana voice both — voice + text\n.sunana voice off — text only`);
      }
      db.setGroup(`sunana:${jid}`, { voice: option });
      return ctx.reply(`✅ Sunana will reply with ${vLabel[option]} in this chat.`);
    }
    if (action === 'on') {
      db.setGroup(`sunana:${jid}`, { enabled: true });
      return ctx.reply(`🌸 Sunana is ON in this chat! (${vLabel[voiceMode(jid)]})\n${how}`);
    }
    if (action === 'off') {
      db.setGroup(`sunana:${jid}`, { enabled: false });
      return ctx.reply('🌙 Sunana is now OFF in this chat.');
    }
    return ctx.reply(`🌸 *SUNANA STATUS*\n\n${isEnabled(jid) ? '🟢 ON' : '🔴 OFF'} • ${vLabel[voiceMode(jid)]}\n\nUse .sunana on / off\nVoice: .sunana voice on / both / off`);
  },

  // Runs for every incoming message (needs the latest handler.js)
  async onMessage(sock, msg, content) {
    let sentError = false;
    try {
      const jid = msg?.key?.remoteJid;
      if (!jid || jid === 'status@broadcast' || jid.endsWith('@broadcast') || jid.endsWith('@newsletter')) return;
      if (!isEnabled(jid)) return;

      const body = extractText(content).trim();
      if (!body || body.startsWith(config.prefix || '.')) return;

      const botUsers = [sock.user?.id, sock.user?.lid].filter(Boolean).map(userOf);

      // Never answer our own messages (that would loop) — except the owner typing in "Message yourself".
      if (msg.key.fromMe) {
        const selfChat = botUsers.includes(userOf(jid));
        if (!selfChat || body.startsWith(TAG) || sunanaMessageIds.has(msg.key.id)) return;
      }
      // Private mode: only the owner / sudo users may talk to her.
      if (botMode() === 'private' && !msg.key.fromMe && !isOwnerish(msg)) return;

      // ── Should she answer this message? ──
      const isGroup = jid.endsWith('@g.us');
      if (isGroup) {
        const info = getContextInfo(content);
        const mentioned = (info?.mentionedJid || []).some((id) => botUsers.includes(userOf(id)));
        const quotedText = info?.quotedMessage ? extractText(info.quotedMessage) : '';
        const quotedFromBot = !!info?.participant && botUsers.includes(userOf(info.participant));
        const repliedToSunana = sunanaMessageIds.has(info?.stanzaId) || (quotedFromBot && (quotedText.startsWith('🌸') || !!info?.quotedMessage?.audioMessage));
        const calledByName = /\bsunana\b/i.test(body);
        if (!mentioned && !repliedToSunana && !calledByName) return;
      }
      // In private chats she answers every message.

      const messageId = msg.key.id;
      if (!messageId) return;
      const lockKey = `${jid}:${messageId}`;
      if (processing.has(lockKey)) return;

      const sender = msg.key.participant || jid;
      const now = Date.now();
      if (now - (lastAsk.get(sender) || 0) < COOLDOWN_MS) return;
      lastAsk.set(sender, now);
      if (lastAsk.size > 1000) lastAsk.clear();

      processing.add(lockKey);
      try {
        const key = `${jid}:${sender}`;
        let history = conversations.get(key) || [];
        history.push({ role: 'user', content: body.slice(0, 3000) });
        history = history.slice(-MAX_HISTORY);

        const vmode = voiceMode(jid);
        await sock.sendPresenceUpdate(vmode === 'off' ? 'composing' : 'recording', jid).catch(() => {});
        const answer = await askSunana(history, vmode !== 'off');
        history.push({ role: 'assistant', content: answer });

        conversations.delete(key);
        conversations.set(key, history.slice(-MAX_HISTORY));
        if (conversations.size > MAX_CONVERSATIONS) conversations.delete(conversations.keys().next().value);

        const remember = (sent) => {
          if (!sent?.key?.id) return;
          sunanaMessageIds.add(sent.key.id);
          if (sunanaMessageIds.size > 1000) sunanaMessageIds.delete(sunanaMessageIds.values().next().value);
        };

        // Voice note first; if the voice can't be made, fall back to text so she never goes silent.
        let sentVoice = false;
        if (vmode !== 'off') {
          try {
            const { buf, seconds } = await speak(answer);
            remember(await sock.sendMessage(jid, { audio: buf, mimetype: 'audio/ogg; codecs=opus', ptt: true, seconds }, { quoted: msg }));
            sentVoice = true;
          } catch (e) {
            console.error('[Sunana Voice]', e.message);
          }
        }
        if (!sentVoice || vmode === 'both') {
          remember(await sock.sendMessage(jid, { text: `${TAG}\n\n${answer}` }, { quoted: msg }));
        }
      } catch (error) {
        console.error('[Sunana Error]', error.message);
        sentError = true;
        // Don't stay silent: the owner sees the reason, everyone else a friendly line.
        const detail = isOwnerish(msg) ? `\n\n_${String(error.message).slice(0, 160)}_` : '';
        await sock
          .sendMessage(jid, { text: `${TAG}\n\nSorry, I couldn't think of an answer right now 💗${detail}` }, { quoted: msg })
          .catch(() => {});
      } finally {
        processing.delete(lockKey);
        sock.sendPresenceUpdate('paused', jid).catch(() => {});
      }
    } catch (error) {
      if (!sentError) console.error('[Sunana Error]', error.message);
    }
  },
};
    
