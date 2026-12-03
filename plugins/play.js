/**
 * ============================================================================
 *  plugins/play.js  —  HaSSaN BrOvHi MD Bot
 *  Command : .play <song name | artist name>
 * ----------------------------------------------------------------------------
 *  Runtime : Node.js 20+ (ES modules)
 *  Deps    : axios  (peer: @whiskeysockets/baileys is supplied by the bot)
 *
 *  WHAT THIS PLUGIN DOES
 *  ---------------------
 *  Searches four legitimate music catalogues in parallel, scores every result
 *  against what the user actually asked for, and only sends audio when the
 *  match is confident. When it is not confident it lists the closest matches
 *  instead of sending a random song.
 *
 *  WHAT IT WILL NOT DO
 *  -------------------
 *  It never rips audio out of YouTube, Spotify, SoundCloud or any other
 *  streaming service. That breaks their terms and the rights of the artists.
 *  It only sends audio that the source itself publishes for playback/download:
 *
 *    • Audius  — full-length tracks, uploaded and published by the artists.
 *    • Jamendo — Creative Commons tracks, and only where the artist has
 *                explicitly allowed downloads.
 *    • Deezer  — 30-second licensed preview clips.
 *    • iTunes  — 30-second licensed preview clips.
 *
 *  When only a preview exists, the music card says "30s preview" out loud.
 *  It never passes a preview off as the full song.
 * ============================================================================
 */

import process from 'node:process';
import { Buffer } from 'node:buffer';
import axios from 'axios';

/* ─────────────────────────────── constants ─────────────────────────────── */

const LOGO_URL = 'https://i.ibb.co/YFmK0nbk/ERFAN-MD.jpg';
const BOT_NAME = 'HaSSaN BrOvHi MD';

const readEnv = (key, fallback = '') => {
  const value = process.env?.[key];
  if (value === undefined || value === null) return fallback;
  const trimmed = String(value).trim();
  return trimmed === '' ? fallback : trimmed;
};

const CONFIG = {
  audiusAppName: readEnv('AUDIUS_APP_NAME', BOT_NAME),
  jamendoClientId: readEnv('JAMENDO_CLIENT_ID', ''),
  itunesCountry: readEnv('PLAY_ITUNES_COUNTRY', 'US'),
  requestTimeout: Number(readEnv('PLAY_TIMEOUT_MS', '12000')) || 12000,
  downloadTimeout: Number(readEnv('PLAY_DOWNLOAD_TIMEOUT_MS', '45000')) || 45000,
  maxBytes: (Number(readEnv('PLAY_MAX_FILE_MB', '16')) || 16) * 1024 * 1024,
  minConfidence: Number(readEnv('PLAY_MIN_CONFIDENCE', '0.62')) || 0.62,
  maxAlternatives: Number(readEnv('PLAY_MAX_ALTERNATIVES', '5')) || 5,
  searchNotice: readEnv('PLAY_SEARCH_NOTICE', '1') !== '0',
  debug: readEnv('PLAY_DEBUG', '1') !== '0',
};

const log = (...args) => {
  if (!CONFIG.debug) return;
  try {
    console.log('[play]', ...args);
  } catch {
    /* console unavailable — ignore */
  }
};

const HTTP = axios.create({
  timeout: CONFIG.requestTimeout,
  headers: {
    'User-Agent': `${BOT_NAME.replace(/\s+/g, '-')}-play/1.0`,
    Accept: 'application/json, audio/*;q=0.9, */*;q=0.8',
  },
});

/* ──────────────────────────── text matching ───────────────────────────── */

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'of', 'feat', 'ft', 'featuring', 'with',
  'official', 'video', 'audio', 'lyrics', 'lyric', 'hd', 'hq', 'full',
  'song', 'music', 'mp3', 'download', 'version', 'remastered', 'prod',
]);

const normalize = (value = '') =>
  String(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const tokenize = (value = '') =>
  normalize(value)
    .split(' ')
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));

const bigrams = (text) => {
  const map = new Map();
  for (let i = 0; i < text.length - 1; i += 1) {
    const gram = text.slice(i, i + 2);
    map.set(gram, (map.get(gram) || 0) + 1);
  }
  return map;
};

