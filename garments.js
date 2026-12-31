/* رسومات الملابس (SVG) — تُستخدم داخل الكومة، وبدلاً عن الصورة
   عندما تكون image_url فارغة أو لا تعمل. */
window.Garments = (() => {
  "use strict";

  const PALETTE = ["#4a76b8", "#c93b35", "#e0a32e", "#3f9a5f", "#8d63c9", "#ec86a6", "#a3a8b4", "#ef7d3c", "#e9edf5", "#2f8a8a"];

  const COLOR_NAMES = {
    "اسود": "#3a3d49", "ابيض": "#f2f3f7", "رمادي": "#a3a8b4", "رصاصي": "#a3a8b4", "كحلي": "#33487f",
    "ازرق": "#4a76b8", "سمائي": "#8fb7e8", "احمر": "#d8402f", "خمري": "#8c2f45", "ماروني": "#8c2f45",
    "اخضر": "#3f9a5f", "زيتي": "#6d7a45", "بيج": "#d9c4a0", "بني": "#9a6a42", "جوزي": "#9a6a42",
    "اصفر": "#f2c53d", "خردلي": "#e0a32e", "برتقالي": "#ef7d3c", "وردي": "#ec86a6", "بنفسجي": "#8d63c9"
  };

  // من اسم القسم (عربي أو إنكليزي) إلى نوع الرسمة
  const TYPES = [
    ["hoodie", /هود|hood/i],
    ["jacket", /جاك|جكيت|معطف|قمصل|كوت|سترة|jacket|coat|blazer/i],
    ["tee", /تيشيرت|تي شيرت|تشيرت|t-?shirt|tee/i],
    ["shirt", /قميص|قمصان|shirt/i],
    ["pants", /بنطلون|بناطيل|بنطرون|جينز|شورت|pants|jeans|trouser/i],
    ["dress", /فستان|فساتين|نفنوف|تنور|dress|skirt/i],
    ["sweater", /كنز|بلوز|سويتر|صوف|sweat|knit/i]
  ];

  const LONG = "M70 26 Q100 46 130 26 L160 40 Q172 48 176 70 L194 172 L168 180 L150 98 L152 204 Q100 211 48 204 L50 98 L32 180 L6 172 L24 70 Q28 48 40 40 Z";
  const CUFFS = "M190 158 L194 172 L168 180 L164 166 Z M10 158 L6 172 L32 180 L36 166 Z M48 190 Q100 197 152 190 L152 204 Q100 211 48 204 Z";
  const FOLDS = "M58 104 Q66 130 60 166 M142 104 Q134 134 141 170 M84 150 Q100 162 122 154";

  const SHAPES = {
    tee: { body: "M70 24 Q100 46 130 24 L168 44 L190 90 L160 104 L150 86 L152 202 Q100 210 48 202 L50 86 L40 104 L10 90 L32 44 Z", folds: "M60 96 Q68 130 60 172 M140 96 Q132 134 141 176 M80 156 Q100 168 124 158" },
    sweater: { body: LONG, folds: FOLDS, dark: CUFFS },
    hoodie: { body: LONG, folds: FOLDS, dark: CUFFS },
    shirt: { body: LONG, folds: FOLDS },
    jacket: { body: LONG, folds: FOLDS, dark: CUFFS },
    pants: { body: "M54 14 L146 14 L162 206 Q138 212 112 208 L100 88 L88 208 Q62 212 38 206 Z", folds: "M62 60 Q72 120 62 196 M138 60 Q130 120 138 196 M88 74 L74 64 M112 74 L126 64" },
    dress: { body: "M72 18 L86 18 Q100 46 114 18 L128 18 L136 62 L126 96 L168 200 Q100 220 32 200 L74 96 L64 62 Z", folds: "M84 104 L66 202 M116 104 L134 202 M100 110 L100 208" },
    folded: { body: "M28 70 Q28 58 42 58 L158 58 Q172 58 172 70 L172 160 Q172 172 158 172 L42 172 Q28 172 28 160 Z", folds: "M28 96 Q100 106 172 96 M28 132 Q100 142 172 132" }
  };

  let uid = 0;

  function shade(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const target = amount < 0 ? 0 : 255;
    const p = Math.abs(amount);
    const mix = c => Math.round(c + (target - c) * p);
    return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
  }

  function luminance(hex) {
    const n = parseInt(hex.slice(1), 16);
    return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
  }

  function hash(text) {
    let h = 7;
    for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return h;
  }

  /* يقبل #rrggbb أو اسم لون عربي، وإلا يختار لوناً ثابتاً حسب المعرّف */
  function resolveColor(value, seed) {
    const v = String(value || "").trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) return v;
    const key = v.replace(/[أإآ]/g, "ا");
    return COLOR_NAMES[key] || PALETTE[hash(seed) % PALETTE.length];
  }

  function typeOf(category) {
    const hit = TYPES.find(([, re]) => re.test(category || ""));
    return hit ? hit[0] : "folded";
  }

  function patternDef(kind, id, color) {
    const d = shade(color, -0.3), l = shade(color, 0.35);
    const wrap = (w, h, inner, extra = "") =>
      `<pattern id="p${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" ${extra}>${inner}</pattern>`;
    switch (kind) {
      case "stripes": return wrap(20, 20, `<rect width="20" height="8" fill="#2c4a86"/>`);
      case "plaid": return wrap(30, 30, `<rect width="12" height="30" fill="${d}" opacity=".6"/><rect width="30" height="12" fill="${d}" opacity=".6"/><path d="M21 0V30M0 21H30" stroke="${l}" stroke-width="2"/>`);
      case "denim": return wrap(5, 5, `<path d="M0 0V5" stroke="${l}" stroke-width="1.4" opacity=".45"/>`, `patternTransform="rotate(35)"`);
      case "knit": return wrap(12, 10, `<path d="M0 2L6 8L12 2" fill="none" stroke="${d}" stroke-width="2" opacity=".6"/>`);
      case "cord": return wrap(7, 7, `<path d="M2 0V7" stroke="${d}" stroke-width="2.4" opacity=".6"/>`);
      case "dots": return wrap(24, 24, `<circle cx="6" cy="6" r="3.4" fill="#fff" opacity=".85"/><circle cx="18" cy="18" r="3.4" fill="#ffe08a" opacity=".85"/>`);
      default: return "";
    }
  }

  function details(type, color) {
    const d = shade(color, -0.32), dd = shade(color, -0.6), l = shade(color, 0.3);
    const line = `fill="none" stroke="${dd}" stroke-width="2.4" stroke-linecap="round"`;
    switch (type) {
      case "tee":
      case "sweater":
        return `<path d="M70 25 Q100 34 130 25 Q100 48 70 25Z" fill="${dd}"/><path d="M68 25 Q100 54 132 25" fill="none" stroke="${d}" stroke-width="6"/>`;
      case "hoodie":
        return `<path d="M62 38 Q58 3 100 3 Q142 3 138 38 Q124 60 100 66 Q76 60 62 38Z" fill="${shade(color, -0.12)}" stroke="${dd}" stroke-width="2.4"/>
          <path d="M76 34 Q76 14 100 14 Q124 14 124 34 Q114 48 100 54 Q86 48 76 34Z" fill="${dd}"/>
          <path d="M88 60 V98 M112 60 V92" stroke="#f4f4f8" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M70 142 H130 L140 180 H60 Z" fill="${shade(color, -0.12)}" stroke="${dd}" stroke-width="2.4" stroke-linejoin="round"/>`;
      case "shirt":
        return `<path d="M72 25 Q100 34 128 25 L100 48Z" fill="${dd}"/>
          <path d="M100 48 V207" ${line}/>
          <path d="M70 25 L64 42 L84 60 L100 47Z M130 25 L136 42 L116 60 L100 47Z" fill="${l}" stroke="${dd}" stroke-width="2.4" stroke-linejoin="round"/>
          <g fill="#f8f8fb" stroke="${dd}"><circle cx="100" cy="76" r="3.4"/><circle cx="100" cy="106" r="3.4"/><circle cx="100" cy="136" r="3.4"/><circle cx="100" cy="166" r="3.4"/></g>
          <path d="M114 88 H140 V112 L127 119 L114 112Z" ${line}/>`;
      case "jacket":
        return `<path d="M72 25 L100 96 L128 25 Q100 34 72 25Z" fill="${dd}"/>
          <path d="M70 24 L56 46 L82 74 L100 98 L78 30Z M130 24 L144 46 L118 74 L100 98 L122 30Z" fill="${l}" stroke="${dd}" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M100 98 V206" stroke="#e8e2cf" stroke-width="4.5" stroke-dasharray="3 2.4"/>
          <path d="M62 140 L82 132 M138 140 L118 132" stroke="${dd}" stroke-width="4" stroke-linecap="round"/>`;
      case "pants":
        return `<path d="M54 14 H146 L147.500 31 H52.500Z" fill="${d}"/>
          <path d="M100 31 V88 M100 70 Q114 66 114 32 M56 48 Q74 48 78 31 M144 48 Q126 48 122 31" ${line}/>
          <circle cx="100" cy="22.500" r="4" fill="#e8c46a"/>`;
      case "dress":
        return `<path d="M74 96 Q100 104 126 96 L124 86 Q100 94 76 86Z" fill="${d}"/>`;
      default:
        return `<path d="M78 58 Q100 82 122 58Z" fill="${dd}"/>`;
    }
  }

  /* spec = { category | type, color, pattern, seed } */
  function svg(spec) {
    const type = spec.type || typeOf(spec.category);
    const color = resolveColor(spec.color, spec.seed || spec.category);
    const shape = SHAPES[type];
    const id = ++uid;
    const pattern = patternDef(String(spec.pattern || "").trim().toLowerCase(), id, color);
    // الملابس الغامقة تأخذ حدوداً فاتحة حتى تبقى واضحة على الخلفية الداكنة
    const edge = luminance(color) < 0.32 ? shade(color, 0.38) : shade(color, -0.55);
    return `<svg class="garment" viewBox="0 0 200 220" aria-hidden="true" focusable="false">
      <defs>${pattern}<linearGradient id="g${id}" x1="0" x2="1" y1="0" y2=".5"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs>
      <path d="${shape.body}" fill="${color}"/>
      ${pattern ? `<path d="${shape.body}" fill="url(#p${id})"/>` : ""}
      ${shape.dark ? `<path d="${shape.dark}" fill="${shade(color, -0.25)}"/>` : ""}
      <path d="${shape.body}" fill="url(#g${id})"/>
      <path d="${shape.folds}" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="4" stroke-linecap="round"/>
      <path d="${shape.body}" fill="none" stroke="${edge}" stroke-width="3" stroke-linejoin="round"/>
      ${details(type, color)}
    </svg>`;
  }

  const FILLERS = ["tee", "hoodie", "shirt", "pants", "sweater", "jacket", "dress"];
  const FILLER_PATTERNS = ["", "", "stripes", "plaid", "denim", "knit", "dots", "cord"];

  /* قطعة شكلية تملأ الكومة بصرياً فقط */
  function filler(i) {
    return svg({ type: FILLERS[(i * 3) % FILLERS.length], color: PALETTE[(i * 7 + 3) % PALETTE.length], pattern: FILLER_PATTERNS[(i * 5) % FILLER_PATTERNS.length] });
  }

  return { svg, filler };
})();
