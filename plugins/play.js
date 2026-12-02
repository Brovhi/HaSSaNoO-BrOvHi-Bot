import { resolveVideo, downloadAudio } from './yt.js';
import { job, credit } from './media.js';

export default {
  name: 'play',
  category: 'Download',
  description: 'Search YouTube and send the song',
  usage: '.play <song name>',
  async run(ctx) {
    if (!ctx.text) return ctx.reply('🎵 Usage: *.play <song name>*');
    await job(ctx, async () => {
      const v = await resolveVideo(ctx.text);
      if (v.seconds > 20 * 60) throw new Error('Video is too long (max 20 minutes).');
      const info = `🎵 *${v.title}*\n👤 ${v.author || ''}\n⏱️ ${v.duration || v.seconds + 's'}`;
      if (v.thumbnail) await ctx.sock.sendMessage(ctx.jid, { image: { url: v.thumbnail }, caption: info + credit(ctx) }, { quoted: ctx.msg });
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