/** Sørensen–Dice similarity of two strings (0 → 1). */
const dice = (left, right) => {
  const a = normalize(left).replace(/\s/g, '');
  const b = normalize(right).replace(/\s/g, '');
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const gramsA = bigrams(a);
  const gramsB = bigrams(b);
  let overlap = 0;
  for (const [gram, count] of gramsA) {
    overlap += Math.min(count, gramsB.get(gram) || 0);
  }
  return (2 * overlap) / (a.length - 1 + b.length - 1);
};

/** How much of `needle` is present in `haystack` (0 → 1). */
const containment = (needle, haystack) => {
  const n = normalize(needle);
  const h = normalize(haystack);
  if (!n || !h) return 0;
  if (h === n) return 1;
  if (h.includes(n)) return 1;
  const needleTokens = tokenize(needle);
  if (!needleTokens.length) return 0;
  const haystackTokens = new Set(tokenize(haystack));
  const hits = needleTokens.filter((token) => haystackTokens.has(token)).length;
  return hits / needleTokens.length;
};

/**
 * Score one catalogue result against the user's query.
 * Returns { score: 0..1, artistQuery: boolean }.
 */
const scoreCandidate = (query, candidate, rank = 0) => {
  const q = normalize(query);
  const queryTokens = tokenize(query);
  const titleTokens = new Set(tokenize(candidate.title));
  const artistTokens = new Set(tokenize(candidate.artist));
  const allTokens = new Set([...titleTokens, ...artistTokens]);

  const total = queryTokens.length || 1;
  const coverage = queryTokens.filter((t) => allTokens.has(t)).length / total;
  const titleCoverage = queryTokens.filter((t) => titleTokens.has(t)).length / total;

  const titleSim = Math.max(dice(query, candidate.title), containment(query, candidate.title));
  const artistSim = Math.max(dice(query, candidate.artist), containment(query, candidate.artist));

  let score =
    titleSim * 0.45 + coverage * 0.3 + artistSim * 0.15 + titleCoverage * 0.1;

  const normalizedTitle = normalize(candidate.title);
  if (normalizedTitle === q) score += 0.12;
  else if (normalizedTitle && q && normalizedTitle.includes(q)) score += 0.06;

  // Catalogue ranking is a weak popularity signal.
  score += Math.max(0, 0.05 - rank * 0.005);

  const artistQuery = artistSim >= 0.88 && titleCoverage < 0.5;

  return {
    score: Math.min(1, Number(score.toFixed(4))),
    artistQuery,
  };
};

/* ─────────────────────────────── providers ────────────────────────────── */

const clampText = (value, fallback = '') => {
  const text = String(value ?? '').trim();
  return text || fallback;
};

async function searchAudius(query) {
  const response = await HTTP.get('https://api.audius.co/v1/tracks/search', {
    params: {
      query,
      app_name: CONFIG.audiusAppName,
      limit: 12,
    },
  });

  const tracks = response.data?.data;
  if (!Array.isArray(tracks)) return [];

  return tracks
    .filter((track) => track && track.id && track.is_streamable !== false && !track.is_delete)
    .map((track, index) => ({
      provider: 'audius',
      providerLabel: 'Audius',
      id: track.id,
      title: clampText(track.title),
      artist: clampText(track.user?.name || track.user?.handle),
      album: clampText(track.album_name || track.playlist_name),
      duration: Number(track.duration) || 0,
      url: `https://api.audius.co/v1/tracks/${encodeURIComponent(track.id)}/stream?app_name=${encodeURIComponent(CONFIG.audiusAppName)}`,
      mimetype: 'audio/mpeg',
      fullLength: true,
      sourceLabel: 'Audius (artist-uploaded)',
      licence: 'Published by the artist on Audius — streamed under Audius terms',
      rank: index,
    }))
    .filter((track) => track.title && track.artist);
}

