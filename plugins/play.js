/**
 * plugins/play.js
 * HaSSaN BrOvHi MD Bot — licensed music downloader
 * ----------------------------------------------------------------------------
 * Commands : .play <song name>   |   .play <artist name>
 * Runtime  : Node.js 20+ · ES Modules · axios · baileys (Baileys socket)
 *
 * What it does
 *   1. Searches three *public / licensed* catalogues in parallel:
 *        • Jamendo API v3   -> full-length CC-licensed tracks (real download)
 *        • Deezer public API -> commercial catalogue metadata + 30s preview
 *        • Apple iTunes API  -> commercial catalogue metadata + 30s preview
 *   2. Scores every result against the request (title + artist similarity)
 *      and only proceeds when the match is confident.
 *   3. Sends the logo card (music information card) FIRST, then the audio.
 *
 * Honesty / licensing contract
 *   • A full download is only ever performed when the source itself grants it
 *     (Jamendo: `audiodownload_allowed === true` + non-empty `audiodownload`).
 *   • Commercial label releases (Alan Walker, etc.) are NOT downloadable for
 *     free. For those the plugin delivers the official 30-second preview that
 *     the rights holders publish through Deezer / Apple, clearly labelled as a
 *     preview, and tells the user where to licence the full track.
 *   • The plugin never rips YouTube and never substitutes an unrelated song.
 *     If nothing scores high enough it lists alternatives and sends no audio.
 *
 * Commands bundled in this single file
 *   .play / .song / .music / .mp3 / .audio / .dl   full pipeline (card + audio)
 *   .lyrics                                        lyrics search + delivery
 *   .video                                        official music-video preview
 *   .search / .find                                catalogue search, no download
 *   .info / .track                                full track details, no download
 *   .playhelp / .musichelp                         in-chat command menu
 * ----------------------------------------------------------------------------
 */

import axios from 'axios';

/* ══════════════════════════════ 1. CONSTANTS ══════════════════════════════ */

const BRAND = 'HaSSaN BrOvHi MD BOT';
const DEFAULT_LOGO = 'https://i.ibb.co/YFmK0nbk/ERFAN-MD.jpg';

const JAMENDO_ENDPOINT = 'https://api.jamendo.com/v3.0/tracks';
const DEEZER_BASE = 'https://api.deezer.com';
const ITUNES_ENDPOINT = 'https://itunes.apple.com/search';
const LYRICS_ENDPOINT = 'https://api.lyrics.ovh/v1';
const USER_AGENT = 'HaSSaN-BrOvHi-MD-Bot/1.0 (Node20; axios)';

/** Words that carry no matching signal (removed before comparing strings). */
const NOISE = new Set([
  'official', 'video', 'videoclip', 'clip', 'audio', 'lyric', 'lyrics',
  'visualizer', 'mv', 'm', 'v', 'hd', 'hq', '4k', 'explicit', 'clean',
  'version', 'feat', 'ft', 'featuring', 'prod', 'by', 'the', 'a', 'an',
  'song', 'music', 'full', 'new', 'latest',
]);

/** Variant markers: an unrelated karaoke/tribute take must never be sent. */
const JUNK_MARKERS = [
  'karaoke', 'tribute', 'made famous', 'in the style of', 'cover version',
  'backing track', 'instrumental version', 'acapella', 'a cappella',
  '8d audio', 'sped up', 'slowed', 'nightcore', 'reverb', 'bass boosted',
];

/* ══════════════════════════════ 2. CONFIG ═════════════════════════════════ */

