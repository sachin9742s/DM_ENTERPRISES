# DM ENTERPRISES — Real SMS OTP Setup

**Goal:** customer enters their mobile number → OTP arrives as a **real SMS** → they log in.

**Time:** 20 minutes · **Cost:** ~₹0.20 per SMS · **Server needed:** none (we use your existing Google Apps Script)

---

## How it works

```
Customer taps "Send OTP"
        ↓
App → Google Apps Script (your existing project)
        ↓
Apps Script → Fast2SMS / MSG91 → real SMS to the number
        ↓
Customer types the 6-digit code
        ↓
App → Apps Script (verify) → login
```

Your **API key stays inside Apps Script** — never in the app file.

---

## Step 1 — Get an SMS gateway account

### Option A — Fast2SMS (easiest for India)

1. Go to **https://www.fast2sms.com**
2. **Sign up** with your mobile number
3. Verify with the OTP they send
4. **Dashboard → Dev API** → copy your **API Key**
5. Add ₹100 credit (Wallet → Recharge)

> Fast2SMS works without DLT for **transactional OTP** in many cases, but read their current policy — Indian rules change.

### Option B — MSG91 (best delivery, needs DLT)

1. **https://msg91.com** → sign up
2. **OTP** section → create an OTP template
3. Get your **Auth Key** and **Template ID**
4. **DLT registration required** (see Step 6)

---

## Step 2 — Open your Apps Script project

1. Go to **script.google.com**
2. Open the **DM Orders v2** project you already created
3. Left panel **+** → **Script** → name it `OTP`

---

## Step 3 — Paste this OTP code

```javascript
/* ============================================================
   DM ENTERPRISES — SMS OTP backend
   Works with Fast2SMS (default) or MSG91
   ============================================================ */

/* ---------- CONFIG — edit these two lines ---------- */
var SMS_PROVIDER = "fast2sms";          // "fast2sms" or "msg91"
var SMS_API_KEY  = "PASTE_YOUR_API_KEY_HERE";

/* MSG91 only (leave blank for Fast2SMS) */
var MSG91_TEMPLATE_ID = "";
var MSG91_SENDER      = "DMENTER";

/* OTP settings */
var OTP_TTL_SECONDS = 300;              // 5 minutes
var OTP_LENGTH      = 6;
var MAX_TRIES       = 5;

/* ---------- send ---------- */
function otpSend(mobile) {
  var num = String(mobile || "").replace(/\D/g, "");
  if (num.length === 10) num = "91" + num;
  if (!/^91[6-9]\d{9}$/.test(num)) return { ok: false, error: "bad_number" };

  var code = "";
  for (var i = 0; i < OTP_LENGTH; i++) code += Math.floor(Math.random() * 10);

  var props = PropertiesService.getScriptProperties();
  props.setProperty("OTP_" + num, JSON.stringify({
    code: code,
    exp: Date.now() + OTP_TTL_SECONDS * 1000,
    tries: 0
  }));

  var sent;
  try {
    sent = (SMS_PROVIDER === "msg91") ? sendMsg91(num, code) : sendFast2Sms(num, code);
  } catch (err) {
    return { ok: false, error: "gateway", detail: String(err) };
  }

  if (!sent.ok) return sent;

  /* log for the owner (optional) */
  try {
    var sh = SpreadsheetApp.openById("1sOutYJDdllwyeR1dLpJ_S_r6tPcdQExkL-0JXm3va18").getSheetByName("OTP Log");
    if (!sh) {
      sh = SpreadsheetApp.openById("1sOutYJDdllwyeR1dLpJ_S_r6tPcdQExkL-0JXm3va18").insertSheet("OTP Log");
      sh.appendRow(["Time", "Mobile", "Status"]);
      sh.getRange(1,1,1,3).setFontWeight("bold").setBackground("#6A0D2A").setFontColor("#FFF4E6");
    }
    sh.appendRow([
      Utilities.formatDate(new Date(), "Asia/Kolkata", "dd/MM/yyyy hh:mm:ss a"),
      num, "sent"
    ]);
  } catch (e) {}

  return { ok: true };
}

/* ---------- verify ---------- */
function otpVerify(mobile, code) {
  var num = String(mobile || "").replace(/\D/g, "");
  if (num.length === 10) num = "91" + num;

  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty("OTP_" + num);
  if (!raw) return { ok: false, error: "no_otp" };

  var rec;
  try { rec = JSON.parse(raw); } catch (e) { return { ok: false, error: "corrupt" }; }

  if (Date.now() > rec.exp) {
    props.deleteProperty("OTP_" + num);
    return { ok: false, error: "expired" };
  }
  if (rec.tries >= MAX_TRIES) {
    props.deleteProperty("OTP_" + num);
    return { ok: false, error: "too_many_tries" };
  }

  rec.tries++;
  if (String(code) !== String(rec.code)) {
    props.setProperty("OTP_" + num, JSON.stringify(rec));
    return { ok: false, error: "wrong", triesLeft: MAX_TRIES - rec.tries };
  }

  props.deleteProperty("OTP_" + num);
  return { ok: true };
}

/* ---------- Fast2SMS ---------- */
function sendFast2Sms(num, code) {
  var msg = "DM ENTERPRISES: Your OTP is " + code + ". Valid for 5 minutes. Do not share it with anyone.";

  var res = UrlFetchApp.fetch("https://www.fast2sms.com/dev/bulkV2", {
    method: "post",
    contentType: "application/json",
    headers: { authorization: SMS_API_KEY },
    payload: JSON.stringify({
      route: "q",
      message: msg,
      language: "english",
      flash: 0,
      numbers: num
    }),
    muteHttpExceptions: true
  });

  var body = res.getContentText();
  var j = {};
  try { j = JSON.parse(body); } catch (e) {}

  if (res.getResponseCode() === 200 && j.return === true) return { ok: true };
  return { ok: false, error: "sms_failed", detail: body.slice(0, 200) };
}

/* ---------- MSG91 ---------- */
function sendMsg91(num, code) {
  var url = "https://control.msg91.com/api/v5/otp"
    + "?template_id=" + encodeURIComponent(MSG91_TEMPLATE_ID)
    + "&mobile=" + num
    + "&authkey=" + encodeURIComponent(SMS_API_KEY)
    + "&otp=" + code
    + "&sender=" + MSG91_SENDER;

  var res = UrlFetchApp.fetch(url, { method: "post", muteHttpExceptions: true });
  var body = res.getContentText();
  if (res.getResponseCode() === 200) return { ok: true };
  return { ok: false, error: "sms_failed", detail: body.slice(0, 200) };
}

/* ---------- test from the editor ---------- */
function testOtp() {
  var r = otpSend("9876543210");     // ← your own number
  Logger.log(r);
}

/* ---------- web entry points ---------- */
function doPostOtp(e) {
  var d = JSON.parse(e.postData.contents);
  if (d.action === "send")   return json(otpSend(d.mobile));
  if (d.action === "verify") return json(otpVerify(d.mobile, d.code));
  return json({ ok: false, error: "unknown_action" });
}
```

