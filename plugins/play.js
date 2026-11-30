// plugins/play.js
module.exports = {
  name: "play",
  description: "Send an audio track from a direct URL",

  async execute(sock, message, args) {
    const jid = message.key.remoteJid;
    const query = args.join(" ").trim();

    if (!query) {
      return sock.sendMessage(jid, {
        text: "🎵 Usage: !play <direct-audio-URL>\n— HaSSaN BrOvHi"
      }, { quoted: message });
    }

    try {
      const url = new URL(query);

      if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error("Invalid URL");
      }

      await sock.sendMessage(jid, {
        audio: { url: url.toString() },
        mimetype: "audio/mpeg",
        ptt: false,
        caption: "🎶 Downloaded by HaSSaN BrOvHi"
      }, { quoted: message });
    } catch {
      await sock.sendMessage(jid, {
        text: "❌ Please provide a valid direct audio URL.\n— HaSSaN BrOvHi"
      }, { quoted: message });
    }
  }
};
