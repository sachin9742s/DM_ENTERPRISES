# DM ENTERPRISES — Order Sheet (customer-wise grouping)

**Orders ella ondu tab nalli — adre customer wise group aagi (sorted).**

---

## Enu badalav aagutte

| Modalu | Iga |
|---|---|
| Orders **time order** nalli (mixed names) | **Customer name order** nalli grouped |
| Same customer 3 sala order maadidre — 3 kade | **Ondu kade** — ella jote |

**Udaharana:**

```
Row  Time      Order ID   Name      Phone       Items              Total
 2   14:20     DM001      ANIL      9845...     W320 x1            63
 3   15:10     DM004      ANIL      9845...     BADAM x2           153
 4   16:40     DM009      ANIL      9845...     GRAPES x1          32
 5   13:05     DM002      PRIYA     9986...     W240 x1            69.75
 6   15:55     DM007      PRIYA     9986...     JH x3              189
 7   12:30     DM000      SACHIN    8050...     W320 x1            63
 8   14:00     DM003      SACHIN    8050...     W320 x2 | BADAM x1 202.50
```

---

## STEP — Apps Script update maadi

### 1. Chrome open maadi

`script.google.com` → nimma project tap maadi

### 2. Ella code delete maadi

Editor nalli **long-press → Select all → Delete**

### 3. Hosa code paste maadi

```javascript
var SHEET_ID = "1sOutYJDdllwyeR1dLpJ_S_r6tPcdQExkL-0JXm3va18";

function doPost(e) {
  try {
    var sheet = SpreadsheetApp.openById(SHEET_ID).getSheets()[0];
    var d = JSON.parse(e.postData.contents);

    sheet.appendRow([
      new Date(d.ts || Date.now()),
      d.orderId || "",
      (d.name || "").trim().toUpperCase(),   // name in CAPS so grouping is clean
      d.phone || "",
      d.address || "",
      d.items || "",
      d.itemCount || 0,
      d.total || 0,
      d.note || ""
    ]);

    sortByCustomer(sheet);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/* keep the sheet grouped: customer name (A→Z), then newest order first inside each customer */
function sortByCustomer(sheet) {
  var last = sheet.getLastRow();
  if (last < 3) return;                       // header + 1 row → nothing to sort

  var range = sheet.getRange(2, 1, last - 1, 9);
  range.sort([
    { column: 3, ascending: true },           // Name
    { column: 1, ascending: false }           // Time (newest first)
  ]);
}

/* run this once from the editor to group existing rows */
function sortNow() {
  var sheet = SpreadsheetApp.openById(SHEET_ID).getSheets()[0];
  sortByCustomer(sheet);
}

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, service: "DM ENTERPRISES" }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

### 4. Save

💾 icon tap maadi (illa **⋮ → Save**)

### 5. Existing rows group maadi (ondu sala)

Editor nalli:
- Top nalli function dropdown nalli **`sortNow`** select maadi
- **▶ Run** tap maadi
- Permission kēḷidre **Allow**

> Iga hale orders ella customer wise group aagutte.

### 6. Deploy matte maadi

**Deploy** → **Manage deployments** → **✏ pencil** → **Version: New version** → **Deploy**

> ⚠️ **Hosa URL barutte** — adanna copy maadi

### 7. App nalli hosa URL paste maadi

**Settings → Order Sheet URL** → hosa URL paste → **OK**

---

## Bonus — Customer summary sheet

Prati customer avara total nodalu, ondu hosa tab maadi:

1. Sheet kelage **`+`** tap maadi → hosa tab → hesaru **`Summary`**
2. Cell **A1** nalli:

```
=QUERY(Sheet1!A2:I, "select C, count(B), sum(H) where C is not null group by C label C 'Customer', count(B) 'Orders', sum(H) 'Total'", 0)
```

**Result:**

| Customer | Orders | Total |
|---|---|---|
| ANIL | 3 | ₹248.50 |
| PRIYA | 2 | ₹258.75 |
| SACHIN | 2 | ₹265.50 |

Idu **automatic** update aagutte — prati hosa order jote.

---

## Sort byda beda anta aadre

`doPost` nalli idu tegeyandi:

```javascript
sortByCustomer(sheet);
```

Amele save + redeploy maadi — orders time order nalli barutte.

---

## Honest notes

- **Name CAPS nalli** save aagutte — grouping clean aagalu (`sachin` mattu `Sachin` ondu tara)
- **Sort prati order ge** run aagutte — 50 orders iddru fast
- **Summary tab** automatic — formula update aagutte
- Customer hesaru **beda** anta aadre — app nalli `d.name` blank maadi (phone matra)
