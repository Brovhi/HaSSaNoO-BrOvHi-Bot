export default {
  name: 'kiss',
  category: 'FUN',

  async run(ctx) {
    const target = ctx.text?.trim() || 'everyone';

    return ctx.reply(
      `💋 *Virtual Kiss!*\n\n${target} received a sweet virtual kiss! 🌸`
    );
  }
};
