/* قطع تجريبية تظهر فقط عندما يكون sheetUrl فارغاً في config.js.
   أسماء الحقول هنا هي نفسها أعمدة Google Sheets. */
window.DEMO_ITEMS = [
  // الستاند
  { id: "R01", name: "جاكيت جينز مغسول", category: "جاكيتات", size: "L", condition: "ممتازة", price: 28000, section_type: "rack", image_url: "", available: true, color: "#4a76b8", pattern: "denim", description: "قصّة واسعة وأزرار معدنية أصلية." },
  { id: "R02", name: "هودي رمادي سميك", category: "هوديات", size: "XL", condition: "جيدة جداً", price: 18000, section_type: "rack", image_url: "", available: true, color: "#a3a8b4", pattern: "", description: "بطانة قطنية دافئة وجيب أمامي." },
  { id: "R03", name: "قميص كاروهات أحمر", category: "قمصان", size: "M", condition: "ممتازة", price: 14000, section_type: "rack", image_url: "", available: true, color: "#c93b35", pattern: "plaid", description: "قماش فلانيل ناعم، ينلبس وحده أو مفتوح." },
  { id: "R04", name: "بنطلون جينز مستقيم", category: "بناطيل", size: "32", condition: "جيدة جداً", price: 20000, section_type: "rack", image_url: "", available: true, color: "#33558f", pattern: "denim", description: "قصّة مستقيمة كلاسيكية." },
  { id: "R05", name: "جاكيت بومبر زيتي", category: "جاكيتات", size: "M", condition: "ممتازة", price: 32000, section_type: "rack", image_url: "", available: true, color: "#6d7a45", pattern: "", description: "خفيف ومناسب للربيع والخريف." },
  { id: "R06", name: "كنزة صوف خردلية", category: "كنزات", size: "L", condition: "جيدة جداً", price: 17000, section_type: "rack", image_url: "", available: true, color: "#e0a32e", pattern: "knit", description: "حياكة سميكة بدون وبر." },
  { id: "R07", name: "قميص أوكسفورد أزرق", category: "قمصان", size: "L", condition: "جديدة بالتاك", price: 16000, section_type: "rack", image_url: "", available: true, color: "#8fb7e8", pattern: "", description: "ياقة بأزرار، قماش قطني." },
  { id: "R08", name: "هودي خمري", category: "هوديات", size: "M", condition: "ممتازة", price: 19000, section_type: "rack", image_url: "", available: true, color: "#8c2f45", pattern: "", description: "لون ثابت وقماش متماسك." },
  { id: "R09", name: "بنطلون كوردروي بني", category: "بناطيل", size: "34", condition: "ممتازة", price: 21000, section_type: "rack", image_url: "", available: true, color: "#9a6a42", pattern: "cord", description: "قماش مضلّع دافئ." },
  { id: "R10", name: "فستان مورّد أخضر", category: "فساتين", size: "S", condition: "ممتازة", price: 24000, section_type: "rack", image_url: "", available: true, color: "#2f8a6b", pattern: "dots", description: "طول تحت الركبة وقماش خفيف." },

  // الكومة
  { id: "P01", name: "تيشيرت مقلّم بحري", category: "تيشيرتات", size: "M", condition: "جيدة جداً", price: 7000, section_type: "pile", image_url: "", available: true, color: "#e9edf5", pattern: "stripes", description: "" },
  { id: "P02", name: "تيشيرت برتقالي قديم", category: "تيشيرتات", size: "L", condition: "جيدة، لونه باهت قليلاً", price: 5000, section_type: "pile", image_url: "", available: true, color: "#ef7d3c", pattern: "", description: "" },
  { id: "P03", name: "كنزة خضراء محاكة", category: "كنزات", size: "S", condition: "جيدة جداً", price: 9000, section_type: "pile", image_url: "", available: true, color: "#3f9a5f", pattern: "knit", description: "" },
  { id: "P04", name: "قميص كاروهات أخضر", category: "قمصان", size: "XL", condition: "ممتازة", price: 10000, section_type: "pile", image_url: "", available: true, color: "#3d7d5a", pattern: "plaid", description: "" },
  { id: "P05", name: "هودي أصفر", category: "هوديات", size: "L", condition: "جيدة جداً", price: 12000, section_type: "pile", image_url: "", available: true, color: "#f2c53d", pattern: "", description: "" },
  { id: "P06", name: "جينز أسود", category: "بناطيل", size: "30", condition: "جيدة جداً", price: 13000, section_type: "pile", image_url: "", available: true, color: "#3a3d49", pattern: "denim", description: "" },
  { id: "P07", name: "جاكيت رياضي أحمر", category: "جاكيتات", size: "M", condition: "جيدة، أثر استعمال بالكم", price: 15000, section_type: "pile", image_url: "", available: true, color: "#d8402f", pattern: "", description: "" },
  { id: "P08", name: "تيشيرت بنفسجي", category: "تيشيرتات", size: "S", condition: "ممتازة", price: 6000, section_type: "pile", image_url: "", available: true, color: "#8d63c9", pattern: "", description: "" },
  { id: "P09", name: "فستان صيفي وردي", category: "فساتين", size: "M", condition: "ممتازة", price: 14000, section_type: "pile", image_url: "", available: true, color: "#ec86a6", pattern: "dots", description: "" },
  { id: "P10", name: "قميص أبيض كلاسيك", category: "قمصان", size: "L", condition: "ممتازة", price: 9000, section_type: "pile", image_url: "", available: true, color: "#f2f3f7", pattern: "", description: "" }
];
