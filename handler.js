// ─────────────────────────────────────────────
//  handler.js — message parser + plugin dispatcher
// ─────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import config from './config.js';
import db from './lib/db.js';
import { isBlocked } from './lib/blocklist.js';
import { getGroupMetadata } from './lib/groupCache.js';
import {
  userOf, getContent, extractText, getContextInfo,
  findParticipant, isAdminParticipant,
} from './lib/utils.js';

const pluginDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'plugins');
const commands = new Map(); // name/alias -> plugin
const pluginList = [];      // unique plugins (used by .menu and hooks)

const ownerNumbers = new Set(
  [config.ownerNumber].flat().map((n) => String(n).replace(/\D/g, '')),
);

// ── Bot mode (public/private) + sudo users ──
// Saved in data/settings.json (resets when Heroku restarts). For permanent values set the
// MODE and SUDO config vars (SUDO = comma-separated numbers, e.g. 923001112233,923004445566).
const BOT_KEY = 'global:bot';
const envSudo = (process.env.SUDO || '').split(/[,\s]+/).map((n) => n.replace(/\D/g, '')).filter(Boolean);
const access = {
  getMode: () => db.getGroup(BOT_KEY).mode ?? (String(process.env.MODE).toLowerCase() === 'private' ? 'private' : 'public'),
  setMode: (m) => db.setGroup(BOT_KEY, { mode: m }),
  getSudo: () => [...new Set([...envSudo, ...(db.getGroup(BOT_KEY).sudo || [])])],
  isEnvSudo: (u) => envSudo.includes(u),
  addSudo: (u) => db.setGroup(BOT_KEY, { sudo: [...new Set([...(db.getGroup(BOT_KEY).sudo || []), u])] }),
  delSudo: (u) => db.setGroup(BOT_KEY, { sudo: (db.getGroup(BOT_KEY).sudo || []).filter((x) => x !== u) }),
};

// ── Plugin loader ────────────────────────────
export async function loadPlugins() {
  commands.clear();
  pluginList.length = 0;
  for (const file of fs.readdirSync(pluginDir).filter((f) => f.endsWith('.js'))) {
    try {
      const mod = await import(pathToFileURL(path.join(pluginDir, file)).href);
      const p = mod.default;
      if (!p?.name) { console.warn(`[plugins] skipped ${file}: missing "name"`); continue; }
      pluginList.push(p);
      if (typeof p.run === 'function') {
        commands.set(p.name.toLowerCase(), p);
        for (const a of p.aliases || []) commands.set(a.toLowerCase(), p);
      }
    } catch (e) {
      console.error(`[plugins] failed to load ${file}:`, e?.message);
    }
  }
  console.log(`[plugins] loaded ${pluginList.length} plugin(s)`);
}

// ── Cooldown (anti-spam) with periodic cleanup ─
const cooldowns = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, t] of cooldowns) if (now - t > 60_000) cooldowns.delete(k);
}, 60_000).unref();

