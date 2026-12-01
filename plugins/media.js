// Shared helpers for media plugins (stickers & downloaders)
import { downloadMediaMessage, jidNormalizedUser } from '@whiskeysockets/baileys';
import pino from 'pino';
import { getContent, extractText } from '../lib/utils.js';

const logger = pino({ level: 'silent' });
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
const MAX_ACTIVE = 2;   // heavy jobs at once (protects Heroku's 512 MB RAM)
let active = 0;

/** Credit line added to download captions. */
export const credit = (ctx) => `\n\n_📥 Downloaded by ${ctx.config.ownerName} • ${ctx.config.botName}_`;

export const react = (ctx, emoji) =>
  ctx.sock.sendMessage(ctx.jid, { react: { text: emoji, key: ctx.msg.key } }).catch(() => {});

/** Runs a heavy job with a concurrency limit and friendly errors. */
export async function job(ctx, fn) {
  if (active >= MAX_ACTIVE) {
    ctx.failed = true;
    return ctx.reply('⏳ I am busy with other downloads. Try again in a minute.');
  }
  active++;
  // When the handler already reacts (ctx.autoReact) we only report failures through ctx.failed.
  if (!ctx.autoReact) await react(ctx, '⏳');
  try {
    await fn();
    if (!ctx.autoReact) await react(ctx, '✅');
  } catch (e) {
    ctx.failed = true;
    console.error(`[${ctx.command}] failed:`, e?.message);
    if (!ctx.autoReact) await react(ctx, '❌');
    await ctx.reply(`❌ ${String(e?.message || 'Something went wrong.').slice(0, 200)}`).catch(() => {});
  } finally {
    active--;
  }
}

/** Finds the first URL matching `re` in the command text or the replied message. */
export function findUrl(ctx, re) {
  const quotedText = ctx.quoted?.message ? extractText(getContent(ctx.quoted.message)) : '';
  return `${ctx.text} ${quotedText}`.match(re)?.[0] || null;
}

/** Downloads a remote file into memory with a hard size cap. */
export async function fetchBuffer(url, maxBytes = 45 * 1024 * 1024) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000), headers: { 'user-agent': UA } });
  if (!res.ok) throw new Error(`Download failed (${res.status}).`);
  if (Number(res.headers.get('content-length') || 0) > maxBytes) throw new Error('File is too large to send.');
  const chunks = [];
  let size = 0;
  for await (const c of res.body) {
    size += c.length;
    if (size > maxBytes) throw new Error('File is too large to send.');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

/** True when the command included the word "me" (e.g. ".ig <link> me"). */
export const wantsMe = (ctx) => ctx.args.some((a) => a.toLowerCase() === 'me');

/** Where to send results: your own "Message yourself" chat for "me", otherwise this chat. */
export const destFor = (ctx) => (wantsMe(ctx) ? jidNormalizedUser(ctx.sock.user.id) : ctx.jid);

/** Sends a list of {url, type:'image'|'video'} items (max 5) to this chat, or privately with "me". */
export async function sendItems(ctx, items, caption) {
  if (!items.length) throw new Error('No media found at that link.');
  const dest = destFor(ctx);
  const opts = dest === ctx.jid ? { quoted: ctx.msg } : {}; // can't quote across chats
  for (const [i, it] of items.slice(0, 5).entries()) {
    const buf = await fetchBuffer(it.url);
    const cap = i === 0 ? `${caption || ''}${credit(ctx)}` : undefined;
    await ctx.sock.sendMessage(
      dest,
      it.type === 'image' ? { image: buf, caption: cap } : { video: buf, mimetype: 'video/mp4', caption: cap },
      opts,
    );
  }
}

// ── Media from the current message or the replied message (for stickers) ──
const TYPES = ['imageMessage', 'videoMessage', 'stickerMessage'];

export function getMediaTarget(ctx) {
  const own = getContent(ctx.msg.message);
  for (const t of TYPES) if (own[t]) return { type: t, msg: ctx.msg, seconds: own[t].seconds };

  const q = ctx.quoted?.message ? getContent(ctx.quoted.message) : null;
  if (q) {
    for (const t of TYPES) {
      if (q[t]) {
        return {
          type: t,
          seconds: q[t].seconds,
          msg: {
            key: { remoteJid: ctx.jid, id: ctx.quoted.id, participant: ctx.quoted.participant, fromMe: false },
            message: ctx.quoted.message,
          },
        };
      }
    }
  }
  return null;
}

export const downloadMedia = (ctx, target) =>
  downloadMediaMessage(target.msg, 'buffer', {}, { logger, reuploadRequest: ctx.sock.updateMediaMessage });