const positiveNumber = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** All credentials and limits come from environment variables (Heroku vars). */
function getConfig() {
  return {
    jamendoClientId: String(process.env.JAMENDO_CLIENT_ID || '').trim(),
    logoUrl: String(process.env.PLAY_LOGO_URL || DEFAULT_LOGO).trim(),
    timeoutMs: positiveNumber(process.env.PLAY_TIMEOUT_MS, 15000),
    maxBytes: Math.round(positiveNumber(process.env.MAX_AUDIO_MB, 16) * 1024 * 1024),
    maxTrackSeconds: positiveNumber(process.env.MAX_TRACK_SECONDS, 900),
    matchThreshold: Math.min(
      0.95,
      Math.max(0.35, positiveNumber(process.env.PLAY_MATCH_THRESHOLD, 0.60)),
    ),
    allowPreviews:
      String(process.env.PLAY_ALLOW_PREVIEWS ?? 'true').toLowerCase() !== 'false',
    maxAlternatives: 5,
    maxVideoBytes: Math.round(positiveNumber(process.env.MAX_VIDEO_MB, 16) * 1024 * 1024),
    allowVideo:
      String(process.env.PLAY_ALLOW_VIDEO ?? 'true').toLowerCase() !== 'false',
    lyricsMaxChars: Math.round(positiveNumber(process.env.MAX_LYRICS_CHARS, 4000)),
  };
}

function makeHttp(cfg) {
  return axios.create({
    timeout: cfg.timeoutMs,
    maxRedirects: 5,
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json, audio/*, */*',
    },
  });
}

/* ═════════════════════ 3. STRING NORMALISATION / SIMILARITY ═══════════════ */

