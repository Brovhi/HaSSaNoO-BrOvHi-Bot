🤖 HaSSaN BrOvHi MD

<div align="center"><img src="https://i.ibb.co/kVSm2NnX/jawadmd.jpg" alt="HaSSaN BrOvHi MD" width="420">👑 HaSSaN BrOvHi MD

A powerful, fast, and modular WhatsApp bot built by HASSAN BROVHI using Baileys v7.

⚡ No limits. No excuses. Just pure BROVHI attitude.

👑 Built Different. Coded to Dominate.

Plugin-Based • Low-Memory • Modular Architecture

---

🌟 JOIN THE BROVHI EMPIRE

""Support Group" (https://img.shields.io/badge/WhatsApp-Support_Group-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)" (https://chat.whatsapp.com/ExiHRMjXXiTBZkxSqUmoD1)

""WhatsApp Channel" (https://img.shields.io/badge/WhatsApp-Official_Channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)" (https://whatsapp.com/channel/0029VbDzdnr8V0thXcaPC53e)

""GitHub" (https://img.shields.io/badge/GitHub-Source_Code-181717?style=for-the-badge&logo=github&logoColor=white)" (https://github.com/Brovhi/HaSSaNoO-BrOvHi-Bot/tree/main)

</div>---

✨ FEATURES

- 🤖 WhatsApp automation powered by Baileys v7
- ⚡ Fast and modular architecture
- 🔌 Plugin-based command system
- 💾 Low-memory design
- 🛡️ Group administration tools
- 👋 Welcome and goodbye messages
- 🔗 Anti-link protection
- 🚀 Heroku deployment support
- ⚙️ Customizable bot settings

---

🔑 STEP 1 — GENERATE YOUR SESSION ID

A Session ID is required to connect your WhatsApp account.

OPTION A — HEROKU (NO PC REQUIRED)

1. Create a new Heroku app.
2. Go to Deploy → GitHub.
3. Connect your GitHub repository.
4. Deploy the "main" branch.
5. Open the Resources tab.
6. Enable "web" and disable "worker".
7. Open your app using Open App.

OPTION B — TERMUX / VPS / LOCAL

npm install
npm run pair

Open:

http://localhost:3000

📱 LINK YOUR WHATSAPP

1. Enter your WhatsApp number with country code.
2. Tap Get Pairing Code.
3. Open WhatsApp → Settings → Linked Devices.
4. Select Link a Device.
5. Choose Link with phone number instead.
6. Enter the 8-character pairing code.

Your Session ID ("HaSSaN~...") will arrive in your own WhatsApp chat.

⚠️ Never share your Session ID or upload it to GitHub.

---

🚀 STEP 2 — DEPLOY ON HEROKU

1. Create a second Heroku app.
2. Go to Deploy → GitHub.
3. Connect the same repository.
4. Deploy the "main" branch.
5. Open Settings → Config Vars.
6. Add these variables:

KEY| VALUE
"SESSION_ID"| Your Session ID
"OWNER_NUMBER"| Your WhatsApp number

Example:

OWNER_NUMBER=923373730931
SESSION_ID=HaSSaN~YOUR_SESSION_ID

Enable the "worker" process and disable "web" for the bot process.

Open More → View Logs and check the connection status.

Note: Heroku's filesystem is temporary. Locally stored group settings may reset after restarts.

---

💻 RUN ANYWHERE ELSE

npm install

export OWNER_NUMBER=923373730931
export SESSION_ID="HaSSaN~YOUR_SESSION_ID"

npm start

Without a Session ID, run "npm start" and scan the QR code, or configure "PAIRING_NUMBER" for pairing.

---

⚡ AVAILABLE COMMANDS

CATEGORY| COMMANDS
🌐 General| ".ping" ".alive" ".menu" ".owner" ".groupinfo"
🛡️ Admin| ".tagall" ".delete" ".del"
🔗 Protection| ".antilink on/off"
👋 Greetings| ".welcome on/off" ".goodbye on/off"

Default Prefix: "."

Change it in "config.js".

---

⚙️ CONFIGURATION

OPTION| DESCRIPTION
"botName"| Bot display name
"ownerNumber"| Owner's WhatsApp number
"prefix"| Command prefix
"sessionName"| Session folder name
"sessionId"| WhatsApp Session ID

---

🔌 ADD CUSTOM PLUGINS

Create a JavaScript file inside "plugins/".

Example: "plugins/hello.js"

export default {
  name: 'hello',
  category: 'General',
  description: 'Say hello',

  async run({ reply }) {
    await reply('Hello! 👋 Welcome to BROVHI BOT.');
  },
};

Optional flags:

"group", "admin", "botAdmin", "owner", "aliases", "hidden".

---

🔒 SECURITY NOTES

- Requires Node.js 20 or newer.
- Never share your WhatsApp Session ID.
- Keep "session/", "data/", and ".env" out of Git.
- Keep private credentials out of public repositories.
- Use responsibly and follow WhatsApp's Terms of Service.

---

<div align="center">👑 HASSAN BROVHI

THE CREATOR BEHIND BROVHI MD

⚡ Built Different. Coded to Dominate.

💜 Thanks for supporting BROVHI MD!

⭐ Star the repository if you like the project.

JOIN • SUPPORT • SHARE

</div>
