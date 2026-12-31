/**
 * يحصر صلاحية السكربت بهذا الشيت فقط بدل كل ملفاتك
 * @OnlyCurrentDoc
 */

/* ============================================================
   اختياري: Google Apps Script
   يعمل كل شيء من رابط واحد:
     - يعطي الموقع القطع لحظياً (بدون تأخير النشر كـ CSV)
     - يسجّل كل طلب في ورقة اسمها orders
     - يمنع بيع نفس القطعة لشخصين
     - يحوّل القطعة المطلوبة إلى غير متوفرة تلقائياً
   خطوات التركيب موجودة في README.md
   ============================================================ */

const ITEMS_SHEET = "items";    // اسم ورقة القطع (إذا لم توجد تُستخدم أول ورقة)
const ORDERS_SHEET = "orders";  // تُنشأ تلقائياً
const AUTO_HIDE = true;         // true: القطعة تختفي بمجرد طلبها
const NOTIFY_EMAIL = "";        // اختياري: بريد يستلم تنبيهاً بكل طلب

function doGet() {
  try {
    return json({ items: readItems().rows });
  } catch (err) {
    return json({ error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const order = JSON.parse(e.postData.contents);
    const customer = order.customer || {};
    if (!order.order_id || !customer.name || !customer.phone || !customer.address || !(order.items || []).length) {
      return json({ ok: false, error: "بيانات الطلب ناقصة" });
    }

    const orders = ordersSheet();
    // إعادة إرسال نفس الطلب (بسبب انقطاع النت) لا تسجّله مرتين
    if (orders.getLastRow() > 1) {
      const ids = orders.getRange(2, 1, orders.getLastRow() - 1, 1).getDisplayValues().flat();
      if (ids.includes(String(order.order_id))) return json({ ok: true, duplicate: true });
    }

    const data = readItems();
    const found = order.items.map(i => data.rows.find(r => String(r.id).trim() === String(i.id)));
    const sold = order.items.filter((_, n) => !found[n] || !isAvailable(found[n].available)).map(i => String(i.id));
    if (sold.length) return json({ ok: false, sold: sold });

    // الأسعار من الشيت نفسه وليس من متصفح الزبون
    const subtotal = found.reduce((sum, r) => sum + parsePrice(r.price), 0);
    const delivery = Number(order.delivery_fee) || 0;
    const lines = found.map(r => `${r.name} | ${r.size} | ${r.price} | ${r.id}`).join("\n");

    orders.appendRow([
      order.order_id, new Date(), safe(customer.name), safe(customer.phone), safe(customer.address),
      safe(customer.notes), safe(lines), subtotal, delivery, subtotal + delivery, "جديد"
    ]);

    if (AUTO_HIDE) {
      found.forEach(r => data.sheet.getRange(r._row, data.availableCol).setValue(false));
    }
    SpreadsheetApp.flush();

    if (NOTIFY_EMAIL) {
      try {
        MailApp.sendEmail(NOTIFY_EMAIL, `طلب جديد ${order.order_id}`,
          `${lines}\n\nالمجموع: ${subtotal + delivery}\n${customer.name}\n${customer.phone}\n${customer.address}\n${customer.notes || ""}`);
      } catch (err) {
        console.error(err); // الطلب مسجّل، فشل التنبيه فقط
      }
    }
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function readItems() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(ITEMS_SHEET) || book.getSheets()[0];
  const values = sheet.getDataRange().getDisplayValues();
  const head = values.shift().map(h => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const availableCol = head.indexOf("available") + 1;
  if (!availableCol || !head.includes("id")) throw new Error("عمود id أو available غير موجود");
  const rows = values.map((cells, i) => {
    const row = { _row: i + 2 };
    head.forEach((h, n) => { if (h) row[h] = cells[n]; });
    return row;
  });
  return { sheet, rows, availableCol };
}

function ordersSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(ORDERS_SHEET);
  if (!sheet) {
    sheet = book.insertSheet(ORDERS_SHEET, book.getSheets().length);
    sheet.appendRow(["order_id", "date", "name", "phone", "address", "notes", "items", "subtotal", "delivery", "total", "status"]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/* نفس قواعد app.js */
function isAvailable(v) {
  return !/^(false|no|0|لا|مباع|مباعة|غير متوفر|sold)$/i.test(String(v == null ? "" : v).trim());
}

function parsePrice(value) {
  const text = String(value)
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[,،٬\s]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "");
  const n = parseFloat(text.replace(/[^\d.]/g, "")) || 0;
  // 5 تعني 5 آلاف: ماكو سعر بالدينار أقل من 250
  return n < 250 || (n < 1000 && /[أا]لف/.test(text)) ? n * 1000 : n;
}

/* نص عادي دائماً: يحفظ صفر الهاتف ويمنع تنفيذ أي معادلة يكتبها أحد بالنموذج */
function safe(v) {
  return "'" + String(v == null ? "" : v).slice(0, 2000);
}

function json(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
