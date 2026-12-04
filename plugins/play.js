// .play <song name or artist> — finds the real song on YouTube and sends it as audio.
// It ranks the results so official songs beat covers, remixes, slowed versions, live clips etc.
import ytSearch from 'yt-search';
import { resolveVideo, downloadAudio } from './yt.js';
import { job, credit } from './media.js';

// Banner used when a video has no thumbnail. Override with the MENU_IMAGE config var.
const LOGO_URL = process.env.MENU_IMAGE ?? 'https://i.ibb.co/s9RGhV4j/6a46ba9690b9.jpg';
const MAX_SECONDS = 20 * 60;

// Versions people usually do NOT want unless they ask for them in the request.
const UNWANTED = [
  'cover', 'remix', 'live', 'karaoke', 'reaction', 'slowed', 'reverb', 'sped up', 'speed up',
  'nightcore', '8d', 'instrumental', 'tutorial', 'lesson', 'mashup', 'acoustic', 'type beat',
  'piano version', 'bass boosted', 'lofi', 'lo fi', 'parody', 'shorts',
];

// Sound-effect versions: if the request asks for ANY of these (e.g. "slowed"), none of them count against a video.
const EFFECTS = ['slowed', 'reverb', 'sped up', 'speed up', 'nightcore', '8d', 'bass boosted', 'lofi', 'lo fi'];

const norm = (s = '') => String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

/** Picks the video that best matches the request (title/artist words, official uploads, no covers). */
function pickBest(query, videos) {
  const q = norm(query);
  const tokens = q.split(' ').filter(Boolean);
  const wantsEffect = EFFECTS.some((w) => q.includes(w));
  let pool = videos.filter((v) => v.seconds >= 60 && v.seconds <= 15 * 60); // songs, not 3-hour mixes or clips
  if (!pool.length) pool = videos;

  return pool
    .map((v, i) => {
      const title = norm(v.title);
      const channel = norm(v.author?.name || '');
      const hay = `${title} ${channel}`;
      let score = (tokens.filter((t) => hay.includes(t)).length / Math.max(1, tokens.length)) * 4; // how many request words match
      for (const bad of UNWANTED) {                                                                  // covers, remixes, slowed...
        if (!title.includes(bad) || q.includes(bad)) continue;
        if (wantsEffect && EFFECTS.includes(bad)) continue;
        score -= 2;
      }
      if (/\bofficial\b/.test(title)) score += 0.6;
      if (/\baudio\b/.test(title)) score += 0.4;
      if (/ topic$/.test(channel) || /vevo/.test(channel)) score += 0.8;                             // artist's own uploads
      score -= i * 0.15;                                                                             // keep YouTube's own order as a tie-breaker
      return { v, score };
    })
    .sort((a, b) => b.score - a.score)[0].v;
}

async function findSong(query) {
  try {
    const found = (await ytSearch(query)).videos?.slice(0, 12) || [];
    if (found.length) {
      const v = pickBest(query, found);
      return {
        url: v.url, title: v.title, seconds: v.seconds, duration: v.timestamp,
        author: v.author?.name, thumbnail: v.thumbnail,
      };
    }
  } catch (e) {
    console.error('[play] search failed, trying backup search:', String(e?.message).slice(0, 80));
  }
  return resolveVideo(query); // YouTube Data API backup (needs YT_API_KEY), or a clear error
}

export default {
  name: 'play',
  aliases: ['song', 'music'],
  category: 'Download',
  description: 'Search a song and send the audio',
  usage: '.play <song name or artist>',

  async run(ctx) {
    const query = ctx.text.trim();
    if (!query) {
      return ctx.reply('🎵 Usage: *.play <song name or artist>*\nExample: *.play Alan Walker Faded*');
    }

    await job(ctx, async () => {
      const v = await findSong(query);
      if (v.seconds > MAX_SECONDS) throw new Error('That video is too long (max 20 minutes).');

      const card =
        `╔══════════════════════════════╗\n` +
        `   🎵 *${ctx.config.botName} — MUSIC*\n` +
        `╚══════════════════════════════╝\n\n` +
        `• *Requested:* ${query}\n` +
        `• *Found:* ${v.title}\n` +
        `• *Channel:* ${v.author || 'Unknown'}\n` +
        `• *Duration:* ${v.duration || (v.seconds ? `${Math.floor(v.seconds / 60)}:${String(v.seconds % 60).padStart(2, '0')}` : 'Unknown')}\n` +
        `• *Source:* YouTube` +
        credit(ctx);

      const image = v.thumbnail || LOGO_URL;
      try {
        if (!image) throw new Error('no image');
        await ctx.sock.sendMessage(ctx.jid, { image: { url: image }, caption: card }, { quoted: ctx.msg });
      } catch {
        await ctx.reply(card); // image blocked/unavailable: the text card is enough
      }

      const { buffer, isM4a, mimetype } = await downloadAudio(v.url, v);
      const fileName = `${v.title}.${isM4a ? 'm4a' : 'webm'}`.replace(/[\\/:*?"<>|]/g, '');
      await ctx.sock.sendMessage(
        ctx.jid,
        isM4a ? { audio: buffer, mimetype } : { document: buffer, mimetype, fileName },
        { quoted: ctx.msg },
      );
    });
  },
};
    
