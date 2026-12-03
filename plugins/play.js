// plugins/play.js
// HaSSaN BrOvHi MD Bot - Music plugin
// Node.js 20+, ES modules, Axios, Baileys
//
// Sources (all official public APIs):
//   * Deezer public API  - catalogue/metadata for millions of tracks (no key needed).
//                          Provides the official 30-second preview clip of each track.
//   * Jamendo API        - Creative Commons music with real FULL-track downloads
//                          (needs JAMENDO_CLIENT_ID, free at developer.jamendo.com).
//
// Licensing rules enforced by this plugin:
//   * Full files are sent ONLY when the API says the download is permitted (Jamendo CC tracks).
//   * Commercial catalogue songs (e.g. Alan Walker) are sent as the official 30s preview only.
//   * Nothing is ripped from YouTube/Spotify. No unrelated song is ever sent as a fallback.

import axios from 'axios';

/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */

const CFG = {
  botName: process.env.BOT_NAME || 'HaSSaN BrOvHi MD Bot',
  logo: 'https://i.ibb.co/YFmK0nbk/ERFAN-MD.jpg',
  jamendoClientId: (process.env.JAMENDO_CLIENT_ID || '').trim(),
  allowPreview: String(process.env.PLAY_ALLOW_PREVIEW ?? 'true').toLowerCase() !== 'false',
  maxBytes: Math.max(1, Number(process.env.PLAY_MAX_MB) || 25) * 1024 * 1024,
  searchTimeoutMs: 12_000,
  downloadTimeoutMs: 45_000,
  cooldownMs: Number(process.env.PLAY_COOLDOWN_SEC || 8) * 1000,
  maxAlternatives: 5,
  userAgent: 'HaSSaN-BrOvHi-MD-Bot/1.0 (WhatsApp music plugin)',
};

const http = axios.create({
  headers: { 'User-Agent': CFG.userAgent, Accept: 'application/json' },
});

const cooldowns = new Map();

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

const QUERY_NOISE = new Set([
  'song', 'music', 'mp3', 'audio', 'video', 'official', 'lyrics', 'lyric',
  'download', 'full', 'hd', 'by', 'play',
]);
const TITLE_STOP = new Set(['the', 'a', 'an', 'of', 'and']);
const VERSION_WORDS = [
  'cover', 'karaoke', 'tribute', 'instrumental', 'remix', 'live', 'slowed',
  'reverb', 'sped', 'nightcore', '8d', 'acoustic', 'lofi', 'mashup',
];