async function searchJamendo(query) {
  if (!CONFIG.jamendoClientId) return [];

  const response = await HTTP.get('https://api.jamendo.com/v3.0/tracks/', {
    params: {
      client_id: CONFIG.jamendoClientId,
      format: 'json',
      limit: 12,
      search: query,
      audioformat: 'mp32',
      include: 'licenses',
      order: 'relevance',
    },
  });

  const tracks = response.data?.results;
  if (!Array.isArray(tracks)) return [];

  return tracks
    .filter((track) => track && track.audio && track.audiodownload_allowed)
    .map((track, index) => ({
      provider: 'jamendo',
      providerLabel: 'Jamendo',
      id: track.id,
      title: clampText(track.name),
      artist: clampText(track.artist_name),
      album: clampText(track.album_name),
      duration: Number(track.duration) || 0,
      url: track.audio,
      mimetype: 'audio/mpeg',
      fullLength: true,
      sourceLabel: 'Jamendo (Creative Commons)',
      licence: clampText(track.license_ccurl, 'Creative Commons — download permitted by the artist'),
      rank: index,
    }))
    .filter((track) => track.title && track.artist);
}

async function searchDeezer(query) {
  const response = await HTTP.get('https://api.deezer.com/search', {
    params: { q: query, limit: 12 },
  });

  const tracks = response.data?.data;
  if (!Array.isArray(tracks)) return [];

  return tracks
    .filter((track) => track && track.preview)
    .map((track, index) => ({
      provider: 'deezer',
      providerLabel: 'Deezer',
      id: track.id,
      title: clampText(track.title),
      artist: clampText(track.artist?.name),
      album: clampText(track.album?.title),
      duration: Number(track.duration) || 0,
      url: track.preview,
      mimetype: 'audio/mpeg',
      fullLength: false,
      sourceLabel: 'Deezer',
      licence: 'Licensed 30-second preview provided by Deezer',
      rank: index,
    }))
    .filter((track) => track.title && track.artist);
}

async function searchItunes(query) {
  const response = await HTTP.get('https://itunes.apple.com/search', {
    params: {
      term: query,
      media: 'music',
      entity: 'song',
      limit: 12,
      country: CONFIG.itunesCountry,
    },
  });

  const tracks = response.data?.results;
  if (!Array.isArray(tracks)) return [];

  return tracks
    .filter((track) => track && track.previewUrl && track.trackName)
    .map((track, index) => ({
      provider: 'itunes',
      providerLabel: 'iTunes',
      id: track.trackId,
      title: clampText(track.trackName),
      artist: clampText(track.artistName),
      album: clampText(track.collectionName),
      duration: Math.round((Number(track.trackTimeMillis) || 0) / 1000),
      url: track.previewUrl,
      mimetype: 'audio/mp4',
      fullLength: false,
      sourceLabel: 'iTunes',
      licence: 'Licensed 30-second preview provided by Apple iTunes',
      rank: index,
    }))
    .filter((track) => track.title && track.artist);
}

const PROVIDERS = [searchAudius, searchJamendo, searchDeezer, searchItunes];

async function searchCatalogue(query) {
  const settled = await Promise.allSettled(PROVIDERS.map((search) => search(query)));
  const results = [];

  settled.forEach((outcome, index) => {
    if (outcome.status === 'fulfilled') {
      results.push(...outcome.value);
    } else {
      log(`provider #${index} failed:`, outcome.reason?.message || outcome.reason);
    }
  });

  return results;
}

/* ───────────────────────────── selection ──────────────────────────────── */

/**
 * Pick the single best candidate for the query.
 * Returns { track, matchType } or { track: null, alternatives }.
 */
function selectTrack(query, candidates) {
  const ranked = candidates
    .map((candidate) => ({ ...candidate, ...scoreCandidate(query, candidate, candidate.rank) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.fullLength !== b.fullLength) return a.fullLength ? -1 : 1;
      return a.rank - b.rank;
    });

  if (!ranked.length) return { track: null, alternatives: [] };

  // ".play <artist name>" — every word matched the artist, none the title.
  const artistHit = ranked.find((item) => item.artistQuery);
  if (artistHit) {
    return { track: { ...artistHit, matchType: 'artist' }, matchType: 'artist' };
  }

  const top = ranked[0];
  if (top.score >= CONFIG.minConfidence) {
    return { track: { ...top, matchType: 'track' }, matchType: 'track' };
  }

  return { track: null, alternatives: ranked.slice(0, CONFIG.maxAlternatives) };
}

