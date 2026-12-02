import { resolveVideo, downloadAudio } from './yt.js';
import { job } from './media.js';

export default {
  name: 'yta',
  category: 'Download',
  description: 'YouTube link/name to audio',
  usage: '.yta <link or name>',
  async run(ctx) {
    const q = ctx.text || (ctx.quoted?.message ? ctx.quoted.message?.conversation : '');
    if (!q) return ctx.reply('🎧 Usage: *.yta <YouTube link or name>*');
    await job(ctx, async () => {
      const v = await resolveVideo(q);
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
