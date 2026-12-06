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

var TZ = "Asia/Kolkata";
var BANNER = "DM ENTERPRISES — SS Dry Fruits & Spices · Peenya, Bengaluru · +91 74112 91014 · ORDER SHEET";

var ORDER_HEADERS = [
  "Order Time","Day","Order ID","Name","Phone","Address",
  "Items","Count","Total","Status","Delivery Date","WhatsApp","Received At"
];

var ITEM_HEADERS = [
  "Order Time","Day","Order ID","Customer","Item","Pack","Qty","Rate","Amount"
];

var ORDER_WIDTHS = [150, 100, 100, 130, 110, 240, 250, 60, 80, 110, 150, 100, 150];
var ITEM_WIDTHS  = [150, 100, 100, 130, 150, 70, 60, 80, 90];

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
  /* keep date/time cells as plain text so the format never changes */
  try { master.getRange("A3:A").setNumberFormat("@"); master.getRange("K3:K").setNumberFormat("@"); master.getRange("M3:M").setNumberFormat("@"); } catch(e) {}

  /* duplicate protection (the app sends POST + image beacon) */
  if (orderId && master.getLastRow() > 2) {
    var ids = master.getRange(3, 3, master.getLastRow() - 2, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === orderId) return json({ ok: true, duplicate: true });
    }
  }

  /* the exact moment the customer placed the order */
  var placed = d.ts ? new Date(d.ts) : new Date();
  var placedStr   = Utilities.formatDate(placed, TZ, "dd/MM/yyyy hh:mm:ss a");
  var dayStr      = Utilities.formatDate(placed, TZ, "EEEE");
  var receivedStr = Utilities.formatDate(new Date(), TZ, "dd/MM/yyyy hh:mm:ss a");

  var deliv    = new Date(placed.getTime() + 24 * 60 * 60 * 1000);
  var delivStr = Utilities.formatDate(deliv, TZ, "dd/MM/yyyy") + " " + Utilities.formatDate(deliv, TZ, "EEEE");

  var row = [
    placedStr, dayStr, orderId, name, d.phone || "", d.address || "",
    d.items || "", d.itemCount || 0, d.total || 0, "Pending", delivStr,
    d.waSent ? "Sent" : "Not sent", receivedStr
  ];

  master.appendRow(row);

  /* one row per item */
  var items = Array.isArray(d.lines) ? d.lines : [];
  if (items.length) {
    var it = ensureTab(ss, ITEMS_TAB, ITEM_HEADERS, ITEM_WIDTHS);
    try { it.getRange("A3:A").setNumberFormat("@"); } catch(e) {}
    items.forEach(function(l){
      it.appendRow([
        placedStr,
        dayStr,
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
  try { cust.getRange("A3:A").setNumberFormat("@"); cust.getRange("K3:K").setNumberFormat("@"); cust.getRange("M3:M").setNumberFormat("@"); } catch(e) {}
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
    /* row 1 = DM ENTERPRISES banner */
    sh.getRange(1, 1).setValue(BANNER);
    var b = sh.getRange(1, 1, 1, headers.length);
    try { sh.getRange(1, 1, 1, headers.length).merge(); } catch(e) {}
    b.setFontWeight("bold").setFontSize(13)
     .setBackground("#6A0D2A").setFontColor("#FFF4E6")
     .setHorizontalAlignment("center").setVerticalAlignment("middle");
    sh.setRowHeight(1, 40);

    /* row 2 = column headers */
    sh.getRange(2, 1, 1, headers.length).setValues([headers]);
    var head = sh.getRange(2, 1, 1, headers.length);
    head.setFontWeight("bold")
        .setBackground("#3E2B23").setFontColor("#FFF4E6");
    sh.setFrozenRows(2);

    for (var i = 0; i < widths.length; i++) sh.setColumnWidth(i + 1, widths[i]);
  } else if (sh.getLastRow() === 0) {
    sh.getRange(1, 1).setValue(BANNER);
    sh.getRange(2, 1, 1, headers.length).setValues([headers]);
  }
  return sh;
}

function sortByCustomer(sheet) {
  var last = sheet.getLastRow();
  if (last < 3) return;
  var cols = sheet.getLastColumn();
  sheet.getRange(2, 1, last - 1, cols).sort([
    { column: 4, ascending: true },   // Name (column D)
    { column: 1, ascending: false }   // Order Time newest first
  ]);
}

/* ---------------- Daily Summary ---------------- */
function rebuildDaily(ss) {
  var sh = ss.getSheetByName(DAILY_TAB);
  if (!sh) {
    sh = ss.insertSheet(DAILY_TAB);
    sh.getRange(1, 1, 1, 5).setValues([["Date", "Day", "Orders", "Items", "Revenue"]]);
    sh.getRange(1, 1, 1, 5).setFontWeight("bold").setBackground("#6A0D2A").setFontColor("#FFF4E6");
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 120); sh.setColumnWidth(2, 100);
    sh.setColumnWidth(3, 80);  sh.setColumnWidth(4, 80); sh.setColumnWidth(5, 110);
  }

  var master = ss.getSheetByName(MASTER);
  if (!master || master.getLastRow() < 2) return;

  var rows = master.getRange(2, 1, master.getLastRow() - 1, 9).getValues();
  var map = {};
  rows.forEach(function(r){
    var key = String(r[0]).split(" ")[0];
    if (!key) return;
    if (!map[key]) map[key] = { orders: 0, items: 0, revenue: 0 };
    map[key].orders  += 1;
    map[key].items   += Number(r[7]) || 0;
    map[key].revenue += Number(r[8]) || 0;
  });

  var keys = Object.keys(map).sort(function(a, b){
    var pa = a.split("/"), pb = b.split("/");
    return new Date(pb[2], pb[1] - 1, pb[0]) - new Date(pa[2], pa[1] - 1, pa[0]);
  });

  var out = [["Date", "Day", "Orders", "Items", "Revenue"]];
  keys.forEach(function(k){
    var p = k.split("/"), wd = "";
    try { wd = Utilities.formatDate(new Date(p[2], p[1]-1, p[0]), TZ, "EEEE"); } catch(e) {}
    out.push([k, wd, map[k].orders, map[k].items, Math.round(map[k].revenue * 100) / 100]);
  });

  sh.clearContents();
  sh.getRange(1, 1, out.length, 5).setValues(out);
  try { sh.getRange(2, 1, Math.max(out.length - 1, 1), 1).setNumberFormat("@"); } catch(e) {}
  sh.getRange(1, 1, 1, 5).setFontWeight("bold").setBackground("#6A0D2A").setFontColor("#FFF4E6");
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
    var nm = String(r[3] || "").trim().toUpperCase();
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
