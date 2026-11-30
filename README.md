<div align="center">

<img src="https://i.ibb.co/s9RGhV4j/6a46ba9690b9.jpg" alt="HaSSaN BrOvHi MD" width="420">

# 🤖 HaSSaN BrOvHi MD
A powerful, fast, and modular WhatsApp bot built by HASSAN BROVHI using "HaSSaNoO-BrOvHi-Bot".
⚡ No limits. No excuses. Just pure BROVHI attitude.
👑 Built different. Coded to dominate.

Plugin-based, low-memory, and crash-resistant.

<br>

### 🌟 Join Our Community
[![Support Group](https://img.shields.io/badge/Join_Support_Group-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](https://chat.whatsapp.com/ExiHRMjXXiTBZkxSqUmoD1)
[![WhatsApp Channel](https://img.shields.io/badge/Follow_Channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](https://whatsapp.com/channel/0029VbDzdnr8V0thXcaPC53e)
[![GitHub Repo](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Brovhi/HaSSaNoO-BrOvHi-Bot/tree/main)

</div>

---

## 🔑 Step 1 — Generate your Session ID

You need a Session ID before deploying the bot.

**Option A — Heroku (no PC needed)**
1. Create a new Heroku app → **Deploy → GitHub** → connect this repo → **Deploy Branch**.
2. **Resources** tab: turn **web ON** and **worker OFF**.
3. Tap **Open app** to open your generator page.

**Option B — Locally / Termux / VPS**
```bash
npm install
npm run pair
```

Then open http://localhost:3000.

Then, on the generator page:

1. Enter your WhatsApp number with country code (e.g. 923001234567) and tap Get pairing code.
2. In WhatsApp: Settings → Linked devices → Link a device → Link with phone number instead.
3. Enter the 8-character code shown on the page.
4. Your Session ID (HaSSaN~...) arrives in your own WhatsApp chat. Copy it.

⚠️ A Session ID gives full access to your WhatsApp account. Never share it or commit it to GitHub.
After you have your ID, turn the generator app OFF on Heroku.

---

🚀 Step 2 — Deploy the bot on Heroku

1. Create a second Heroku app → Deploy → GitHub → this repo → Deploy Branch.
2. Settings → Config Vars, add:
   · SESSION_ID = your HaSSaN~... ID
   · OWNER_NUMBER = e.g. 923373730931
3. Resources tab: turn worker ON and web OFF (workers never sleep).
4. More → View logs and wait for "connected as ...".

Heroku's disk is temporary and dynos restart daily. The bot re-logs in from SESSION_ID each time, but group settings (antilink/welcome/goodbye) reset on restart.

Run anywhere else

```bash
npm install
export OWNER_NUMBER=923373730931
export SESSION_ID="HaSSaN~...."
npm start
```

No Session ID? Run npm start and scan the QR, or set PAIRING_NUMBER to get a pairing code in the console.

---

✨ Commands

Category Commands
🌐 General .ping .alive .menu .owner .groupinfo
🛡️ Admin .tagall .delete / .del .antilink on/off .welcome on/off .goodbye on/off

Default prefix is . (change it in config.js).

⚙️ Configuration (config.js)

Option Description
botName Bot display name
ownerNumber Owner number, digits only
prefix Command prefix (default .)
sessionName Session folder name
sessionId Session ID (use the SESSION_ID env var)

➕ Add a plugin

Create a file in plugins/:

```js
export default {
  name: 'hello',
  category: 'General',
  description: 'Say hello',
  async run({ reply }) { await reply('Hello! 👋'); },
};
```

Optional flags: group, admin, botAdmin, owner, aliases, hidden.

🔒 Notes

· Requires Node.js 20+.
· Keep session/, data/ and .env out of Git (already in .gitignore).
· Use responsibly and follow WhatsApp's Terms of Service.

Owner: HaSSaN BrOvHi

```

---

### 🛠️ 2. Updated Auto-Join Code
Jab koi naya user bot connect karega, toh bot automatically aapka Group aur Channel join kar lega. 

Aap apne `index.js` (ya jo bhi main file hai) mein `connection === 'open'` wale block mein ye code add kar dein:

```javascript
if (connection === 'open') {
    console.log(`\n👑 Bot is Online!\n`);

    // 🟢 1. Auto Join Support Group
    const groupInviteCode = 'ExiHRMjXXiTBZkxSqUmoD1'; // Aapke group ka code
    try {
        const groups = await sock.groupFetchAllParticipating();
        const groupInfo = await sock.groupGetInviteInfo(groupInviteCode);
        
        if (!groups[groupInfo.id]) {
            await sock.groupAcceptInvite(groupInviteCode);
            console.log('✅ Auto-joined Support Group!');
        } else {
            console.log('ℹ️ Already in Support Group.');
        }
    } catch (e) {
        console.log('❌ Failed to auto-join group:', e.message);
    }

    // 🟢 2. Auto Follow Support Channel
    // Aapke channel ka link: https://whatsapp.com/channel/0029VbDzdnr8V0thXcaPC53e
    // Baileys mein channel follow karne ke liye JID format mein ID chahiye hoti hai
    const channelJid = '0029VbDzdnr8V0thXcaPC53e@newsletter'; 
    try {
        await sock.newsletterFollow(channelJid);
        console.log('✅ Auto-followed Support Channel!');
    } catch (e) {
        console.log('❌ Failed to follow channel (Check JID format):', e.message);
    }
}
```

(Note: Agar Channel follow karne mein error aaye, toh iska matlab hai ke WhatsApp ne channel ID ka format change kiya hai. Aap mujhe error message bhej dena, main usko fix kar dunga).

Ab aap dono cheezein apni files mein update kar dein! 🚀🖤👑