/* ─────────────────────────────── download ─────────────────────────────── */

const EXT_BY_MIME = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/webm': 'webm',
};

const resolveMime = (rawMime, fallback) => {
  const mime = String(rawMime || '').split(';')[0].trim().toLowerCase();
  if (!mime) return fallback || 'audio/mpeg';
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'audio/mpeg';
  if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'audio/mp4';
  if (mime.includes('ogg') || mime.includes('opus')) return 'audio/ogg';
  if (mime.includes('webm')) return 'audio/webm';
  if (mime.includes('wav')) return 'audio/wav';
  return fallback || 'audio/mpeg';
};

const safeFileName = (value) =>
  normalize(value).replace(/\s+/g, ' ').trim().slice(0, 60) || 'track';

async function downloadAudio(track) {
  const response = await axios.get(track.url, {
    responseType: 'arraybuffer',
    timeout: CONFIG.downloadTimeout,
    maxContentLength: CONFIG.maxBytes,
    maxBodyLength: CONFIG.maxBytes,
    maxRedirects: 5,
    headers: {
      'User-Agent': `${BOT_NAME.replace(/\s+/g, '-')}-play/1.0`,
      Accept: 'audio/*,*/*;q=0.8',
    },
    validateStatus: (status) => status >= 200 && status < 300,
  });

  const buffer = Buffer.from(response.data || []);
  if (!buffer.length) throw new Error('EMPTY_RESPONSE');
  if (buffer.length > CONFIG.maxBytes) throw new Error('FILE_TOO_LARGE');

  const mimetype = resolveMime(response.headers?.['content-type'], track.mimetype);
  const extension = EXT_BY_MIME[mimetype] || 'mp3';

  return {
    buffer,
    mimetype,
    fileName: `${safeFileName(`${track.artist} - ${track.title}`)}.${extension}`,
    bytes: buffer.length,
  };
}

/* ───────────────────────────── presentation ───────────────────────────── */

const formatDuration = (seconds) => {
  const total = Math.round(Number(seconds) || 0);
  if (!total) return '—';
  const minutes = Math.floor(total / 60);
  const rest = String(total % 60).padStart(2, '0');
  return `${minutes}:${rest}`;
};

