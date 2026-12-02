import { resolveVideo, downloadVideo } from './yt.js';
import { job, credit } from './media.js';

export default {
  name: 'ytv',
  category: 'Download',
  description: 'YouTube link/name to video',
  usage: '.ytv <link or name>',
  async run(ctx) {
    if (!ctx.text) return ctx.reply('🎬 Usage: *.ytv <YouTube link or name>*');
    await job(ctx, async () => {
      const v = await resolveVideo(ctx.text);
      const { buffer, title } = await downloadVideo(v.url, v);
      await ctx.sock.sendMessage(
        ctx.jid,
        { video: buffer, mimetype: 'video/mp4', caption: `🎬 ${title || v.title}${credit(ctx)}` },
        { quoted: ctx.msg },
      );
    });
  },
};
