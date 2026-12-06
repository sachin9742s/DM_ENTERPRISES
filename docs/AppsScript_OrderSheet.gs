/* ============================================================
   DM ENTERPRISES — Order Sheet v4
   Tabs:
     • All Orders      — one row per order
     • Items           — one row per item (breakdown)
     • Daily Summary   — auto totals per day
     • <CUSTOMER NAME> — that customer's orders
   Paste ALL of this → Save → Deploy → New version
   ============================================================ */

var SHEET_ID   = "1sOutYJDdllwyeR1dLpJ_S_r6tPcdQExkL-0JXm3va18";
var MASTER     = "All Orders";
var ITEMS_TAB  = "Items";
var DAILY_TAB  = "Daily Summary";

var ORDER_HEADERS = [
  "Order Time",      // A  when the customer placed it
  "Order ID",        // B
  "Name",            // C
  "Phone",           // D
  "Address",         // E
  "Items",           // F  one-line summary
  "Count",           // G
  "Total",           // H
  "Status",          // I  Pending / Packed / Delivered / Cancelled
  "Delivery Date",   // J
  "WhatsApp",        // K  Sent / Not sent
  "Received At"      // L  when the sheet received it
];

var ITEM_HEADERS = [
  "Order Time", "Order ID", "Customer", "Item", "Pack", "Qty", "Rate", "Amount"
];

var ORDER_WIDTHS = [150, 100, 130, 110, 240, 250, 60, 80, 110, 110, 100, 150];
var ITEM_WIDTHS  = [150, 100, 130, 150, 70, 60, 80, 90];

/* ---------------- POST (from the app) ---------------- */
function doPost(e) {
  try { return addOrder(JSON.parse(e.postData.contents)); }
  catch (err) { return json({ ok: false, error: String(err) }); }
}

/* ---------------- GET (image beacon fallback) ---------------- */
function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.d) return addOrder(JSON.parse(e.parameter.d));
  } catch (err) { return json({ ok: false, error: String(err) }); }
  return json({ ok: true, service: "DM ENTERPRISES" });
}

/* ---------------- writer ---------------- */
function addOrder(d) {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var orderId = String(d.orderId || "");
  var name    = String(d.name || "").trim().toUpperCase() || "UNKNOWN";

  var master = ensureTab(ss, MASTER, ORDER_HEADERS, ORDER_WIDTHS);

  /* duplicate protection (the app sends POST + image beacon) */
  if (orderId && master.getLastRow() > 1) {
    var ids = master.getRange(2, 2, master.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === orderId) return json({ ok: true, duplicate: true });
    }
  }

  /* the exact moment the customer placed the order */
  var placed = d.ts ? new Date(d.ts) : new Date();
  var tz = Session.getScriptTimeZone();
  var placedStr = Utilities.formatDate(placed, tz, "dd/MM/yyyy HH:mm:ss");
  var receivedStr = Utilities.formatDate(new Date(), tz, "dd/MM/yyyy HH:mm:ss");

  /* delivery = today + 1 day (owner can edit) */
  var deliv = new Date(placed.getTime() + 24 * 60 * 60 * 1000);
  var delivStr = Utilities.formatDate(deliv, tz, "dd/MM/yyyy");

  var row = [
    placedStr,
    orderId,
    name,
    d.phone || "",
    d.address || "",
    d.items || "",
    d.itemCount || 0,
    d.total || 0,
    "Pending",
    delivStr,
    d.waSent ? "Sent" : "Not sent",
    receivedStr
  ];

  master.appendRow(row);

  /* one row per item */
  var items = Array.isArray(d.lines) ? d.lines : [];
  if (items.length) {
    var it = ensureTab(ss, ITEMS_TAB, ITEM_HEADERS, ITEM_WIDTHS);
    items.forEach(function(l){
      it.appendRow([
        placedStr,
        orderId,
        name,
        l.name || "",
        l.w || "",
        l.qty || 0,
        l.rate || 0,
        Math.round((l.qty || 0) * (l.rate || 0) * 100) / 100
      ]);
    });
  }

  /* the customer's own tab */
  var cust = ensureTab(ss, tabNameFor(name), ORDER_HEADERS, ORDER_WIDTHS);
  cust.appendRow(row);

  try { sortByCustomer(master); } catch (err) {}
  try { sortByCustomer(cust); }   catch (err) {}
  try { rebuildDaily(ss); }       catch (err) {}

  return json({ ok: true, tab: tabNameFor(name) });
}

/* ---------------- helpers ---------------- */
function tabNameFor(name) {
  var n = String(name || "UNKNOWN").trim().toUpperCase().replace(/[:\\\/\?\*\[\]]/g, " ");
  return n.slice(0, 90) || "UNKNOWN";
}

function ensureTab(ss, title, headers, widths) {
  var sh = ss.getSheetByName(title);
  if (!sh) {
    sh = ss.insertSheet(title);
    sh.appendRow(headers);
    var head = sh.getRange(1, 1, 1, headers.length);
    head.setFontWeight("bold");
    head.setBackground("#6A0D2A");
    head.setFontColor("#FFF4E6");
    sh.setFrozenRows(1);
    for (var i = 0; i < widths.length; i++) sh.setColumnWidth(i + 1, widths[i]);
  } else if (sh.getLastRow() === 0) {
    sh.appendRow(headers);
  }
  return sh;
}

function sortByCustomer(sheet) {
  var last = sheet.getLastRow();
  if (last < 3) return;
  var cols = sheet.getLastColumn();
  sheet.getRange(2, 1, last - 1, cols).sort([
    { column: 3, ascending: true },   // Name
    { column: 1, ascending: false }   // Order Time newest first
  ]);
}