const formatBytes = (bytes) => {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const divider = '━━━━━━━━━━━━━━━━━━━━━━';

function buildCard({ requested, track, statusLine, isPreview, bytes }) {
  const duration = isPreview
    ? `${formatDuration(track.duration)} · 30s preview`
    : formatDuration(track.duration);

  const lines = [
    `🎵 ${BOT_NAME} · MUSIC`,
    divider,
    `🔎 Requested  : ${requested}`,
    `🎧 Title      : ${track.title}`,
    `👤 Artist     : ${track.artist}`,
  ];

  if (track.album) lines.push(`💽 Album      : ${track.album}`);

  lines.push(
    `⏱ Duration   : ${duration}`,
    `📥 Download   : ${statusLine}`,
    `📡 Source     : ${track.sourceLabel}`,
    `⚖️ Licence    : ${track.licence}`,
    divider,
  );

  if (track.matchType === 'artist') {
    lines.push(`ℹ️ Matched as an artist request — sending their top result.`);
  }

  if (isPreview) {
    lines.push(
      `⚠️ Only a licensed 30-second preview is available for this track.`,
      `The full song cannot be delivered — it is not licensed for download.`,
    );
  }

  if (bytes) {
    lines.push(`📦 File       : ${formatBytes(bytes)} · ${track.fullLength ? 'full track' : 'preview'}`);
  }

  return lines.join('\n');
}

function buildAlternatives(query, alternatives) {
  const lines = [
    `🎵 ${BOT_NAME} · MUSIC`,
    divider,
    `❓ No confident match for: "${query}"`,
    `I did not send anything rather than risk an unrelated song.`,
    divider,
    `Closest matches:`,
  ];

  alternatives.forEach((item, index) => {
    const length = item.fullLength ? formatDuration(item.duration) : `${formatDuration(item.duration)} preview`;
    lines.push(`${index + 1}. ${item.title} — ${item.artist} (${length}, ${item.providerLabel})`);
  });

  lines.push(divider, `↩️ Reply with the exact title, e.g.  .play ${alternatives[0]?.title || 'song name'} ${alternatives[0]?.artist || ''}`.trim());

  return lines.join('\n');
}

async function sendCard(sock, jid, caption, options) {
  try {
    await sock.sendMessage(jid, { image: { url: LOGO_URL }, caption }, options);
  } catch (error) {
    log('logo card failed, falling back to text:', error?.message);
    await sock.sendMessage(jid, { text: caption }, options);
  }
}

/* ──────────────────────────── plugin runner ───────────────────────────── */

/**
 * Accepts either a single context object
 *   { sock, m, args, text, reply }
 * or positional arguments (sock, m, args) — whichever your loader uses.
 */
function resolveContext(input) {
  const first = input[0];
  const looksLikeContext =
    first &&
    typeof first === 'object' &&
    (first.sock || first.client || first.conn || first.socket || first.m || first.message || first.msg);

  if (looksLikeContext) return first;

  const [sock, m, args] = input;
  return { sock, m, args };
}

const plugin = {
  name: 'play',
  category: 'music',
  description:
    'Searches licensed music catalogues and sends the matching audio with a full music information card.',
  aliases: ['song', 'music', 'mp3', 'audio'],
  usage: '.play <song name or artist name>',

  async run(...input) {
    const ctx = resolveContext(input);
    const sock = ctx.sock || ctx.client || ctx.conn || ctx.socket;
    const m = ctx.m || ctx.message || ctx.msg;
    const jid = m?.chat || m?.key?.remoteJid || ctx.jid;

    if (!sock || typeof sock.sendMessage !== 'function' || !jid) {
      log('run() called without a socket or chat id');
      return { ok: false, error: 'CONTEXT_NOT_SUPPORTED' };
    }

    const options = m ? { quoted: m } : {};
    const sendText = (text) => sock.sendMessage(jid, { text }, options);

    const rawText =
      typeof ctx.text === 'string'
        ? ctx.text
        : Array.isArray(ctx.args)
          ? ctx.args.join(' ')
          : String(ctx.args ?? '');

    const query = rawText.replace(/\s+/g, ' ').trim();

    if (!query) {
      await sendText(
        [
          `🎵 ${BOT_NAME} · MUSIC`,
          divider,
          `Usage: ${plugin.usage}`,
          `Example: .play Faded Alan Walker`,
          `You can also search by artist: .play Alan Walker`,
        ].join('\n'),
      ).catch(() => {});
      return { ok: false, error: 'NO_QUERY' };
    }

    try {
      if (CONFIG.searchNotice) {
        await sendText(`🔎 Searching licensed catalogues for: ${query}`).catch(() => {});
      }

      const candidates = await searchCatalogue(query);
      log(`found ${candidates.length} candidates for "${query}"`);

      if (!candidates.length) {
        await sendCard(
          sock,
          jid,
          [
            `🎵 ${BOT_NAME} · MUSIC`,
            divider,
            `❌ Nothing found for: "${query}"`,
            `The catalogues returned no results. Check the spelling or try the artist name.`,
          ].join('\n'),
          options,
        ).catch(() => {});
        return { ok: false, error: 'NO_RESULTS' };
      }

      const { track, alternatives } = selectTrack(query, candidates);

      if (!track) {
        await sendCard(sock, jid, buildAlternatives(query, alternatives), options).catch(() => {});
        return { ok: false, error: 'NO_CONFIDENT_MATCH' };
      }

      const isPreview = !track.fullLength;
      let audio = null;
      let lastError = null;

      // Try the chosen track, then the next best confident candidates.
      const fallbackList = [track];
      if (isPreview) {
        const ranked = candidates
          .map((candidate) => ({ ...candidate, ...scoreCandidate(query, candidate, candida
