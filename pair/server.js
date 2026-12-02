const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="#080d12">
<title>Hassan Brovhi | Session Generator</title>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 22px;
  font-family: 'Segoe UI', Arial, sans-serif;
  color: #fff;
  background:
    radial-gradient(circle at 20% 20%, #063d35 0, transparent 35%),
    radial-gradient(circle at 85% 80%, #123c52 0, transparent 35%),
    #080d12;
}

.card {
  width: 100%;
  max-width: 430px;
  padding: 32px 25px;
  text-align: center;
  border: 1px solid #ffffff20;
  border-radius: 25px;
  background: #111a22dd;
  backdrop-filter: blur(18px);
  box-shadow: 0 20px 70px #0009;
  animation: appear .7s ease;
}

@keyframes appear {
  from {
    opacity: 0;
    transform: translateY(25px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.logo {
  width: 85px;
  height: 85px;
  margin: 0 auto 18px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: 35px;
  font-weight: 900;
  color: #06120f;
  background: linear-gradient(135deg, #00ffa3, #00b8ff);
  box-shadow: 0 0 35px #00ffa344;
}

h1 {
  font-size: 27px;
  font-weight: 800;
  letter-spacing: 1px;
}

h1 span {
  color: #00ffa3;
}

.subtitle {
  color: #9aabb8;
  font-size: 13px;
  margin-top: 9px;
  line-height: 1.7;
}

.tag {
  display: inline-block;
  margin: 18px 0 25px;
  padding: 7px 15px;
  border: 1px solid #00ffa344;
  border-radius: 30px;
  color: #00ffa3;
  font-size: 11px;
  letter-spacing: 1.5px;
}

.field-label {
  display: block;
  text-align: left;
  color: #dce7ed;
  font-size: 13px;
  margin-bottom: 9px;
}

input {
  width: 100%;
  padding: 16px;
  border: 1px solid #ffffff22;
  outline: none;
  border-radius: 13px;
  background: #071119;
  color: white;
  font-size: 15px;
  transition: .3s;
}

input:focus {
  border-color: #00ffa3;
  box-shadow: 0 0 15px #00ffa322;
}

button {
  width: 100%;
  margin-top: 15px;
  padding: 16px;
  border: none;
  border-radius: 13px;
  color: #04130e;
  background: linear-gradient(100deg, #00ffa3, #00c8d8);
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  transition: .3s;
}

button:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 25px #00ffa344;
}

button:disabled {
  opacity: .5;
  cursor: not-allowed;
  transform: none;
}

#out {
  margin-top: 25px;
  padding: 18px;
  border: 1px solid #00ffa344;
  border-radius: 15px;
  background: #00ffa30b;
}

#code {
  margin: 15px 0;
  color: #00ffa3;
  font-size: 32px;
  font-weight: 900;
  letter-spacing: 5px;
  overflow-wrap: anywhere;
}

#msg {
  margin-top: 18px;
  color: #d0e0e8;
  font-size: 13px;
  line-height: 1.6;
}

.instructions {
  color: #a9bac5;
  font-size: 12px;
  line-height: 1.8;
}

.hide {
  display: none;
}

.footer {
  margin-top: 28px;
  padding-top: 17px;
  border-top: 1px solid #ffffff15;
  color: #82929e;
  font-size: 11px;
}

.footer span {
  color: #00ffa3;
}

</style>
</head>

<body>

<div class="card">

  <div class="logo">HB</div>

  <h1>HASSAN <span>BROVHI</span></h1>

  <p class="subtitle">
    Welcome to the official WhatsApp Session Generator.
    Generate your pairing code securely.
  </p>

  <div class="tag">✦ HA SSANO O MD BOT ✦</div>

  <label class="field-label" for="num">
    WhatsApp Number with Country Code
  </label>

  <input
    id="num"
    type="tel"
    inputmode="tel"
    placeholder="+923001234567"
    autocomplete="tel"
  >

  <button id="go">GENERATE PAIRING CODE ↗</button>

  <div id="out" class="hide">
    <p class="instructions">
      YOUR WHATSAPP PAIRING CODE
    </p>

    <div id="code"></div>

    <p class="instructions">
      WhatsApp → Settings → Linked Devices →
      Link a Device → Link with phone number instead.
      Enter the code above.
    </p>
  </div>

  <p id="msg">🌍 International numbers supported.</p>

  <div class="footer">
    Crafted with <span>♥</span> by Hassan Brovhi
    <br><br>
    © 2026 Hassan Brovhi | All Rights Reserved
  </div>

</div>

<script>
const $ = id => document.getElementById(id);
let timer;

$('go').onclick = async () => {
  let number = $('num').value.trim();

  if (!/^\\+?[\\d\\s().-]+$/.test(number)) {
    $('msg').textContent = '❌ Enter a valid international number.';
    return;
  }

  number = number.replace(/\\D/g, '');

  if (number.startsWith('00')) {
    number = number.slice(2);
  }

  if (!/^[1-9]\\d{7,14}$/.test(number)) {
    $('msg').textContent = '❌ Include your full country code.';
    return;
  }

  clearInterval(timer);
  $('go').disabled = true;
  $('out').classList.add('hide');
  $('msg').textContent = '⏳ Requesting your pairing code...';

  try {
    const r = await fetch('/api/pair', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ number })
    });

    const d = await r.json();

    if (!r.ok) throw new Error(d.error || 'Request failed');

    $('code').textContent = d.code;
    $('out').classList.remove('hide');
    $('msg').textContent = '⌛ Waiting for you to link your WhatsApp...';

    timer = setInterval(async () => {
      try {
        const response = await fetch(
          '/api/status?id=' + encodeURIComponent(d.id)
        );

        const s = await response.json();

        if (s.state === 'sent') {
          clearInterval(timer);
          $('msg').textContent =
            '✅ Session ID sent! Check your WhatsApp message-yourself chat.';
          $('out').classList.add('hide');
          $('go').disabled = false;
        } else if (['error', 'expired'].includes(s.state)) {
          clearInterval(timer);
          $('msg').textContent =
            '❌ Pairing failed or expired. Please try again.';
          $('go').disabled = false;
        } else if (s.state === 'linked') {
          $('msg').textContent =
            '✅ WhatsApp linked! Sending your Session ID...';
        }
      } catch {
        $('msg').textContent = '⚠️ Checking pairing status...';
      }
    }, 3000);

  } catch (e) {
    $('msg').textContent = '❌ ' + e.message;
    $('go').disabled = false;
  }
};
</script>

</body>
</html>`;