function normalize(str = '') {
  return String(str)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(str) {
  const n = normalize(str);
  return n ? n.split(' ') : [];
}

function cleanTitle(title = '') {
  return String(title)
    .replace(/[([{].*?[)\]}]/g, ' ')
    .replace(/\s[-–—]\s(remaster(ed)?|single|radio edit|album version|\d{4}).*$/i, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

function tokenMatches(token, pool) {
  if (pool.includes(token)) return true;
  if (token.length < 5 || /\d/.test(token)) return false;
  return pool.some((p) => {
    if (p.length < 5 || /\d/.test(p)) return false;
    const dist = levenshtein(token, p);
    return 1 - dist / Math.max(token.length, p.length) >= 0.84;
  });
}

function formatDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function formatBytes(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function safeFileName(str) {
  return String(str).replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'track';
}

function parseQuery(raw) {
  let q = String(raw || '').replace(/\s+/g, ' ').trim();
  let artistHint = null;
  let titleHint = null;
  const dash = q.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (dash) {
    artistHint = dash[1].trim();
    titleHint = dash[2].trim();
    q = `${artistHint} ${titleHint}`;
  }
  let qTokens = tokens(q).filter((t) => !QUERY_NOISE.has(t));
  if (!qTokens.length) qTokens = tokens(q);
  return { raw: q, qTokens, artistHint, titleHint };
}

/* ------------------------------------------------------------------ */
/* Matching engine                                                     */
/* ------------------------------------------------------------------ */

function scoreCandidate(query, cand) {
  const qTokens = query.qTokens;
  const titleTokens = tokens(cleanTitle(cand.title));
  const artistTokens = tokens(cand.artist);
  const pool = [...titleTokens, ...artistTokens];

  const matched = qTokens.filter((t) => tokenMatches(t, pool)).length;
  const coverage = qTokens.length ? matched / qTokens.length : 0;

  const sigTitle = titleTokens.filter((t) => !TITLE_STOP.has(t));
  const titleHit = sigTitle.length > 0 && sigTitle.every((t) => tokenMatches(t, qTokens));
  const artistHit = artistTokens.length > 0 && artistTokens.every((t) => tokenMatches(t, qTokens));

  const versionText = normalize(`${cand.title} ${cand.album || ''}`);
  const penalized = VERSION_WORDS.some(
    (w) => new RegExp(`\\b${w}\\b`).test(versionText) && !qTokens.includes(w),
  );

  const score = coverage + (titleHit ? 0.15 : 0) + (artistHit ? 0.1 : 0) - (penalized ? 0.6 : 0);
  const confident = coverage >= 0.999 && (titleHit || artistHit) && !penalized;

  return { ...cand, coverage, titleHit, artistHit, penalized, score, confident };
}

function pickBest(query, candidates) {
  const scored = candidates.map((c) => scoreCandidate(query, c));
  scored.sort((a, b) => b.score - a.score || (b.rank || 0) - (a.rank || 0));

  const confident = scored
    .filter((c) => c.confident)
    .sort((a, b) => b.score - a.score || (b.rank || 0) - (a.rank || 0));

  if (!confident.length) return { best: null, ambiguous: false, scored };

  const top = confident[0];

  // If the user did not name the artist and several different artists share
  // this title, only continue when one is overwhelmingly more popular.
  if (!top.artistHit) {
    const others = confident.filter(
      (c) => !c.artistHit && normalize(c.artist) !== normalize(top.artist),
    );
    if (others.length) {
      const sorted = [top, ...others].sort((a, b) => (b.rank || 0) - (a.rank || 0));
      const ok = (sorted[0].rank || 0) >= 2 * (sorted[1].rank || 1);
      if (!ok) return { best: null, ambiguous: true, scored: confident };
      return { best: sorted[0], ambiguous: false, scored };
    }
  }
  return { best: top, ambiguous: false, scored };
}

function sameTrack(ref, cand) {
  const a = normalize(cleanTitle(ref.title));
  const b = normalize(cleanTitle(cand.title));
  const titleOk = a === b || (a.length > 3 && b.length > 3 && (a.includes(b) || b.includes(a)));
  if (!titleOk) return false;
  const at = tokens(ref.artist);
  const bt = tokens(cand.artist);
  if (!at.length || !bt.length) return false;
  const shared = at.filter((t) => tokenMatches(t, bt)).length;
  return shared / Math.max(at.length, bt.length) >= 0.8;
}

/* ------------------------------------------------------------------ */
/* Catalogue APIs                                                      */
/* ------------------------------------------------------------------ */

async function searchDeezer(query) {
  const calls = [`q=${encodeURIComponent(query.raw)}`];
  if (query.artistHint && query.titleHint) {
    const adv = `artist:"${query.artistHint}" track:"${query.titleHint}"`;
    calls.unshift(`q=${encodeURIComponent(adv)}`);
  }
  const seen = new Map();
  for (const qs of calls) {
    try {
      const { data } = await http.get(`https://api.deezer.com/search?${qs}&limit=30`, {
        timeout: CFG.searchTimeoutMs,
      });
      if (data?.error) continue;
      for (const t of data?.data || []) {
        if (!t?.id || seen.has(t.id)) continue;
        seen.set(t.id, {
          source: 'deezer',
          id: String(t.id),
          title: t.title || t.title_short || 'Unknown',
          artist: t.artist?.name || 'Unknown',
          album: t.album?.title || '',
          duration: Number(t.duration) || 0,
          rank: Number(t.rank) || 0,
          previewUrl: t.preview || '',
          explicit: Boolean(t.explicit_lyrics),
          link: t.link || '',
        });
      }
    } catch {
      /* try the next call; failures are handled by the caller if nothing is found */
    }
  }
  return [...seen.values()];
}

function licenseLabel(url = '') {
  const m = String(url).match(/licenses\/([a-z-]+)\/([\d.]+)/i);
  if (!m) return 'Creative Commons';
  return `CC ${m[1].toUpperCase()} ${m[2]}`;
}

async function searchJamendo(text) {
  if (!CFG.jamendoClientId || !text) return [];
  try {
    const { data } = await http.get('https://api.jamendo.com/v3.0/tracks/', {
      timeout: CFG.searchTimeoutMs,
      params: {
        client_id: CFG.jamendoClientId,
        format: 'json',
        limit: 20,
        search: text,
        audioformat: 'mp32',
        order: 'relevance',
        include: 'licenses',
      },
    });
    return (data?.results || []).map((t) => ({
      source: 'jamendo',
      id: String(t.id),
      title: t.name || 'Unknown',
      artist: t.artist_name || 'Unknown',
      album: t.album_name || '',
      duration: Number(t.duration) || 0,
      rank: Number(t.popularity_total) || 0,
      downloadUrl: t.audiodownload_allowed ? t.audiodownload || '' : '',
      licenseUrl: t.license_ccurl || '',
      link: t.shareurl || '',
    }));
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ */
/* Download                                                            */
/* ------------------------------------------------------------------ */

function looksLikeAudio(buf) {
  if (buf.length < 4) return false;
  const id3 = buf.toString('latin1', 0, 3) === 'ID3';
  const sync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
  const mp4 = buf.toString('latin1', 4, 8) === 'ftyp';
  const ogg = buf.toString('latin1', 0, 4) === 'OggS';
  return id3 || sync || mp4 || ogg;
}

async function downloadAudio(url) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: CFG.downloadTimeoutMs,
    maxContentLength: CFG.maxBytes,
    maxBodyLength: CFG.maxBytes,
    maxRedirects: 5,
    headers: { 'User-Agent': CFG.userAgent },
    validateStatus: (s) => s === 200,
  });
  const type = String(res.headers['content-type'] || '').toLowerCase();
  if (type && !/(audio|mpeg|mp3|octet-stream|ogg|mp4)/.test(type)) {
    throw new Error(`Unexpected content type: ${type}`);
  }
  const buffer = Buffer.from(res.data);
  if (buffer.length < 10_000) throw new Error('Downloaded file is too small to be valid audio');
  if (buffer.length > CFG.maxBytes) throw new Error('File exceeds size limit');
  if (!looksLikeAudio(buffer)) throw new Error('Downloaded data is not a recognised audio file');
  return buffer;
}

/* ------------------------------------------------------------------ */
/* Resolve: decide the track and where the permitted audio comes from  */
/* ------------------------------------------------------------------ */

async function resolveTrack(query) {
  const deezerTracks = await searchDeezer(query);
  const deezerPick = pickBest(query, deezerTracks);

  if (deezerPick.best) {
    const ref = deezerPick.best;

    // 1) Is the exact same track available as a permitted full download?
    const jam = await searchJamendo(`${ref.artist} ${cleanTitle(ref.title)}`);
    const jamMatch = jam.find((j) => j.downloadUrl && sameTrack(ref, j));
    if (jamMatch) {
      return {
        status: 'match',
        track: ref,
        audio: {
          kind: 'full',
          url: jamMatch.downloadUrl,
          source: 'Jamendo',
          licence: licenseLabel(jamMatch.licenseUrl),
          clipSeconds: jamMatch.duration,
        },
      };
    }

    // 2) Official preview clip from the catalogue (not a full download).
    if (CFG.allowPreview && ref.previewUrl) {
      return {
        status: 'match',
        track: ref,
        audio: {
          kind: 'preview',
          url: ref.previewUrl,
          source: 'Deezer API',
          licence: 'Official 30s preview - rights held by artist/label',
          clipSeconds: 30,
        },
      };
    }

    return { status: 'no-audio', track: ref };
  }

  // No confident catalogue match: look for a confident Creative Commons track.
  const jamAll = await searchJamendo(query.raw);
  const jamPick = pickBest(query, jamAll.filter((j) => j.downloadUrl));
  if (jamPick.best) {
    const t = jamPick.best;
    return {
      status: 'match',
      track: t,
      audio: {
        kind: 'full',
        url: t.downloadUrl,
        source: 'Jamendo',
        licence: licenseLabel(t.licenseUrl),
        clipSeconds: t.duration,
      },
    };
  }

  const alternatives = [...deezerPick.scored, ...jamPick.scored]
    .filter((c) => c.coverage >= 0.5 && !c.penalized)
    .sort((a, b) => b.score - a.score || (b.rank || 0) - (a.rank || 0));
  const seen = new Set();
  const unique = [];
  for (const c of alternatives) {
    const key = `${normalize(c.artist)}|${normalize(cleanTitle(c.title))}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(c);
    if (unique.length >= CFG.maxAlternatives) break;
  }
  return {
    status: 'no-confident-match',
    ambiguous: deezerPick.ambiguous,
    alternatives: deezerPick.ambiguous
      ? deezerPick.scored.slice(0, CFG.maxAlternatives)
      : unique,
  };
}

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

function buildCard({ requested, track, audio, statusLine }) {
  const durationLine = audio
    ? audio.kind === 'preview'
      ? `${formatDuration(track.duration)} (sending ${formatDuration(audio.clipSeconds)} preview)`
      : formatDuration(track.duration)
    : formatDuration(track.duration);

  return [
    `╭━━━〔 🎵 *${CFG.botName}* 〕━━━╮`,
    '',
    `🔎 *Requested:* ${requested}`,
    `🎼 *Title:* ${track.title}`,
    `🎤 *Artist:* ${track.artist}`,
    track.album ? `💿 *Album:* ${track.album}` : null,
    `⏱️ *Duration:* ${durationLine}`,
    `📥 *Status:* ${statusLine}`,
    audio ? `🌐 *Source:* ${audio.source}` : null,
    audio ? `📜 *Licence:* ${audio.licence}` : null,
    '',
    '╰━━━━━━━━━━━━━━━━━━━━╯',
  ]
    .filter((l) => l !== null)
    .join('\n');
}

function buildAlternativesText(requested, result) {
  const header = result.ambiguous
    ? `⚠️ Several different songs match *"${requested}"*. Please include the artist name.`
    : `⚠️ No confident match for *"${requested}"*. I will not send an unrelated song.`;
  const list = (result.alternatives || [])
    .map(
      (c, i) =>
        `${i + 1}. *${c.title}* - ${c.artist}${c.duration ? ` (${formatDuration(c.duration)})` : ''}`,
    )
    .join('\n');
  return [
    header,
    '',
    list ? `*Closest matches:*\n${list}` : 'No close matches were found in the catalogue.',
    '',
    '💡 Try: `.play artist - song title`',
    'Example: `.play Alan Walker - Faded`',
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* Context resolution (works with common Baileys plugin loaders)       */
/* ------------------------------------------------------------------ */

function bodyOf(m) {
  const msg = m?.message || {};
  return (
    msg.conversation ||
    msg.extendedTextMessage?.text ||
    msg.imageMessage?.caption ||
    msg.videoMessage?.caption ||
    ''
  );
}

function stripCommand(text) {
  return String(text || '')
    .trim()
    .replace(/^[^\w\s]?(play|song|music|mp3)\b\s*/i, '')
    .trim();
}

function resolveContext(params) {
  const [a, b, c, d] = params;
  let sock;
  let m;
  let args;
  let text;
  let jid;

  if (a && typeof a.sendMessage === 'function') {
    sock = a;
    m = b;
    const extra = c && !Array.isArray(c) && typeof c === 'object' ? c : d && typeof d === 'object' ? d : {};
    args = Array.isArray(c) ? c : extra.args;
    text = typeof c === 'string' ? c : extra.text || extra.query;
    jid = extra.jid || extra.from || extra.chat;
  } else if (a && typeof a === 'object') {
    sock = a.sock || a.conn || a.client || a.bot;
    m = a.m || a.msg || a.message;
    args = a.args;
    text = a.text || a.query;
    jid = a.jid || a.from || a.chat;
  }

  jid = jid || m?.key?.remoteJid;
  let query = '';
  if (Array.isArray(args) && args.length) query = args.join(' ');
  else if (typeof text === 'string' && text.trim()) query = stripCommand(text);
  else query = stripCommand(bodyOf(m));

  const sender = m?.key?.participant || m?.participant || m?.sender || jid;
  return { sock, m, jid, query: query.trim(), sender };
}

/* ------------------------------------------------------------------ */
/* Plugin                                                              */
/* ------------------------------------------------------------------ */

export default {
  name: 'play',
  category: 'Downloader',
  description: 'HaSSaN BrOvHi Music Player',
  aliases: ['song', 'mp3', 'yta'],
  usage: '.play <song or artist>',

  async run(ctx) {
    const { sock, m, jid, query, sender } = resolveContext([ctx]);
    if (!sock || !jid) {
      console.error('[play] Could not resolve sock/jid from the plugin loader arguments.');
      return;
    }

    const quoted = m?.key ? { quoted: m } : undefined;
    const say = (text) => sock.sendMessage(jid, { text }, quoted);

    if (!query) {
      await say(
        '🎵 *Usage*\n`.play <song name>`\n`.play <artist name>`\n`.play <artist> - <song>`\n\nExample: `.play Alan Walker - Faded`',
      );
      return;
    }
    if (query.length > 150) {
      await say('⚠️ Please keep the search under 150 characters.');
      return;
    }

    const now = Date.now();
    const last = cooldowns.get(sender) || 0;
    if (now - last < CFG.cooldownMs) {
      const wait = Math.ceil((CFG.cooldownMs - (now - last)) / 1000);
      await say(`⏳ Please wait ${wait}s before requesting another song.`);
      return;
    }
    cooldowns.set(sender, now);
    if (cooldowns.size > 500) {
      for (const [k, t] of cooldowns) if (now - t > 60_000) cooldowns.delete(k);
    }

    try {
      await sock.sendPresenceUpdate?.('composing', jid);

      const parsed = parseQuery(query);
      const result = await resolveTrack(parsed);

      if (result.status === 'no-confident-match') {
        await say(buildAlternativesText(query, result));
        return;
      }

      const { track } = result;

      if (result.status === 'no-audio') {
        const card = buildCard({
          requested: query,
          track,
          audio: null,
          statusLine: '❌ No downloadable audio is permitted for this track',
        });
        await sendCard(sock, jid, card, quoted);
        await say(
          'ℹ️ This song exists in the catalogue, but no licensed audio is available to send.',
        );
        return;
      }

      const { audio } = result;
      let buffer;
      try {
        buffer = await downloadAudio(audio.url);
      } catch (err) {
        const reason =
          err?.code === 'ECONNABORTED'
            ? 'Download timed out'
            : /maxContentLength|exceeds/i.test(String(err?.message))
              ? `File larger than ${formatBytes(CFG.maxBytes)}`
              : 'Download failed';
        console.error('[play] download error:', err?.message);
        awa
