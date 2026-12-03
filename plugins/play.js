import axios from "axios";

const LOGO_URL = "https://i.ibb.co/YFmK0nbk/ERFAN-MD.jpg";
const BOT_NAME = "HaSSaN BrOvHi MD Bot";
const DEFAULT_MAX_BYTES = 25 * 1024 * 1024; // 25 MB safe WhatsApp audio cap
const DEFAULT_TIMEOUT_MS = 20000;
const MIN_CONFIDENCE_SCORE = 0.42;

/**
 * Normalizes strings for fuzzy token and phrase matching.
 * @param {string} str
 * @returns {string}
 */
function normalizeText(str = "") {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Formats seconds into mm:ss.
 * @param {number} seconds
 * @returns {string}
 */
function formatDuration(seconds) {
  const sec = Number(seconds);
  if (!Number.isFinite(sec) || sec <= 0) return "Unknown";
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

/**
 * Formats byte count into human-readable megabytes.
 * @param {number} bytes
 * @returns {string}
 */
function formatSizeMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Computes a relevance score between 0 and 1 for a candidate track against the query.
 * @param {string} query
 * @param {{ title: string, artist: string }} track
 * @returns {number}
 */
function scoreMatch(query, track) {
  const normQuery = normalizeText(query);
  const normTitle = normalizeText(track.title);
  const normArtist = normalizeText(track.artist);
  const combined = `${normTitle} ${normArtist}`.trim();

  if (!normQuery || !combined) return 0;

  let score = 0;

  if (normTitle === normQuery || normArtist === normQuery) {
    score += 0.65;
  } else if (normTitle.includes(normQuery) || normArtist.includes(normQuery)) {
    score += 0.45;
  } else if (combined.includes(normQuery)) {
    score += 0.35;
  }

  const queryTokens = normQuery.split(" ").filter((t) => t.length > 1);
  if (queryTokens.length > 0) {
    const targetTokens = new Set(combined.split(" ").filter(Boolean));
    let matched = 0;
    for (const token of queryTokens) {
      if (targetTokens.has(token)) matched += 1;
    }
    score += (matched / queryTokens.length) * 0.45;
  }

  return Math.min(1, Number(score.toFixed(3)));
}

/**
 * Queries Jamendo v3 API for tracks with explicit download permission and licence info.
 * @param {string} query
 * @param {string} clientId
 * @param {number} timeoutMs
 * @returns {Promise<Array<object>>}
 */
async function searchJamendo(query, clientId, timeoutMs) {
  if (!clientId) return [];

  try {
    const { data } = await axios.get("https://api.jamendo.com/v3.0/tracks/", {
      params: {
        client_id: clientId,
        format: "json",
        limit: 8,
        search: query,
        audioformat: "mp32",
        audiodlformat: "mp32",
        include: "licenses"
      },
      timeout: timeoutMs
    });

    const results = Array.isArray(data?.results) ? data.results : [];
    const candidates = [];

    for (const item of results) {
      const downloadAllowed = Boolean(item.audiodownload_allowed);
      const downloadUrl = item.audiodownload || item.audio || "";
      if (!downloadAllowed || !downloadUrl) continue;

      const licence =
        item.license_ccurl ||
        item.license ||
        "Creative Commons (check track terms)";

      candidates.push({
        id: `jamendo:${item.id}`,
        title: item.name || "Untitled Track",
        artist: item.artist_name || "Unknown Artist",
        durationSec: Number(item.duration) || 0,
        downloadUrl,
        downloadAllowed: true,
        source: "Jamendo API",
        licence,
        mimetype: "audio/mpeg",
        fileExt: "mp3"
      });
    }

    return candidates;
  } catch (err) {
    console.error("[play.js] Jamendo search error:", err.message);
    return [];
  }
}

/**
 * Discovers an active Audius API host and searches tracks with stream/download access.
 * @param {string} query
 * @param {string} apiKey
 * @param {number} timeoutMs
 * @returns {Promise<Array<object>>}
 */
async function searchAudius(query, apiKey, timeoutMs) {
  try {
    let host = "https://discoveryprovider.audius.co";
    try {
      const hostRes = await axios.get("https://api.audius.co", {
        timeout: Math.min(timeoutMs, 8000)
      });
      if (Array.isArray(hostRes.data?.data) && hostRes.data.data.length > 0) {
        host = hostRes.data.data[0].replace(/\/+$/, "");
      }
    } catch {
      // Fallback to default Audius discovery host
    }

    const params = {
      query,
      app_name: "HaSSaN_BrOvHi_MD_Bot"
    };
    if (apiKey) {
      params.api_key = apiKey;
    }

    const { data } = await axios.get(`${host}/v1/tracks/search`, {
      params,
      timeout: timeoutMs
    });

    const tracks = Array.isArray(data?.data) ? data.data : [];
    const candidates = [];

    for (const track of tracks.slice(0, 8)) {
      if (!track?.id || !track?.title) continue;

      const isStreamable = track.is_streamable !== false;
      const isDownloadable = Boolean(track.downloadable);
      if (!isStreamable && !isDownloadable) continue;

      const streamParams = new URLSearchParams({
        app_name: "HaSSaN_BrOvHi_MD_Bot"
      });
      if (apiKey) {
        streamParams.set("api_key", apiKey);
      }

      const streamUrl = `${host}/v1/tracks/${track.id}/stream?${streamParams.toString()}`;
      const licenceText =
        track.license ||
        (isDownloadable
          ? "Audius Artist Download Enabled"
          : "Audius Stream / Open Audio Protocol");

      candidates.push({
        id: `audius:${track.id}`,
        title: track.title,
        artist: track.user?.name || track.user?.handle || "Unknown Artist",
        durationSec: Number(track.duration) || 0,
        downloadUrl: streamUrl,
        downloadAllowed: true,
        source: "Audius API",
        licence: licenceText,
        mimetype: "audio/mpeg",
        fileExt: "mp3"
      });
    }

    return candidates;
  } catch (err) {
    console.error("[play.js] Audius search error:", err.message);
    return [];
  }
}

/**
 * Downloads audio binary data while enforcing a strict maximum byte limit.
 * @param {string} url
 * @param {number} maxBytes
 * @param {number} timeoutMs
 * @returns {Promise<{ buffer: Buffer, size: number }>}
 */
async function downloadAudioWithLimit(url, maxBytes, timeoutMs) {
  const response = await axios.get(url, {
    responseType: "arraybuffer",
    maxContentLength: maxBytes,
    maxBodyLength: maxBytes,
    timeout: timeoutMs,
    headers: {
      "User-Agent": `${BOT_NAME}/1.0 (Node.js 20; WhatsApp Music Plugin)`
    }
  });

  const buffer = Buffer.from(response.data);
  if (!buffer || buffer.length < 1024) {
    throw new Error("Downloaded audio payload is empty or corrupted.");
  }
  if (buffer.length > maxBytes) {
    throw new Error(
      `Audio file (${formatSizeMB(buffer.length)}) exceeds the ${formatSizeMB(maxBytes)} limit.`
    );
  }

  return { buffer, size: buffer.length };
}

/**
 * Builds the formatted WhatsApp info card caption.
 * @param {object} meta
 * @returns {string}
 */
function buildInfoCard({
  requestedQuery,
  actualTitle,
  artistName,
  duration,
  status,
  source,
  licence
}) {
  return [
    `╔══════════════════════════════╗`,
    `   🎵 *${BOT_NAME} — MUSIC PLAYER*`,
    `╚══════════════════════════════╝`,
    ``,
    `• *Requested Song:* ${requestedQuery}`,
    `• *Actual Title:* ${actualTitle}`,
    `• *Artist:* ${artistName}`,
    `• *Duration:* ${duration}`,
    `• *Status:* ${status}`,
    `• *Source:* ${source}`,
    `• *Licence:* ${licence}`,
    ``,
    `_Only tracks with verified download/stream permissions are delivered._`
  ].join("\n");
}

/**
 * Extracts text arguments from plugin invocation arguments.
 * Supports common dynamic plugin loader signatures: run(sock, m, args) or run({ sock, m, args, text }).
 * @param {...any} invocationArgs
 * @returns {{ sock: any, chatId: string, quotedMsg: any, query: string }}
 */
function parseInvocation(...invocationArgs) {
  let sock = null;
  let m = null;
  let query = "";

  if (
    invocationArgs.length === 1 &&
    invocationArgs[0] &&
    typeof invocationArgs[0] === "object" &&
    invocationArgs[0].sock
  ) {
    const ctx = invocationArgs[0];
    sock = ctx.sock;
    m = ctx.m || ctx.msg || null;
    if (typeof ctx.text === "string" && ctx.text.trim()) {
      query = ctx.text.trim();
    } else if (Array.isArray(ctx.args)) {
      query = ctx.args.join(" ").trim();
    } else if (typeof ctx.args === "string") {
      query = ctx.args.trim();
    }
  } else {
    sock = invocationArgs[0] || null;
    m = invocationArgs[1] || null;
    const rawArgs = invocationArgs[2];
    if (Array.isArray(rawArgs)) {
      query = rawArgs.join(" ").trim();
    } else if (typeof rawArgs === "string") {
      query = rawArgs.trim();
    }
  }

  if (!query && m) {
    const body =
      m.message?.conversation ||
      m.message?.extendedTextMessage?.text ||
      m.body ||
      "";
    query = String(body).replace(/^[./!#]?play\b/i, "").trim();
  }

  const chatId = m?.key?.remoteJid || m?.chat || m?.from || "";
  return { sock, chatId, quotedMsg: m, query };
}

export default {
  name: "play",
  category: "music",
  description:
    "Searches licensed and open-permission music catalogues, displays a track info card, and sends the audio file.",
  aliases: ["song", "music"],
  usage: ".play <song name or artist name>",

  async run(...invocationArgs) {
    const { sock, chatId, quotedMsg, query } = parseInvocation(...invocationArgs);

    if (!sock || !chatId) {
      throw new Error("Missing Baileys socket instance or target chat JID.");
    }

    const sendReply = async (content) => {
      return sock.sendMessage(chatId, content, quotedMsg ? { quoted: quotedMsg } : undefined);
    };

    if (!query) {
      await sendReply({
        text: [
          `❌ *Please provide a song or artist name.*`,
          `Usage: *${this.usage}*`,
          `Example: *.play Alan Walker* or *.play Fade*`
        ].join("\n")
      });
      return;
    }

    const jamendoClientId = (process.env.JAMENDO_CLIENT_ID || "").trim();
    const audiusApiKey = (process.env.AUDIUS_API_KEY || "").trim();
    const maxMb = Number(process.env.PLAY_MAX_FILE_MB);
    const maxBytes =
      Number.isFinite(maxMb) && maxMb > 0
        ? Math.floor(maxMb * 1024 * 1024)
        : DEFAULT_MAX_BYTES;
    const timeoutMs =
      Number(process.env.PLAY_TIMEOUT_MS) > 0
        ? Number(process.env.PLAY_TIMEOUT_MS)
        : DEFAULT_TIMEOUT_MS;

    if (!jamendoClientId && !audiusApiKey) {
      // Audius read/stream works without a key, while Jamendo requires JAMENDO_CLIENT_ID.
      // Proceed with Audius and warn only if both return empty.
    }

    let statusMsg = null;
    try {
      statusMsg = await sendReply({
        text: `🔍 Searching licensed music catalogues for *"${query}"*...`
      });
    } catch {
      // Non-fatal if status message cannot be sent
    }

    const [jamendoTracks, audiusTracks] = await Promise.all([
      searchJamendo(query, jamendoClientId, timeoutMs),
      searchAudius(query, audiusApiKey, timeoutMs)
    ]);

    const combinedCandidates = [...jamendoTracks, ...audiusTracks]
      .map((track) => ({
        ...track,
        confidence: scoreMatch(query, track)
      }))
      .sort((a, b) => b.confidence - a.confidence);

    if (combinedCandidates.length === 0) {
      await sendReply({
        text: [
          `⚠️ *No downloadable or licensed track found for "${query}".*`,
          `• Tip: Set *JAMENDO_CLIENT_ID* in Heroku Config Vars for broader Creative Commons track coverage.`,
          `• No unrelated tracks were sent.`
        ].join("\n")
      });
      return;
    }

    const bestMatch = combinedCandidates[0];
    const alternatives = combinedCandidates.slice(1, 5);

    if (bestMatch.confidence < MIN_CONFIDENCE_SCORE) {
      const altLines = alternatives.map(
        (item, idx) =>
          `${idx + 1}. *${item.title}* — ${item.artist} (${formatDuration(item.durationSec)}) [${item.source}]`
      );

      await sendReply({
        text: [
          `⚠️ *No confident match found for "${query}".*`,
          `To avoid sending an unrelated song, I did not auto-download a low-confidence result.`,
          ``,
          altLines.length > 0 ? `*Closest Alternative Matches:*` : `*No close alternatives available.*`,
          ...altLines,
          ``,
          `Try running *.play <exact song title>* or *.play <artist name>*.`
        ].join("\n")
      });
      return;
    }

    const durationFormatted = formatDuration(bestMatch.durationSec);

    // Step 1: Send the logo card first
    const pendingCard = buildInfoCard({
      requestedQuery: query,
      actualTitle: bestMatch.title,
      artistName: bestMatch.artist,
      duration: durationFormatted,
      status: "⏳ Downloading permitted audio...",
      source: bestMatch.source,
      licence: bestMatch.licence
    });

    await sendReply({
      image: { url: LOGO_URL },
      caption: pendingCard
    });

    // Step 2: Download and send the actual audio file
    try {
      const { buffer, size } = await downloadAudioWithLimit(
        bestMatch.downloadUrl,
        maxBytes,
        timeoutMs
      );

      const safeFileName = `${bestMatch.artist} - ${bestMatch.title}`
        .replace(/[\\/:*?"<>|]/g, "")
        .trim()
        .slice(0, 80) || "track";

      await sock.sendMessage(
        chatId,
        {
          audio: buffer,
          mimetype: bestMatch.mimetype,
          fileName: `${safeFileName}.${bestMatch.fileExt}`,
          ptt: false
        },
        quotedMsg ? { quoted: quotedMsg } : undefined
      );

      if (statusMsg?.key) {
        try {
          await sock.sendMessage(chatId, {
            text: `✅ *Sent:* *${bestMatch.title}* — *${bestMatch.artist}* (${formatSizeMB(size)})`
          });
        } catch {
          // Ignore optional confirmation failure
        }
      }
    } catch (downloadErr) {
      const failedCard = buildInfoCard({
        requestedQuery: query,
        actualTitle: bestMatch.title,
        artistName: bestMatch.artist,
        duration: durationFormatted,
        status: `❌ Download failed (${downloadErr.message})`,
        source: bestMatch.source,
        licence: bestMatch.licence
      });

      await sendReply({
        text: failedCard
      });
    }
  }
};
        