function normalizeText(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')      // strip diacritics
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\((?:[^)]*)\)|\[[^\]]*\]/g, ' ')   // (Remix) [Official Video]
    .replace(/\b(?:feat|ft|featuring)\.?\s+.*$/g, ' ')
    .replace(/[^a-z0-9\u0400-\u04ff\u0600-\u06ff\u3040-\u30ff\uac00-\ud7af\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSet(text) {
  const out = new Set();
  normalizeText(text)
    .split(' ')
    .filter((t) => t.length > 1 && !NOISE.has(t))
    .forEach((t) => out.add(t));
  return out;
}

/** Prefer an mp3 preview (WhatsApp-native) over an m4a one on an exact tie. */
const SOURCE_PRIORITY = { Deezer: 0.02, Jamendo: 0.01, 'Apple iTunes': 0 };

/** Fraction of `a`'s tokens that also appear in `b` (subset test at 1.0). */
function containment(a, b) {
  const A = tokenSet(a);
  const B = tokenSet(b);
  if (!A.size) return 0;
  let hit = 0;
  for (const t of A) if (B.has(t)) hit += 1;
  return hit / A.size;
}

function dice(a, b) {
  const A = tokenSet(a);
  const B = tokenSet(b);
  if (!A.size || !B.size) return 0;
  let hit = 0;
  for (const t of A) if (B.has(t)) hit += 1;
  return (2 * hit) / (A.size + B.size);
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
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

function levSim(a, b) {
  const x = normalizeText(a);
  const y = normalizeText(b);
  if (!x || !y) return 0;
  const max = Math.max(x.length, y.length);
  return max ? Math.max(0, 1 - levenshtein(x, y) / max) : 0;
}

/** How well a candidate TITLE answers the query. */
function titleScore(title, query) {
  const cont = containment(title, query);      // query contains the whole title
  const d = dice(title, query);
  const l = levSim(title, query);
  return Math.max(cont, 0.55 * d + 0.45 * l);
}

/** How well a candidate ARTIST answers the query. */
function artistScore(artist, query) {
  const cont = containment(artist, query);
  const d = dice(artist, query);
  const l = levSim(artist, query);
  return Math.max(cont, 0.6 * d + 0.4 * l);
}

function looksLikeJunk(text) {
  const hay = normalizeText(text);
  if (!hay) return false;
  return JUNK_MARKERS.some((marker) => {
    const needle = normalizeText(marker);
    return needle && hay.includes(needle);
  });
}

/* ═══════════════════════════ 4. CATALOGUE SOURCES ═════════════════════════ */

/** Jamendo — Creative Commons catalogue, real full-length downloads. */
async function searchJamendo(query, cfg, http) {
  if (!cfg.jamendoClientId) return [];
  const { data } = await http.get(JAMENDO_ENDPOINT, {
    params: {
      client_id: cfg.jamendoClientId,
      format: 'json',
      limit: 20,
      search: query,
      audioformat: 'mp32',        // VBR mp3, the best quality Jamendo serves
      include: 'licenses',        // -> license_ccurl
      imagesize: 300,
    },
  });
  const rows = Array.isArray(data?.results) ? data.results : [];
  return rows.map((t) => {
    const downloadable = t.audiodownload_allowed === true && Boolean(t.audiodownload);
    return {
      source: 'Jamendo',
      sourceId: String(t.id || ''),
      sourceUrl: t.shareurl || t.shorturl || 'https://www.jamendo.com',
      title: t.name || '',
      artist: t.artist_name || '',
      duration: Number(t.duration) || 0,
      fullUrl: downloadable ? t.audiodownload : '',
      previewUrl: downloadable ? '' : t.audio || '',
      downloadAllowed: downloadable,
      kind: downloadable ? 'full' : 'stream',
      album: t.album_name || '',
      cover: t.album_image || t.image || '',
      licence: t.license_ccurl
        ? `Creative Commons — ${t.license_ccurl}`
        : 'Creative Commons (see Jamendo track page)',
      popularity: 0,
      readable: true,
    };
  });
}

function mapDeezerTrack(t) {
  return {
    source: 'Deezer',
    sourceId: String(t?.id || ''),
    sourceUrl: t?.link || (t?.id ? `https://www.deezer.com/track/${t.id}` : ''),
    title: t?.title || '',
    artist: t?.artist?.name || '',
    duration: Number(t?.duration) || 0,
    fullUrl: '',
    previewUrl: t?.preview || '',
    downloadAllowed: false,
    kind: 'preview',
    album: t?.album?.title || '',
    explicit: t?.explicit_lyrics === true,
    cover: t?.album?.cover_big || t?.album?.cover_medium || '',
    licence: 'Deezer 30-second official preview — full track is licensed, not downloadable',
    popularity: Number(t?.rank) || 0,
    readable: t?.readable !== false,
  };
}

/** Deezer — commercial catalogue search (metadata + 30s official preview). */
async function searchDeezer(query, cfg, http) {
  const { data } = await http.get(`${DEEZER_BASE}/search`, {
    params: { q: query, limit: 25 },
  });
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows.map(mapDeezerTrack);
}

/** Deezer — resolve "artist only" queries to that artist's most popular tracks. */
async function searchDeezerArtist(query, cfg, http) {
  let artists = [];
  try {
    const { data } = await http.get(`${DEEZER_BASE}/search/artist`, {
      params: { q: query, limit: 5 },
    });
    artists = Array.isArray(data?.data) ? data.data : [];
  } catch {
    const { data } = await http.get(`${DEEZER_BASE}/search`, {
      params: { q: query, type: 'artist', limit: 5 },
    });
    artists = Array.isArray(data?.data) ? data.data : [];
  }
  if (!artists.length) return [];
  const best = artists
    .slice()
    .sort((a, b) => (Number(b?.nb_fan) || 0) - (Number(a?.nb_fan) || 0))[0];
  if (!best?.id) return [];
  const { data: top } = await http.get(`${DEEZER_BASE}/artist/${best.id}/top`, {
    params: { limit: 6 },
  });
  const rows = Array.isArray(top?.data) ? top.data : [];
  return rows.map((t) => ({
    ...mapDeezerTrack(t),
    artist: t?.artist?.name || best.name || '',
  }));
}

/** Apple iTunes Search API — commercial catalogue search + 30s preview. */
async function searchItunes(query, cfg, http) {
  const { data } = await http.get(ITUNES_ENDPOINT, {
    params: { term: query, media: 'music', entity: 'song', limit: 25 },
  });
  const rows = Array.isArray(data?.results) ? data.results : [];
  return rows
    .filter((r) => r && (r.kind === 'song' || r.trackName))
    .map((r) => ({
      source: 'Apple iTunes',
      sourceId: String(r.trackId || ''),
      sourceUrl: r.trackViewUrl || '',
      title: r.trackName || '',
      artist: r.artistName || '',
      duration: r.trackTimeMillis ? Math.round(Number(r.trackTimeMillis) / 1000) : 0,
      fullUrl: '',
      previewUrl: r.previewUrl || '',
      downloadAllowed: false,
      kind: 'preview',
      album: r.collectionName || '',
      explicit: r.trackExplicitness === 'explicit',
      cover: String(r.artworkUrl100 || '').replace('100x100', '300x300'),
      licence: 'Apple iTunes 30-second official preview — full track is licensed, not downloadable',
      popularity: 0,
      readable: true,
    }));
}

/** Run every source that can answer, ignore individual failures. */
async function collectCandidates(query, cfg, http) {
  const jobs = [
    searchJamendo(query, cfg, http).catch(() => []),
    searchDeezer(query, cfg, http).catch(() => []),
    searchDeezerArtist(query, cfg, http).catch(() => []),
    searchItunes(query, cfg, http).catch(() => []),
  ];
  const groups = await Promise.all(jobs);
  const seen = new Set();
  const all = [];
  for (const group of groups) {
    for (let idx = 0; idx < group.length; idx += 1) {
      const cand = group[idx];
      cand.rank = idx;              // the source's own relevance order
      if (!cand.title || !cand.artist) continue;
      if (cand.kind === 'preview' && !cand.previewUrl) continue;
      if (cand.kind === 'stream' && !cand.previewUrl) continue;
      const key = `${normalizeText(cand.title)}|${normalizeText(cand.artist)}`;
      if (seen.has(key)) {
        // keep the richer/licensed copy of a duplicate
        const existing = all.find((x) => `${normalizeText(x.title)}|${normalizeText(x.artist)}` === key);
        if (existing && !existing.downloadAllowed && cand.downloadAllowed) {
          Object.assign(existing, cand);
        }
        continue;
      }
      seen.add(key);
      all.push(cand);
    }
  }
  return all;
}

/* ═════════════════════════════ 5. MATCH SCORING ═══════════════════════════ */

function rankCandidates(candidates, query, cfg) {
  const scored = candidates.map((cand) => {
    const t = titleScore(cand.title, query);
    const a = artistScore(cand.artist, query);
    const junk = looksLikeJunk(`${cand.title} ${cand.artist}`) && !looksLikeJunk(query);
    const artistIntent = a >= 0.80 && t < 0.60;

    // Song request: title dominates. Artist request: artist name dominates and
    // popularity decides which track of that artist is the signature one.
    let base = artistIntent
      ? 0.30 * t + 0.70 * a
      : 0.65 * t + 0.35 * a;

    // Tie-breaks between identical titles, so "Faded" lands on the hit rather
    // than an obscure same-name track:
    //  • popularity  — Deezer's real `rank`, only when the query names an artist
    //  • relevance   — the search engine's own ordering (hits rank first)
    const prominence = artistIntent
      ? Math.min(0.10, Math.log10(1 + (cand.popularity || 0)) / 55)
      : Math.max(0, 0.05 - 0.004 * (Number(cand.rank) || 0));
    let total = base + prominence + (SOURCE_PRIORITY[cand.source] || 0);
    if (cand.downloadAllowed) total += 0.06;                 // prefer licensed full audio
    if (junk) total *= 0.30;                                 // karaoke / tribute -> out

    return { cand, titleMatch: t, artistMatch: a, artistIntent, junk, total };
  });

  return scored
    .filter((s) => s.total > 0.05)
    .sort((x, y) => y.total - x.total);
}

function decideRank(scored, cfg) {
  if (!scored.length) return { best: null, confident: false, artistMode: false };
  const best = scored[0];
  const artistMode = best.artistIntent && best.artistMatch >= 0.80;
  const confident = artistMode
    ? best.artistMatch >= 0.80 && !best.junk
    : best.titleMatch >= 0.60 && best.total >= cfg.matchThreshold && !best.junk;
  return { best, confident, artistMode };
}

/* ═════════════════════════════ 6. AUDIO DOWNLOAD ═══════════════════════════ */

function humanBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function mimeFromHeaders(contentType, url) {
  const ct = String(contentType || '').split(';')[0].trim().toLowerCase();
  // Video must be classified BEFORE the mp4/aac family check below.
  if (ct.startsWith('video/')) return ct === 'video/quicktime' ? 'video/mp4' : ct;
  // Apple serves m4a previews as audio/x-m4p, audio/mp4 or audio/aac — one family.
  if (/m4[abp]|mp4|aac/.test(ct)) return 'audio/mp4';
  if (ct.startsWith('audio/')) return ct;
  const clean = String(url || '').toLowerCase().split('?')[0];
  if (/\.(m4a|mp4|aac)$/.test(clean)) return 'audio/mp4';
  if (clean.endsWith('.ogg') || clean.endsWith('.opus')) return 'audio/ogg';
  if (clean.endsWith('.flac')) return 'audio/flac';
  if (clean.endsWith('.wav')) return 'audio/wav';
  return 'audio/mpeg';
}

function extensionFor(mimetype) {
  if (String(mimetype).startsWith('video/')) return 'mp4';
  if (mimetype === 'audio/mp4') return 'm4a';
  if (mimetype === 'audio/ogg') return 'ogg';
  if (mimetype === 'audio/flac') return 'flac';
  if (mimetype === 'audio/wav') return 'wav';
  return 'mp3';
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (!total) return 'unknown';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

/**
 * Download audio with a hard byte cap.
 * 1) HEAD for Content-Length (cheap rejection of oversized files)
 * 2) streamed GET bounded by maxContentLength / maxBodyLength
 * 3) post-check the real buffer length
 */
async function downloadAudio(url, cfg, http, capBytes = cfg.maxBytes) {
  if (!url || !/^https?:\/\//i.test(url)) {
    const err = new Error('No downloadable audio URL was provided by the source.');
    err.code = 'ENOURL';
    throw err;
  }

  try {
    const head = await http.head(url, {
      timeout: cfg.timeoutMs,
      validateStatus: () => true,
    });
    const declared = Number(head?.headers?.['content-length']);
    if (Number.isFinite(declared) && declared > capBytes) {
      const err = new Error(
        `File is ${humanBytes(declared)}, above the ${humanBytes(capBytes)} limit.`,
      );
      err.code = 'EOVERFLOW';
      throw err;
    }
  } catch (error) {
    if (error.code === 'EOVERFLOW') throw error;
    // HEAD is often blocked by CDNs — continue with the bounded GET.
  }

  let response;
  try {
    response = await http.get(url, {
      responseType: 'arraybuffer',
      timeout: Math.max(cfg.timeoutMs * 2, 30000),
      maxContentLength: capBytes,
      maxBodyLength: capBytes,
      maxRedirects: 5,
      validateStatus: (s) => s >= 200 && s < 300,
    });
  } catch (error) {
    if (/maxContentLength|maxBodyLength/i.test(String(error?.message || ''))) {
      const err = new Error(`File exceeds the ${humanBytes(capBytes)} limit.`);
      err.code = 'EOVERFLOW';
      throw err;
    }
    const err = new Error(`Audio download failed: ${error?.message || 'network error'}`);
    err.code = 'EDOWNLOAD';
    throw err;
  }

  const buffer = Buffer.from(response.data);
  if (!buffer.length) {
    const err = new Error('The source returned an empty audio file.');
    err.code = 'EEMPTY';
    throw err;
  }
  if (buffer.length > capBytes) {
    const err = new Error(`File is ${humanBytes(buffer.length)}, above the limit.`);
    err.code = 'EOVERFLOW';
    throw err;
  }

  const mimetype = mimeFromHeaders(response.headers?.['content-type'], url);
  return { buffer, mimetype, extension: extensionFor(mimetype), bytes: buffer.length };
}

/* ════════════════════════════ 7. PRESENTATION ══════════════════════════════ */

function buildCaption({ requested, cand, status, size }) {
  const lines = [
    `🎵 *${BRAND}*`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🔍 *Requested:* ${requested}`,
    `🎧 *Title:* ${cand.title}`,
    `👤 *Artist:* ${cand.artist || 'Unknown'}`,
    `⏱️ *Duration:* ${formatDuration(cand.duration)}`,
    `📥 *Download status:* ${status}`,
  ];
  if (size) lines.push(`📦 *File size:* ${size}`);
  lines.push(
    `🌐 *Source:* ${cand.source}`,
    `⚖️ *Licence:* ${cand.licence}`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🛡️ Powered by *${BRAND}*`,
  );
  return lines.join('\n');
}

function previewNote(cand) {
  return [
    '',
  
