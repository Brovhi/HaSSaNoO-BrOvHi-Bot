<div align="center">

<img src="https://i.ibb.co/kVSm2NnX/jawadmd.jpg" alt="HaSSaN BrOvHi MD" width="450" style="border-radius: 20px; box-shadow: 0 4px 8px rgba(0,0,0,0.5);">

<h1>👑 HaSSaN BrOvHi MD</h1>

<p><b>A powerful, fast, and modular WhatsApp bot built by HASSAN BROVHI using Baileys v7.</b></p>

<p><i>⚡ No limits. No excuses. Just pure BROVHI attitude.</i><br>
<b>👑 Built Different. Coded to Dominate.</b></p>

<p>
  <b>Plugin-Based</b> • <b>Low-Memory</b> • <b>Modular Architecture</b>
</p>

<!-- Badges -->
<a href="https://chat.whatsapp.com/ExiHRMjXXiTBZkxSqUmoD1">
  <img src="https://img.shields.io/badge/WhatsApp-Support_Group-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Support Group">
</a>
<a href="https://whatsapp.com/channel/0029VbDzdnr8V0thXcaPC53e">
  <img src="https://img.shields.io/badge/WhatsApp-Official_Channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="WhatsApp Channel">
</a>
<a href="https://github.com/Brovhi/HaSSaNoO-BrOvHi-Bot/tree/main">
  <img src="https://img.shields.io/badge/GitHub-Source_Code-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub">
</a>
</p>

</div>

---

## 🌟 JOIN THE BROVHI EMPIRE
Welcome to the ultimate WhatsApp automation experience. Whether you are deploying on a VPS, Heroku, or Termux, **HaSSaN BrOvHi MD** is built to deliver unmatched speed and reliability.

---

## ✨ FEATURES

- 🤖 **WhatsApp Automation** powered by the latest Baileys v7
- ⚡ **Fast & Modular** architecture for seamless performance
- 🔌 **Plugin-Based** command system (Easy to add your own)
- 💾 **Low-Memory Design** optimized for all devices
- 🛡️ **Group Administration** tools (Kick, Promote, Demote, Tagall)
- 👋 **Custom Greetings** (Welcome & Goodbye messages)
- 🔗 **Anti-Link Protection** to keep your groups safe
- 🚀 **Heroku & Termux** deployment support
- ⚙️ **Fully Customizable** bot settings via `config.js`

---

## 🔑 STEP 1 — GENERATE YOUR SESSION ID

A **Session ID** is required to connect your WhatsApp account. You have two options:

<details>
<summary><b>🟢 OPTION A — HEROKU (No PC Required)</b></summary>

1. Create a new Heroku app.
2. Go to **Deploy** → **GitHub**.
3. Connect your GitHub repository.
4. Deploy the `main` branch.
5. Open the **Resources** tab.
6. Enable `web` and disable `worker`.
7. Click **Open App**.
</details>

<details>
<summary><b>💻 OPTION B — TERMUX / VPS / LOCAL</b></summary>

```bash
npm install
npm run pair
```

Open your browser and go to: http://localhost:3000

</details>

📱 LINK YOUR WHATSAPP

1. Enter your WhatsApp number with country code.
2. Tap Get Pairing Code.
3. Open WhatsApp → Settings → Linked Devices.
4. Select Link a Device.
5. Choose Link with phone number instead.
6. Enter the 8-character pairing code.

Your Session ID (HaSSaN~...) will arrive in your own WhatsApp chat.
⚠️ Never share your Session ID or upload it to GitHub.

---

🚀 STEP 2 — DEPLOY ON HEROKU

1. Create a second Heroku app.
2. Go to Deploy → GitHub.
3. Connect the same repository and deploy the main branch.
4. Open Settings → Config Vars.
5. Add these variables:

KEY VALUE
SESSION_ID Your Session ID (HaSSaN~...)
OWNER_NUMBER Your WhatsApp number (e.g., 923373730931)

6. Go to Resources and enable the worker process (disable web for the bot process).
7. Open More → View Logs and check the connection status.

Note: Heroku's filesystem is temporary. Locally stored group settings may reset after restarts.

---

💻 RUN ANYWHERE ELSE (VPS / LOCAL)

```bash
npm install

export OWNER_NUMBER=923373730931
export SESSION_ID="HaSSaN~YOUR_SESSION_ID"

npm start
```

Without a Session ID, run npm start and scan the QR code, or configure PAIRING_NUMBER for pairing.

---

⚡ AVAILABLE COMMANDS

CATEGORY COMMANDS
🌐 General .ping .alive .menu .owner .groupinfo
🛡️ Admin .tagall .delete .del .kick .promote
🔗 Protection .antilink on/off
👋 Greetings .welcome on/off .goodbye on/off
📥 Downloader .ig .tt .fb .ytv .play
🎨 Tools .sticker .tts .toaudio .tourl .define .trt .lyrics

Default Prefix: . (Can be changed in config.js or via .prefix)

---

⚙️ CONFIGURATION

OPTION DESCRIPTION
botName Bot display name
ownerNumber Owner's WhatsApp number
prefix Command prefix
sessionName Session folder name
sessionId WhatsApp Session ID

---

🔌 ADD CUSTOM PLUGINS

Create a JavaScript file inside the plugins/ folder.

Example: plugins/hello.js

```javascript
export default {
  name: 'hello',
  category: 'General',
  description: 'Say hello',

  async run({ reply }) {
    await reply('Hello! 👋 Welcome to BROVHI BOT.');
  },
};
```

Optional flags: group, admin, botAdmin, owner, aliases, hidden.

---

🔒 SECURITY NOTES

· Requires Node.js 20 or newer.
· NEVER share your WhatsApp Session ID.
· Keep session/, data/, and .env out of Git.
· Keep private credentials out of public repositories.
· Use responsibly and follow WhatsApp's Terms of Service.

---

<div align="center">

👑 HASSAN BROVHI

THE CREATOR BEHIND BROVHI MD

<i>⚡ Built Different. Coded to Dominate.</i>

💜 Thanks for supporting BROVHI MD!
⭐ Star the repository if you like the project.

JOIN • SUPPORT • SHARE

</div>
```
