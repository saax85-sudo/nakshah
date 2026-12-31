/* ============================================================
   إعدادات المتجر — هذا هو الملف الوحيد الذي تحتاج تعديله
   ============================================================ */
window.STORE_CONFIG = {
  /* هوية المتجر */
  storeName: "نكشة",
  currency: "د.ع",

  /* أجرة التوصيل (رقم فقط). ضع 0 لإخفاء سطر التوصيل. */
  deliveryFee: 5000,

  /* ---------- 1) المخزون ----------
     الصق هنا رابط Google Sheets. تُقبل كل هذه الأشكال:
       - رابط "النشر على الويب" بصيغة CSV
       - رابط الشيت العادي بعد مشاركته "أي شخص لديه الرابط"
       - رابط Google Apps Script الذي ينتهي بـ /exec
     اتركه فارغاً "" ليعمل الموقع بالقطع التجريبية. */
  sheetUrl: "https://script.google.com/macros/s/AKfycbwQ1sgF2XNJeEVgOCz7Yz283IY-JVCH4AzuCGJSlD-Kpho7VYQWpnbvt1ltaFFyzXh07A/exec",

  /* ---------- 2) استقبال الطلبات ----------
     اختر واحداً فقط (إذا عبّأت الاثنين يُستخدم webhookUrl):
       - webhookUrl: رابط Apps Script أو Make أو n8n أو أي رابط يستقبل POST
       - formSubmitEmail: بريدك، وتصلك الطلبات عبر FormSubmit
     إذا تركت الاثنين فارغين يبقى الموقع بوضع التجربة ولا يُرسل أي طلب. */
  webhookUrl: "https://script.google.com/macros/s/AKfycbwQ1sgF2XNJeEVgOCz7Yz283IY-JVCH4AzuCGJSlD-Kpho7VYQWpnbvt1ltaFFyzXh07A/exec",
  formSubmitEmail: "",

  /* اختياري: رقم واتساب بالصيغة الدولية بدون + مثل 9647701234567
     يظهر للزبون كحل بديل إذا فشل إرسال الطلب. */
  whatsapp: "",

  /* ---------- 3) رقم هاتف الزبون ----------
     الافتراضي: رقم عراقي من 11 مرتبة يبدأ بـ 07 */
  countryCode: "964",
  phonePattern: /^07\d{9}$/,
  phoneExample: "07701234567"
};