/* ---------------- Daily Summary ---------------- */
function rebuildDaily(ss) {
  var sh = ss.getSheetByName(DAILY_TAB);
  if (!sh) {
    sh = ss.insertSheet(DAILY_TAB);
    sh.getRange(1, 1, 1, 4).setValues([["Date", "Orders", "Items", "Revenue"]]);
    sh.getRange(1, 1, 1, 4).setFontWeight("bold").setBackground("#6A0D2A").setFontColor("#FFF4E6");
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 130); sh.setColumnWidth(2, 80);
    sh.setColumnWidth(3, 80);  sh.setColumnWidth(4, 110);
  }

  var master = ss.getSheetByName(MASTER);
  if (!master || master.getLastRow() < 2) return;

  var rows = master.getRange(2, 1, master.getLastRow() - 1, 8).getValues();
  var map = {};
  rows.forEach(function(r){
    var key = String(r[0]).split(" ")[0];     // dd/MM/yyyy
    if (!key) return;
    if (!map[key]) map[key] = { orders: 0, items: 0, revenue: 0 };
    map[key].orders += 1;
    map[key].items  += Number(r[6]) || 0;
    map[key].revenue += Number(r[7]) || 0;
  });

  var keys = Object.keys(map).sort(function(a, b){
    var pa = a.split("/"), pb = b.split("/");
    return new Date(pb[2], pb[1] - 1, pb[0]) - new Date(pa[2], pa[1] - 1, pa[0]);
  });

  var out = [["Date", "Orders", "Items", "Revenue"]];
  keys.forEach(function(k){
    out.push([k, map[k].orders, map[k].items, Math.round(map[k].revenue * 100) / 100]);
  });

  sh.clearContents();
  sh.getRange(1, 1, out.length, 4).setValues(out);
  sh.getRange(1, 1, 1, 4).setFontWeight("bold").setBackground("#6A0D2A").setFontColor("#FFF4E6");
  sh.setFrozenRows(1);
}

/* ---------------- maintenance ---------------- */
function sortNow() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  ss.getSheets().forEach(function(sh){ try { sortByCustomer(sh); } catch (e) {} });
}

function buildCustomerTabs() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var master = ss.getSheetByName(MASTER);
  if (!master) return;
  var last = master.getLastRow();
  if (last < 2) return;

  var rows = master.getRange(2, 1, last - 1, ORDER_HEADERS.length).getValues();
  var seen = {};
  rows.forEach(function(r){
    var nm = String(r[2] || "").trim().toUpperCase();
    if (!nm || seen[nm]) return;
    seen[nm] = true;
    var tab = ensureTab(ss, tabNameFor(nm), ORDER_HEADERS, ORDER_WIDTHS);
    if (tab.getLastRow() <= 1) {
      tab.getRange(2, 1, rows.length, ORDER_HEADERS.length).setValues(rows);
    }
  });
}

function rebuildItemsTab() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var master = ss.getSheetByName(MASTER);
  if (!master || master.getLastRow() < 2) return;

  var it = ensureTab(ss, ITEMS_TAB, ITEM_HEADERS, ITEM_WIDTHS);
  if (it.getLastRow() > 1) it.getRange(2, 1, it.getLastRow() - 1, ITEM_HEADERS.length).clearContent();

  var rows = master.getRange(2, 1, master.getLastRow() - 1, ORDER_HEADERS.length).getValues();
  var out = [];
  rows.forEach(function(r){
    var parts = String(r[5] || "").split("|");
    parts.forEach(function(p){
      var t = p.trim();
      if (!t) return;
      var m = t.match(/^(.+?)\s*\((.+?)\)\s*x(\d+)\s*=\s*([\d.]+)/);
      if (m) {
        out.push([r[0], r[1], r[2], m[1].trim(), m[2].trim(), Number(m[3]), "", Number(m[4])]);
      } else {
        out.push([r[0], r[1], r[2], t, "", 1, "", ""]);
      }
    });
  });
  if (out.length) it.getRange(2, 1, out.length, ITEM_HEADERS.length).setValues(out);
}

function rebuildAll() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  rebuildItemsTab();
  buildCustomerTabs();
  rebuildDaily(ss);
  sortNow();
}

function cleanTestRows() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  ss.getSheets().forEach(function(sheet){
    var last = sheet.getLastRow();
    if (last < 2) return;
    var cols = sheet.getLastColumn();
    var values = sheet.getRange(2, 1, last - 1, cols).getValues();
    var seen = {}, del = [];
    for (var i = values.length - 1; i >= 0; i--) {
      var id = String(values[i][1] || "");
      var nm = String(values[i][2] || "");
      if (!id) continue;
      if (seen[id] || nm === "TEST" || nm === "TEST ROW") del.push(i + 2);
      else seen[id] = true;
    }
    del.sort(function(a, b){ return b - a; }).forEach(function(r){ sheet.deleteRow(r); });
  });
}

function testWrite() {
  addOrder({
    ts: new Date().toISOString(),
    orderId: "DMTEST" + Math.floor(Math.random() * 9000 + 1000),
    name: "TEST ROW",
    phone: "0000000000",
    address: "Apps Script self test",
    items: "TEST (25g) x1 = 0",
    itemCount: 1,
    total: 0,
    waSent: false,
    lines: [{ name: "TEST", w: "25g", qty: 1, rate: 0 }]
  });
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}
