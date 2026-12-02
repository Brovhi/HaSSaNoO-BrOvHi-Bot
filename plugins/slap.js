export default {
  name: 'slap',
  category: 'FUN',

  async run(ctx) {
    const target = ctx.text?.trim() || 'everyone';

    return ctx.reply(
      `👋 *Cartoon Slap!*\n\n${target} got a harmless cartoon-style bonk! 😂`
    );
  }
};
