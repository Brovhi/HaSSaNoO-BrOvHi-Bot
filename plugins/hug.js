export default {
  name: 'hug',
  category: 'FUN',

  async run(ctx) {
    const target = ctx.text?.trim() || 'everyone';

    return ctx.reply(
      `🤗 *Big Virtual Hug!*\n\nSending a warm hug to ${target}! 💗`
    );
  }
};
