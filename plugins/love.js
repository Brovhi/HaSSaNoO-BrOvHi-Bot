export default {
  name: 'love',
  category: 'FUN',

  async run(ctx) {
    const target = ctx.text?.trim() || 'everyone';

    return ctx.reply(
      `❤️ *Spread Love!*\n\n${target} deserves kindness, happiness and good vibes! 🌹`
    );
  }
};
