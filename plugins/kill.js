export default {
  name: 'kill',
  category: 'FUN',

  async run(ctx) {
    const target = ctx.text?.trim() || 'the imaginary opponent';

    return ctx.reply(
      `🎮 *GAME OVER!*\n\n${target} has been eliminated from this imaginary game! 😂`
    );
  }
};
