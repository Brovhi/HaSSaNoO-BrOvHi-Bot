// .ttmp3 <TikTok link> — downloads the sound of a TikTok as an audio file.
// Add the word "me" at the end to get it privately in your own chat.
import * as media from './media.js';

const { job, findUrl, fetchBuffer } = media;
const credit = (ctx) => (typeof media.credit === 'function' ? media.credit(ctx) : '');
const RE = /https?:\/\/(?:[a-z]+\.)?tiktok\.com\/[^\s]+/i;

async function tiktokAudio(url) {
  const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(30_000) });
  const json = await res.json();
  if (json.code !== 0 || !json.data) throw new Error(json.msg || 'Could not read this TikTok link.');
  const d = json.data;
  const link = d.music || d.music_info?.play;
  if (!link) throw new Error('This TikTok has no downloadable sound.');
  return {
    url: link.startsWith('http') ? link : `https://www.tikwm.com${link}`,
    title: d.music_info?.title || d.title || 'TikTok sound',
    author: d.music_info?.author || d.author?.nickname || '',
  };
}

export default {
  name: 'ttmp3',
  aliases: ['tta', 'tiktokaudio'],
  category: 'Download',
  description: 'Download the audio of a TikTok',
  usage: '.ttmp3 <TikTok link>  (add "me" to get it privately)',

  async run(ctx) {
    const url = findUrl(ctx, RE);
    if (!url) return ctx.reply('🎧 Usage: *.ttmp3 <TikTok link>*');

    await job(ctx, async () => {
      const a = await tiktokAudio(url);
      const buffer = await fetchBuffer(a.url, 25 * 1024 * 1024);
      const dest = typeof media.destFor === 'function' ? media.destFor(ctx) : ctx.jid;
      const opts = dest === ctx.jid ? { quoted: ctx.msg } : {};
      const fileName = `${a.author ? a.author + ' - ' : ''}${a.title}.mp3`.replace(/[\\/:*?"<>|]/g, '').slice(0, 100);

      await ctx.sock.sendMessage(dest, { text: `🎵 *${a.title}*${a.author ? `\n👤 ${a.author}` : ''}${credit(ctx)}` }, opts);
      await ctx.sock.sendMessage(dest, { audio: buffer, mimetype: 'audio/mpeg', fileName }, opts);
    });
  },
};
              