---

## Step 4 — Connect it to the existing doPost

In your **main** script file (`Code.gs`), change `doPost` to route OTP calls:

```javascript
function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.action === "send")   return json(otpSend(d.mobile));
    if (d.action === "verify") return json(otpVerify(d.mobile, d.code));
    return addOrder(d);                       // normal order
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}
```

Also update `doGet` so the app can check it is alive:

```javascript
function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.d) return addOrder(JSON.parse(e.parameter.d));
  } catch (err) {}
  return json({ ok: true, service: "DM ENTERPRISES", otp: true });
}
```

---

## Step 5 — Save, test, deploy

1. **💾 Save**
2. Function dropdown → **`testOtp`** → **▶ Run**
3. Approve permissions
4. **Check your phone** — the SMS should arrive in ~10 seconds
5. **Deploy → Manage deployments → ✏ pencil → New version → Deploy**
6. Copy the new `/exec` URL

---

## Step 6 — Paste the URL into the app

1. Open **DM ENTERPRISES**
2. **Account → Settings → DATA**
3. **OTP SMS URL** → paste the `/exec` URL
4. **OK**

Now the login page sends **real SMS**.

---

## Step 7 — India DLT (for your own sender name)

Without DLT, SMS arrives from a random 6-letter sender. To send as **DMENTER**:

1. Register on **https://www.dltmsg.in** (or your provider's DLT portal)
2. **Entity registration** — upload GST / shop licence → get Entity ID
3. **Sender ID** — apply for `DMENTER` (6 characters max)
4. **Template** — submit:

```
DM ENTERPRISES: Your OTP is {#var#}. Valid for 5 minutes. Do not share it with anyone.
```

5. Wait for approval (2–5 working days)
6. Put the approved Template ID in `MSG91_TEMPLATE_ID`

> **Without DLT** Fast2SMS still delivers for many transactional cases, but the sender will not read "DM ENTERPRISES".

---

## Costs (approx)

| Provider | Per SMS | 1000 OTPs |
|---|---|---|
| **Fast2SMS** | ₹0.15 – ₹0.25 | ₹150 – ₹250 |
| **MSG91** | ₹0.18 – ₹0.30 | ₹180 – ₹300 |
| **Twilio** | ₹0.55 – ₹0.90 | ₹550 – ₹900 |

---

## Honest limits

| Point | Reality |
|---|---|
| **API key** | Lives in Apps Script — **safe**, never in the app file |
| **Delivery** | Depends on the gateway + DLT. 95–98% typical |
| **Without DLT** | SMS still sends, sender name is generic |
| **Cost** | You pay per SMS — add wallet balance |
| **Fallback** | If no gateway is set, the app keeps showing the on-screen demo code |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| **SMS not arriving** | Run `testOtp` in the editor and read the log |
| **"sms_failed"** | Wrong API key, or wallet empty |
| **"bad_number"** | Number must be a 10-digit Indian mobile |
| **OTP expired** | 5-minute limit — tap Resend |
| **App says demo** | OTP SMS URL not pasted in Settings |