// ── Main message handler ─────────────────────
export async function handleMessage(sock, msg) {
  const key = msg.key;
  if (!msg.message || !key?.remoteJid) return;

  const jid = key.remoteJid;
  const selfIds = [sock.user?.id, sock.user?.lid].filter(Boolean);
  if (jid === 'status@broadcast' || jid.endsWith('@broadcast') || jid.endsWith('@newsletter')) return;

  const ts = Number(msg.messageTimestamp) || 0;
  if (ts && Date.now() / 1000 - ts > config.maxMessageAgeSec) return; // stale / replayed

  const isGroup = jid.endsWith('@g.us');
  const senderIds = (key.fromMe
    ? selfIds
    : isGroup
      ? [key.participant, key.participantAlt, msg.participant]
      : [jid, key.remoteJidAlt]
  ).filter(Boolean);
  if (!senderIds.length || isBlocked(senderIds)) return;

  const content = getContent(msg.message);

  // Passive hooks (e.g. view-once capture) see every incoming message; they never block the handler.
  for (const p of pluginList) {
    if (typeof p.onMessage !== 'function') continue;
    Promise.resolve()
      .then(() => p.onMessage(sock, msg, content))
      .catch((e) => console.error(`[plugin:${p.name}] onMessage() error:`, e?.message));
  }

  const body = extractText(content).trim();
  if (!body) return;

  // The bot runs on your own account: from yourself accept only typed commands,
  // and in private chats only from "Message yourself".
  if (key.fromMe) {
    if (!body.startsWith(config.prefix)) return;
    if (!isGroup && !selfIds.some((id) => userOf(id) === userOf(jid))) return;
  }

  const prefix = config.prefix;
  const isCmd = body.startsWith(prefix);
  if (!isGroup && !isCmd) return; // DMs: only commands matter

  // ── Parse command ──
  let command = '', text = '', args = [];
  if (isCmd) {
    const m = body.slice(prefix.length).trim().match(/^(\S+)\s*([\s\S]*)$/);
    if (m) { command = m[1].toLowerCase(); text = m[2].trim(); args = text.split(/\s+/).filter(Boolean); }
  }

  // ── Group info / permissions ──
  let groupMetadata = null, participants = [], senderParticipant = null;
  let isAdmin = false, isBotAdmin = false;
  const botIds = [sock.user?.id, sock.user?.lid].filter(Boolean);

  if (isGroup) {
    try {
      groupMetadata = await getGroupMetadata(sock, jid);
    } catch (e) {
      console.error('[handler] groupMetadata failed:', e?.message);
      return;
    }
    participants = groupMetadata.participants || [];
    senderParticipant = findParticipant(participants, senderIds);
    isAdmin = isAdminParticipant(senderParticipant);
    isBotAdmin = isAdminParticipant(findParticipant(participants, botIds));
  }

  const ownerCandidates = [...senderIds, senderParticipant?.phoneNumber, senderParticipant?.jid];
  const known = ownerCandidates.filter(Boolean).map(userOf);
  const isRealOwner = !!key.fromMe || known.some((u) => ownerNumbers.has(u));
  const sudoUsers = new Set(access.getSudo());
  const isSudo = known.some((u) => sudoUsers.has(u));
  const isOwner = isRealOwner || isSudo; // sudo users get owner-level access

  const quotedInfo = getContextInfo(content);
  const quoted = quotedInfo?.stanzaId
    ? { id: quotedInfo.stanzaId, participant: quotedInfo.participant, message: quotedInfo.quotedMessage }
    : null;

  const ctx = {
    sock, msg, jid, isGroup, body, prefix, command, args, text, quoted,
    sender: senderParticipant?.id || senderIds[0],
    senderParticipant, pushName: msg.pushName || '',
    isAdmin, isBotAdmin, isOwner, isRealOwner, isSudo, access,
    groupMetadata, participants,
    botUsers: new Set(botIds.map(userOf)),
    config, db,
    plugins: pluginList,
    reply: (t, extra = {}) => sock.sendMessage(jid, { text: t, ...extra }, { quoted: msg }),
  };

  // ── "before" hooks (e.g. antilink) run on every message ──
  for (const p of pluginList) {
    if (typeof p.before !== 'function') continue;
    try {
      if (await p.before(ctx)) return;
    } catch (e) {
      console.error(`[plugin:${p.name}] before() error:`, e?.message);
    }
  }

  // ── Command dispatch ──
  if (!isCmd || !command) return;
  const plugin = commands.get(command);
  if (!plugin) return;

  // Private mode: only the owner and sudo users can run commands.
  if (!isOwner && access.getMode() === 'private') return;

  if (!isOwner) {
    const last = cooldowns.get(ctx.sender) || 0;
    if (Date.now() - last < config.cooldownMs) return;
    cooldowns.set(ctx.sender, Date.now());
  }

  if (plugin.owner && !isOwner) return ctx.reply('⛔ This command is for the bot owner only.');
  if (plugin.group && !isGroup) return ctx.reply('👥 This command can only be used in groups.');
  if (plugin.admin && !isAdmin && !isOwner) return ctx.reply('🛡️ Only group admins can use this command.');
  if (plugin.botAdmin && !isBotAdmin) return ctx.reply('🤖 I need to be a group admin to do that.');

  // Reaction feedback: ⏳ as soon as the command is accepted, then ✅ (or ❌ on failure).
  // Change the emoji with config.reactEmoji, turn off everywhere with reactEmoji: '',
  // or turn off for one command with `react: false` in that plugin.
  const emoji = config.reactEmoji ?? '⏳';
  const reacts = !!emoji && plugin.react !== false;
  const react = (text) => sock.sendMessage(jid, { react: { text, key: msg.key } }).catch(() => {});
  if (reacts) {
    ctx.autoReact = true; // tells helpers (like media.js) not to react a second time
    await react(emoji);
  }

  try {
    await plugin.run(ctx);
    if (reacts) await react(ctx.failed ? '❌' : '✅');
  } catch (e) {
    console.error(`[plugin:${plugin.name}] error:`, e);
    if (reacts) await react('❌');
    await ctx.reply('⚠️ Something went wrong while running that command.').catch(() => {});
  }
}

// ── group-participants.update dispatcher (welcome / goodbye …) ──
export async function handleParticipantsUpdate(sock, update) {
  // v7 may deliver participants as objects ({ id, phoneNumber, … }) or plain strings.
  const participants = (update.participants || [])
    .map((p) => (typeof p === 'string' ? p : p?.id))
    .filter(Boolean);
  const payload = { id: update.id, action: update.action, participants };

  for (const p of pluginList) {
    if (typeof p.participantsUpdate !== 'function') continue;
    try {
      await p.participantsUpdate(sock, payload);
    } catch (e) {
      console.error(`[plugin:${p.name}] participantsUpdate() error:`, e?.message);
    }
  }
                                    }
      
