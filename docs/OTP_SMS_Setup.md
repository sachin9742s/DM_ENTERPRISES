# DM ENTERPRISES — OTP SMS Setup (nija SMS ge ondu sala matra)

App iga SMS gateway ge wire aagide. SMS **"DM ENTERPRISES"** hesarinda hogalu kelage iruva 3 step maadabeku.

---

## 1. SMS nalli hesaru baralu — India DLT (kaddaya)

India nalli SMS kalsalu **TRAI DLT registration** kaddaya. Idilla andre SMS deliver aagalla.

1. **Entity registration** — https://www.dltmsg.in (illaa nimma SMS provider nalli) nalli nimma shop/company (DM Enterprises) na GST/Shop licence jote register maadi. Entity ID barutte.
2. **Sender ID (Header)** — 6 akshara matra. UdaharaNe: `DMENTER` (illa `DMSHOP`). Idannu approve maadabeku.
3. **Template approval** — kelage iruva template na submit maadi approve maadisi:

```
DM ENTERPRISES: Your OTP is {#var#}. Valid for 3 minutes. Do not share it with anyone.
```

4. Approve aadmele SMS nalli `DMENTER` inda barutte, text nalli **DM ENTERPRISES** kanutte.

> SMS provider (udaharaNe MSG91 / Twilio / Gupshup) account + API key beku. MSG91 India ge sulabha.

---

## 2. Ondu chinna server (OTP kalsalu)

App static HTML, adakke SMS kalsakke aagalla. Ee 30 line server deploy maadi (Render / Railway / nimma hosting):

```js
// server.js — npm i express node-fetch cors
const express = require("express");
const fetch = require("node-fetch");
const app = express();
app.use(express.json());
app.use((req, res, next) => {           // CORS — app file:// inda call maadutte
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "content-type,authorization");
  res.set("Access-Control-Allow-Methods", "POST,OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const API_KEY = process.env.OTP_API_KEY;      // nimma server key
const MSG91_AUTH = process.env.MSG91_AUTH;    // MSG91 authkey
const TEMPLATE_ID = process.env.MSG91_TEMPLATE_ID;
const SENDER = process.env.DLT_SENDER || "DMENTER";

app.post("/otp/send", async (req, res) => {
  if (req.headers.authorization !== "Bearer " + API_KEY) return res.status(401).json({ error: "unauthorised" });
  const { mobile, otp } = req.body;
  if (!/^\+91[6-9]\d{9}$/.test(mobile)) return res.status(400).json({ error: "bad mobile" });

  const url = "https://control.msg91.com/api/v5/otp?template_id=" + TEMPLATE_ID +
              "&mobile=" + mobile.replace("+", "") + "&authkey=" + MSG91_AUTH +
              "&otp=" + otp + "&sender=" + SENDER;
  const r = await fetch(url, { method: "POST" });
  const j = await r.json();
  if (!r.ok) return res.status(502).json({ error: "gateway", detail: j });
  res.json({ ok: true, id: j.request_id || null });
});

app.listen(process.env.PORT || 3000);
```

Deploy aadmele URL sigutte, udaharaNe: `https://dm-otp.onrender.com/otp/send`

---

## 3. App nalli URL + key hakki

`DM_Enterprises_App.html` open maadi, browser console (illa code nalli) ee 2 line hakki:

```js
ssSmsConfig.endpoint = "https://dm-otp.onrender.com/otp/send";
ssSmsConfig.key      = "nimma-OTP_API_KEY";
```

Illa code nalli `var SMS = { ... }` block nalli direct hakki (file nalli `endpoint:` mattu `key:`).

Aamele OTP button ottidre:
- **Nija SMS** — "DM ENTERPRISES: Your OTP is 483920..." anta nimma number ge barutte
- SMS fail aadre app nalli error + demo OTP torutte (app break aagalla)

---

## 4. Security check-list

- [ ] OTP server nalli generate maadi (app nalli alla) — hosa version ge idu beku
- [ ] OTP 3 nimisha expiry, 5 attempts, resend 30s (app nalli ide)
- [ ] Server nalli prati number ge rate limit (1 nimishakke 1 OTP)
- [ ] API key server nalli matra (app nalli key idre adannu yaru nodabahudu — public app ge idu sari alla)
- [ ] HTTPS matra

> **Mukhya:** ee HTML file nalli key idre, file open maadida yaru nodabahudu. Nimma shop nalli matra use maadidre sari; bere janarige share maadidre key na server nalli ittu, app inda tegedubidabeku (aamele server nimma domain/allowed origin check maadali).
