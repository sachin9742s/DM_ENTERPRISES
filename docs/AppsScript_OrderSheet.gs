/* ============================================================
   DM ENTERPRISES — Order Sheet v3
   • One "All Orders" tab (grouped by customer)
   • One separate tab PER CUSTOMER
   Paste ALL of this into Apps Script → Save → Deploy → New version
   ============================================================ */

var SHEET_ID   = "1sOutYJDdllwyeR1dLpJ_S_r6tPcdQExkL-0JXm3va18";
var MASTER     = "All Orders";          // master tab name
var HEADERS    = ["Time","Order ID","Name","Phone","Address","Items","Count","Total","Note"];
var WIDTHS     = [140, 100, 130, 110, 260, 260, 60, 80, 120];

/* ---------------- POST (from the app) ---------------- */
function doPost(e) {
  try {
    return addRow(JSON.parse(e.postData.contents));
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

/* ---------------- GET (image beacon fallback) ---------------- */
function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.d) {
      return addRow(JSON.parse(e.parameter.d));
    }
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
  return json({ ok: true, service: "DM ENTERPRISES" });
}

/* ---------------- shared writer ---------------- */
function addRow(d) {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var orderId = String(d.orderId || "");
  var name    = String(d.name || "").trim().toUpperCase() || "UNKNOWN";

  var master = ensureTab(ss, MASTER);

  /* duplicate protection (the app sends POST + image beacon) */
  if (orderId && master.getLastRow() > 1) {
    var ids = master.getRange(2, 2, master.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === orderId) {
        return json({ ok: true, duplicate: true });
      }
    }
  }

  var row = [
    new Date(d.ts || Date.now()),
    orderId,
    name,
    d.phone || "",
    d.address || "",
    d.items || "",
    d.itemCount || 0,
    d.total || 0,
    d.note || ""
  ];

  /* 1. master tab */
  master.appendRow(row);

  /* 2. that customer's own tab */
  var cust = ensureTab(ss, tabNameFor(name));
  cust.appendRow(row);

  /* 3. keep both grouped by customer */
  try { sortByCustomer(master); } catch (err) {}
  try { sortByCustomer(cust); }   catch (err) {}

  return json({ ok: true, tab: tabNameFor(name) });
}

/* ---------------- helpers ---------------- */
function tabNameFor(name) {
  /* sheet names: max 100 chars, no : \ / ? * [ ] */
  var n = String(name || "UNKNOWN").trim().toUpperCase().replace(/[:\\\/\?\*\[\]]/g, " ");
  return n.slice(0, 90) || "UNKNOWN";
}

function ensureTab(ss, title) {
  var sh = ss.getSheetByName(title);
  if (sh) return sh;

  sh = ss.insertSheet(title);
  sh.appendRow(HEADERS);

  /* header styling */
  var head = sh.getRange(1, 1, 1, HEADERS.length);
  head.setFontWeight("bold");
  head.setBackground("#6A0D2A");
  head.setFontColor("#FFF4E6");
  sh.setFrozenRows(1);

  /* column widths */
  for (var i = 0; i < WIDTHS.length; i++) {
    sh.setColumnWidth(i + 1, WIDTHS[i]);
  }
  return sh;
}

function sortByCustomer(sheet) {
  var last = sheet.getLastRow();
  if (last < 3) return;
  sheet.getRange(2, 1, last - 1, HEADERS.length).sort([
    { column: 3, ascending: true },   // Name
    { column: 1, ascending: false }   // Time newest first
  ]);
}

/* ---------------- one-off maintenance ---------------- */
function sortNow() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  ss.getSheets().forEach(function(sh){
    try { sortByCustomer(sh); } catch (e) {}
  });
}

/* build a tab for every customer already in the master tab */
function buildCustomerTabs() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var master = ss.getSheetByName(MASTER);
  if (!master) {
    /* rename the first tab to the master if it isn't named yet */
    master = ss.getSheets()[0];
    master.setName(MASTER);
  }
  var last = master.getLastRow();
  if (last < 2) return;

  var rows = master.getRange(2, 1, last - 1, HEADERS.length).getValues();
  var seen = {};

  rows.forEach(function(r){
    var nm = String(r[2] || "").trim().toUpperCase();
    if (!nm || seen[nm]) return;
    seen[nm] = true;

    var tab = ensureTab(ss, tabNameFor(nm));
    if (tab.getLastRow() <= 1) {
      tab.getRange(2, 1, rows.length, HEADERS.length).setValues(rows);
      tab.getRange(2, 1, rows.length, HEADERS.length).sort([
        { column: 1, ascending: false }
      ]);
    }
  });
}

/* remove duplicate rows + leftover TEST rows */
function cleanTestRows() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  ss.getSheets().forEach(function(sheet){
    var last = sheet.getLastRow();
    if (last < 2) return;
    var values = sheet.getRange(2, 1, last - 1, HEADERS.length).getValues();
    var seen = {}, toDelete = [];

    for (var i = values.length - 1; i >= 0; i--) {
      var id = String(values[i][1] || "");
      var nm = String(values[i][2] || "");
      if (!id) continue;
      if (seen[id] || nm === "TEST" || nm === "TEST ROW") {
        toDelete.push(i + 2);
      } else {
        seen[id] = true;
      }
    }
    toDelete.sort(function(a,b){ return b - a; }).forEach(function(r){
      sheet.deleteRow(r);
    });
  });
}

/* self test */
function testWrite() {
  addRow({
    ts: new Date().toISOString(),
    orderId: "DMTEST" + Math.floor(Math.random() * 9000 + 1000),
    name: "TEST ROW",
    phone: "0000000000",
    address: "Apps Script self test",
    items: "TEST x1 = 0",
    itemCount: 1,
    total: 0,
    note: "delete me"
  });
}

function json(o) {
  return ContentService
    .createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}
