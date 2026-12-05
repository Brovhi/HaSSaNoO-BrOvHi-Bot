<div align="center">

<img src="https://i.ibb.co/s9RGhV4j/6a46ba9690b9.jpg" alt="HaSSaN BrOvHi MD" width="720">

# HASSAN BROVHI MD

</div>

---

[![PAIR CODE](https://img.shields.io/badge/PAIR%20CODE-7C3AED?style=for-the-badge&logo=whatsapp&logoColor=white)](https://hassan-brovhi-pair.onrender.com)
[![SCAN QR](https://img.shields.io/badge/SCAN%20QR-0F172A?style=for-the-badge)](https://hassan-brovhi-pair.onrender.com/qr)

[![DEPLOY HASSAN BROVHI MD](https://img.shields.io/badge/DEPLOY%20HASSAN%20BROVHI%20MD-C9A227?style=for-the-badge&logo=heroku&logoColor=white)](https://heroku.com/deploy?template=https://github.com/Brovhi/HaSSaNoO-BrOvHi-Bot)

[![DOWNLOAD ZIP](https://img.shields.io/badge/DOWNLOAD%20ZIP-5B21B6?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Brovhi/HaSSaNoO-BrOvHi-Bot/archive/refs/heads/main.zip)

[![FORK REPOSITORY](https://img.shields.io/badge/FORK%20REPOSITORY-374151?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Brovhi/HaSSaNoO-BrOvHi-Bot/fork)

Pair your device, then add the `SESSION_ID` sent to your WhatsApp as a private hosting environment variable. **Never post or commit your session.**

## Quick start

1. Tap **PAIR CODE** (or **SCAN QR**) above and link your WhatsApp. Your **Session ID** arrives in your own chat ("Message yourself").
2. Deploy the bot (Heroku button above, a hosting panel, or manual launch below).
3. Set these variables on your host:
   - `SESSION_ID` — the ID you received
   - `OWNER_NUMBER` — your number with country code, digits only

You can also get a Session ID from inside WhatsApp: send `.pair <your number>` to a running bot.

## Manual launch

```bash
git clone https://github.com/Brovhi/HaSSaNoO-BrOvHi-Bot.git
cd HaSSaNoO-BrOvHi-Bot
npm install
cp .env.example .env     # then edit .env and add your values
npm start
```

Requires **Node.js 20 or newer**.

## Commands

Default prefix: `.`  — send `.menu` for the live list.

| Category | Commands |
|---|---|
| 🌐 General | `.menu` `.ping` `.alive` `.owner` `.groupinfo` `.support` `.pair` |
| 📥 Download | `.play` `.ytplay` `.yta` `.ytv` `.tt` `.ig` `.fb` |
| 🎨 Tools | `.sticker` `.circle` `.take` `.vv` |
| 🤖 AI | `.sunana` |
| 🛡️ Admin | `.tagall` `.delete` `.antilink` `.welcome` `.goodbye` |
| 👑 Owner | `.mode` `.sudo` `.diag` |

## Variables

| Name | What it does |
|---|---|
| `SESSION_ID` | Your WhatsApp login (from Pair Code / Scan QR) |
| `OWNER_NUMBER` | Owner number, digits only |
| `MODE` | `public` or `private` |
| `SUDO` | Extra owners, comma separated |
| `PAIRING_NUMBER` | First login by console pairing code |
| `GEMINI_API_KEY` | Enables Sunana AI chat and voice |
| `SUNANA_DM` | `on` keeps Sunana on in private chats |
| `JAMENDO_CLIENT_ID` | Enables `.play` (Jamendo music) |
| `YT_API_KEY` | Optional backup search for `.ytplay` |

## Hosting the Pair Code website

The **PAIR CODE** and **SCAN QR** buttons open a small website that runs separately from the bot (`pair/server.js`).
Host your own copy in one tap, free, no card needed:

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Brovhi/HaSSaNoO-BrOvHi-Bot)

Sign in with GitHub, tap **Apply**, and wait until it says **Live**. The site then opens at `https://hassan-brovhi-pair.onrender.com`
(if Render gives your copy a different address, put that address in the two buttons at the top of this README).
The free plan sleeps when nobody visits, so the first visit can take about a minute to wake up.

## Security

- Your Session ID gives full access to your WhatsApp. Keep it private and store it only as a hidden environment variable.
- Do not commit `.env`, the `session/` folder or the `data/` folder (already in `.gitignore`).
- Use responsibly and follow WhatsApp's Terms of Service.

**Owner:** HaSSaN BrOvHi
