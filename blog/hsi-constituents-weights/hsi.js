// Article-only dataset, point-impact calculator, and 95-stock table.
// Shared TOC highlighting lives in /assets/js/blog.js.
const HSI95 = [{"code":"0005","name":"滙豐控股","sector":"金融業","faf":100,"fafChanged":false,"pre":7.37,"post":8.0},{"code":"0939","name":"建設銀行(H)","sector":"金融業","faf":40,"fafChanged":false,"pre":6.46,"post":6.21},{"code":"1299","name":"友邦保險","sector":"金融業","faf":100,"fafChanged":false,"pre":5.09,"post":4.88},{"code":"1398","name":"工商銀行(H)","sector":"金融業","faf":95,"fafChanged":false,"pre":4.18,"post":4.02},{"code":"0388","name":"香港交易所","sector":"金融業","faf":95,"fafChanged":false,"pre":2.89,"post":2.78},{"code":"3988","name":"中國銀行(H)","sector":"金融業","faf":85,"fafChanged":false,"pre":2.86,"post":2.74},{"code":"2318","name":"中國平安(H)","sector":"金融業","faf":90,"fafChanged":false,"pre":2.17,"post":2.09},{"code":"3968","name":"招商銀行(H)","sector":"金融業","faf":85,"fafChanged":false,"pre":1.35,"post":1.3},{"code":"2388","name":"中銀香港","sector":"金融業","faf":35,"fafChanged":false,"pre":1.15,"post":1.1},{"code":"2628","name":"中國人壽(H)","sector":"金融業","faf":100,"fafChanged":false,"pre":1.07,"post":1.03},{"code":"9988","name":"阿里巴巴 - W","sector":"非必需性消費及必需性消費","faf":100,"fafChanged":false,"pre":6.72,"post":8.0},{"code":"3690","name":"美團 - W","sector":"非必需性消費及必需性消費","faf":90,"fafChanged":false,"pre":2.49,"post":2.4},{"code":"1211","name":"比亞迪股份(H)","sector":"非必需性消費及必需性消費","faf":100,"fafChanged":false,"pre":1.51,"post":1.45},{"code":"0669","name":"創科實業","sector":"非必需性消費及必需性消費","faf":80,"fafChanged":false,"pre":1.3,"post":1.24},{"code":"9888","name":"百度集團 - W","sector":"非必需性消費及必需性消費","faf":80,"fafChanged":true,"pre":0.7,"post":0.95},{"code":"9618","name":"京東集團 - SW","sector":"非必需性消費及必需性消費","faf":55,"fafChanged":false,"pre":0.97,"post":0.93},{"code":"9961","name":"攜程集團 - S","sector":"非必需性消費及必需性消費","faf":50,"fafChanged":false,"pre":0.76,"post":0.73},{"code":"2020","name":"安踏體育","sector":"非必需性消費及必需性消費","faf":50,"fafChanged":false,"pre":0.73,"post":0.71},{"code":"9992","name":"泡泡瑪特","sector":"非必需性消費及必需性消費","faf":55,"fafChanged":false,"pre":0.68,"post":0.65},{"code":"9633","name":"農夫山泉(H)","sector":"非必需性消費及必需性消費","faf":40,"fafChanged":false,"pre":0.6,"post":0.57},{"code":"0175","name":"吉利汽車","sector":"非必需性消費及必需性消費","faf":60,"fafChanged":false,"pre":0.56,"post":0.54},{"code":"1024","name":"快手 - W","sector":"非必需性消費及必需性消費","faf":75,"fafChanged":true,"pre":0.47,"post":0.48},{"code":"0027","name":"銀河娛樂","sector":"非必需性消費及必需性消費","faf":50,"fafChanged":true,"pre":0.42,"post":0.45},{"code":"2319","name":"蒙牛乳業","sector":"非必需性消費及必需性消費","faf":80,"fafChanged":false,"pre":0.46,"post":0.44},{"code":"0300","name":"美的集團(H)","sector":"非必需性消費及必需性消費","faf":95,"fafChanged":false,"pre":0.41,"post":0.39},{"code":"0066","name":"港鐵公司","sector":"非必需性消費及必需性消費","faf":30,"fafChanged":false,"pre":0.39,"post":0.37},{"code":"0288","name":"萬洲國際","sector":"非必需性消費及必需性消費","faf":65,"fafChanged":false,"pre":0.37,"post":0.35},{"code":"2015","name":"理想汽車 - W","sector":"非必需性消費及必需性消費","faf":60,"fafChanged":true,"pre":0.4,"post":0.35},{"code":"6690","name":"海爾智家(H)","sector":"非必需性消費及必需性消費","faf":85,"fafChanged":false,"pre":0.34,"post":0.33},{"code":"9901","name":"新東方 - S","sector":"非必需性消費及必需性消費","faf":50,"fafChanged":false,"pre":0.23,"post":0.22},{"code":"2313","name":"申洲國際","sector":"非必需性消費及必需性消費","faf":55,"fafChanged":false,"pre":0.22,"post":0.22},{"code":"0291","name":"華潤啤酒","sector":"非必需性消費及必需性消費","faf":50,"fafChanged":false,"pre":0.22,"post":0.21},{"code":"0322","name":"康師傅控股","sector":"非必需性消費及必需性消費","faf":35,"fafChanged":false,"pre":0.17,"post":0.17},{"code":"2331","name":"李寧","sector":"非必需性消費及必需性消費","faf":85,"fafChanged":true,"pre":0.18,"post":0.17},{"code":"6862","name":"海底撈","sector":"非必需性消費及必需性消費","faf":40,"fafChanged":true,"pre":0.13,"post":0.14},{"code":"1929","name":"周大福","sector":"非必需性消費及必需性消費","faf":20,"fafChanged":false,"pre":0.15,"post":0.14},{"code":"1928","name":"金沙中國有限公司","sector":"非必需性消費及必需性消費","faf":25,"fafChanged":true,"pre":0.16,"post":0.13},{"code":"6181","name":"老鋪黃金(H)","sector":"非必需性消費及必需性消費","faf":45,"fafChanged":false,"pre":0.12,"post":0.11},{"code":"1044","name":"恒安國際","sector":"非必需性消費及必需性消費","faf":55,"fafChanged":false,"pre":0.09,"post":0.09},{"code":"1876","name":"百威亞太","sector":"非必需性消費及必需性消費","faf":15,"fafChanged":false,"pre":0.08,"post":0.08},{"code":"0700","name":"騰訊控股","sector":"資訊科技業","faf":70,"fafChanged":false,"pre":7.35,"post":8.0},{"code":"1810","name":"小米集團 - W","sector":"資訊科技業","faf":70,"fafChanged":false,"pre":3.42,"post":3.29},{"code":"9999","name":"網易","sector":"資訊科技業","faf":55,"fafChanged":false,"pre":2.12,"post":2.04},{"code":"0981","name":"中芯國際","sector":"資訊科技業","faf":85,"fafChanged":true,"pre":1.42,"post":1.55},{"code":"0992","name":"聯想集團","sector":"資訊科技業","faf":60,"fafChanged":false,"pre":0.82,"post":0.81},{"code":"1347","name":"華虹宏力","sector":"資訊科技業","faf":60,"fafChanged":false,"pre":0.4,"post":0.38},{"code":"2382","name":"舜宇光學科技","sector":"資訊科技業","faf":65,"fafChanged":false,"pre":0.27,"post":0.26},{"code":"0285","name":"比亞迪電子","sector":"資訊科技業","faf":35,"fafChanged":false,"pre":0.1,"post":0.09},{"code":"0883","name":"中國海洋石油","sector":"能源業、原材料業、工業及綜合事業","faf":35,"fafChanged":false,"pre":2.22,"post":2.13},{"code":"0857","name":"中國石油股份(H)","sector":"能源業、原材料業、工業及綜合事業","faf":100,"fafChanged":false,"pre":1.39,"post":1.34},{"code":"0001","name":"長和","sector":"能源業、原材料業、工業及綜合事業","faf":70,"fafChanged":false,"pre":1.18,"post":1.13},{"code":"2899","name":"紫金礦業(H)","sector":"能源業、原材料業、工業及綜合事業","faf":100,"fafChanged":false,"pre":0.93,"post":0.89},{"code":"1088","name":"中國神華(H)","sector":"能源業、原材料業、工業及綜合事業","faf":95,"fafChanged":false,"pre":0.89,"post":0.85},{"code":"0386","name":"中國石油化工股份(H)","sector":"能源業、原材料業、工業及綜合事業","faf":95,"fafChanged":false,"pre":0.69,"post":0.66},{"code":"3750","name":"寧德時代(H)","sector":"能源業、原材料業、工業及綜合事業","faf":95,"fafChanged":false,"pre":0.49,"post":0.47},{"code":"0267","name":"中信股份","sector":"能源業、原材料業、工業及綜合事業","faf":20,"fafChanged":false,"pre":0.47,"post":0.45},{"code":"2057","name":"中通快遞 - W","sector":"能源業、原材料業、工業及綜合事業","faf":55,"fafChanged":true,"pre":0.41,"post":0.43},{"code":"1378","name":"中國宏橋","sector":"能源業、原材料業、工業及綜合事業","faf":35,"fafChanged":false,"pre":0.4,"post":0.38},{"code":"1519","name":"極兔速遞 - W","sector":"能源業、原材料業、工業及綜合事業","faf":70,"fafChanged":false,"pre":0.39,"post":0.37},{"code":"2338","name":"濰柴動力(H)","sector":"能源業、原材料業、工業及綜合事業","faf":100,"fafChanged":false,"pre":0.27,"post":0.26},{"code":"3993","name":"洛陽鉬業(H)","sector":"能源業、原材料業、工業及綜合事業","faf":95,"fafChanged":false,"pre":0.26,"post":0.25},{"code":"2618","name":"京東物流","sector":"能源業、原材料業、工業及綜合事業","faf":40,"fafChanged":false,"pre":0.17,"post":0.16},{"code":"2600","name":"中國鋁業(H)","sector":"能源業、原材料業、工業及綜合事業","faf":95,"fafChanged":false,"pre":0.15,"post":0.14},{"code":"0316","name":"東方海外國際","sector":"能源業、原材料業、工業及綜合事業","faf":20,"fafChanged":false,"pre":0.13,"post":0.12},{"code":"0868","name":"信義玻璃","sector":"能源業、原材料業、工業及綜合事業","faf":40,"fafChanged":true,"pre":0.11,"post":0.09},{"code":"0968","name":"信義光能","sector":"能源業、原材料業、工業及綜合事業","faf":50,"fafChanged":false,"pre":0.05,"post":0.05},{"code":"0941","name":"中國移動","sector":"電訊業及公用事業","faf":30,"fafChanged":false,"pre":3.21,"post":3.09},{"code":"0002","name":"中電控股","sector":"電訊業及公用事業","faf":65,"fafChanged":false,"pre":0.86,"post":0.83},{"code":"0006","name":"電能實業","sector":"電訊業及公用事業","faf":65,"fafChanged":false,"pre":0.59,"post":0.57},{"code":"0003","name":"香港中華煤氣","sector":"電訊業及公用事業","faf":60,"fafChanged":false,"pre":0.53,"post":0.51},{"code":"0728","name":"中國電信(H)","sector":"電訊業及公用事業","faf":95,"fafChanged":false,"pre":0.38,"post":0.36},{"code":"1038","name":"長江基建集團","sector":"電訊業及公用事業","faf":25,"fafChanged":false,"pre":0.29,"post":0.28},{"code":"0836","name":"華潤電力","sector":"電訊業及公用事業","faf":40,"fafChanged":false,"pre":0.27,"post":0.26},{"code":"0762","name":"中國聯通","sector":"電訊業及公用事業","faf":25,"fafChanged":true,"pre":0.21,"post":0.26},{"code":"2688","name":"新奧能源","sector":"電訊業及公用事業","faf":65,"fafChanged":true,"pre":0.26,"post":0.23},{"code":"6160","name":"百濟神州","sector":"醫療保健業","faf":85,"fafChanged":false,"pre":1.9,"post":1.82},{"code":"2269","name":"藥明生物","sector":"醫療保健業","faf":95,"fafChanged":false,"pre":1.12,"post":1.07},{"code":"1801","name":"信達生物","sector":"醫療保健業","faf":95,"fafChanged":false,"pre":0.88,"post":0.85},{"code":"2359","name":"藥明康德(H)","sector":"醫療保健業","faf":100,"fafChanged":false,"pre":0.66,"post":0.63},{"code":"1093","name":"石藥集團","sector":"醫療保健業","faf":70,"fafChanged":false,"pre":0.41,"post":0.4},{"code":"1177","name":"中國生物製藥","sector":"醫療保健業","faf":55,"fafChanged":false,"pre":0.36,"post":0.34},{"code":"3692","name":"翰森製藥","sector":"醫療保健業","faf":25,"fafChanged":false,"pre":0.32,"post":0.3},{"code":"6618","name":"京東健康","sector":"醫療保健業","faf":35,"fafChanged":false,"pre":0.25,"post":0.24},{"code":"1099","name":"國藥控股(H)","sector":"醫療保健業","faf":95,"fafChanged":true,"pre":0.15,"post":0.13},{"code":"0241","name":"阿里健康","sector":"醫療保健業","faf":40,"fafChanged":false,"pre":0.11,"post":0.11},{"code":"0016","name":"新鴻基地產","sector":"地產建築業","faf":50,"fafChanged":false,"pre":1.02,"post":0.98},{"code":"0823","name":"領展房產基金","sector":"地產建築業","faf":100,"fafChanged":false,"pre":0.68,"post":0.65},{"code":"1113","name":"長實集團","sector":"地產建築業","faf":55,"fafChanged":false,"pre":0.62,"post":0.59},{"code":"1109","name":"華潤置地","sector":"地產建築業","faf":45,"fafChanged":false,"pre":0.61,"post":0.58},{"code":"1997","name":"九龍倉置業","sector":"地產建築業","faf":55,"fafChanged":false,"pre":0.34,"post":0.33},{"code":"0688","name":"中國海外發展","sector":"地產建築業","faf":35,"fafChanged":false,"pre":0.29,"post":0.28},{"code":"0012","name":"恒基地產","sector":"地產建築業","faf":30,"fafChanged":false,"pre":0.27,"post":0.26},{"code":"1209","name":"華潤萬象生活","sector":"地產建築業","faf":30,"fafChanged":false,"pre":0.17,"post":0.16},{"code":"0101","name":"恒隆地產","sector":"地產建築業","faf":35,"fafChanged":false,"pre":0.07,"post":0.07},{"code":"0960","name":"龍湖集團","sector":"地產建築業","faf":35,"fafChanged":false,"pre":0.06,"post":0.05}];

(function () {
  var CLOSE = 22902.43;

  var stockEl = document.getElementById("calc-stock");
  var wtEl = document.getElementById("calc-weight");
  var mvEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-points");
  var hintEl = document.getElementById("calc-hint");

  function calc() {
    if (!wtEl || !mvEl || !outEl) return;
    var w = parseFloat(wtEl.value);
    var m = parseFloat(mvEl.value);
    if (!isFinite(w) || !isFinite(m)) {
      outEl.textContent = "—";
      return;
    }
    var pts = CLOSE * (w / 100) * (m / 100);
    var sign = pts > 0 ? "+" : pts < 0 ? "−" : "";
    outEl.textContent = sign + Math.abs(pts).toFixed(2) + " 點";
    var name = "自訂權重";
    if (stockEl && stockEl.selectedIndex >= 0) {
      var opt = stockEl.options[stockEl.selectedIndex];
      if (Math.abs(parseFloat(opt.getAttribute("data-weight")) - w) < 0.001) {
        name = opt.getAttribute("data-name") || name;
      }
    }
    if (hintEl) {
      hintEl.textContent = "以 2026 年 11 月 30 日收市 22,902.43 點估算：權重 " + w.toFixed(2) + "% × 升跌 " + m + "%。簡化估算，不等於官方貢獻點數。";
    }
  }
  if (stockEl) {
    stockEl.addEventListener("change", function () {
      var opt = stockEl.options[stockEl.selectedIndex];
      if (opt && wtEl) wtEl.value = opt.getAttribute("data-weight");
      calc();
    });
  }
  if (wtEl) wtEl.addEventListener("input", calc);
  if (mvEl) mvEl.addEventListener("input", calc);
  calc();

  var DATA = HSI95;
  var SHORT = {
    "金融業": "金融",
    "非必需性消費及必需性消費": "消費",
    "資訊科技業": "資訊科技",
    "能源業、原材料業、工業及綜合事業": "能源工業",
    "電訊業及公用事業": "電訊公用",
    "醫療保健業": "醫療",
    "地產建築業": "地產"
  };
  var KEY = {
    "金融業": "fin",
    "非必需性消費及必需性消費": "con",
    "資訊科技業": "it",
    "能源業、原材料業、工業及綜合事業": "egy",
    "電訊業及公用事業": "tel",
    "醫療保健業": "hlth",
    "地產建築業": "prop"
  };
  var qEl = document.getElementById("q");
  var secEl = document.getElementById("sector");
  var fafEl = document.getElementById("only-faf");
  var countEl = document.getElementById("count");
  var tbody = document.getElementById("hsi-body");
  var sortKey = "post";
  var sortBtns = document.querySelectorAll("[data-sort]");

  function fmt(n) { return Number(n).toFixed(2); }
  function deltaOf(r) { return Math.round((Number(r.post) - Number(r.pre)) * 100) / 100; }

  function rowHTML(r) {
    var d = deltaOf(r);
    var dcls = d > 0 ? "up" : d < 0 ? "down" : "flat";
    var dtxt = d > 0 ? ("+" + fmt(d) + "%") : d < 0 ? (fmt(d) + "%") : "0.00%";
    var faf = r.faf + (r.fafChanged ? ' <span class="pill-faf">FAF</span>' : "");
    var bar = Math.min(100, Number(r.post) / 8 * 100);
    var short = SHORT[r.sector] || r.sector;
    var key = KEY[r.sector] || "fin";
    return "<tr>" +
      '<td class="c-code num">' + r.code + "</td>" +
      '<td class="c-name">' + r.name + "</td>" +
      '<td class="c-sec"><span class="spill spill-' + key + '" title="' + r.sector + '">' + short + "</span></td>" +
      '<td class="c-faf r">' + faf + "</td>" +
      '<td class="c-pre r num">' + fmt(r.pre) + "</td>" +
      '<td class="c-post"><span class="wcell"><span class="num">' + fmt(r.post) + '</span><span class="wmini" aria-hidden="true"><i style="width:' + bar.toFixed(2) + '%"></i></span></span></td>' +
      '<td class="c-delta r"><span class="dpill ' + dcls + '">' + dtxt + "</span></td>" +
      "</tr>";
  }

  function filtered() {
    var q = (qEl && qEl.value ? qEl.value : "").trim().toLowerCase();
    var sector = secEl ? secEl.value : "全部行業";
    var only = fafEl && fafEl.checked;
    var out = DATA.filter(function (r) {
      if (sector !== "全部行業" && r.sector !== sector) return false;
      if (only && !r.fafChanged) return false;
      if (!q) return true;
      var loose = String(Number(r.code));
      var short = (SHORT[r.sector] || "").toLowerCase();
      return r.code.toLowerCase().indexOf(q) !== -1 ||
        loose.indexOf(q) !== -1 ||
        r.name.toLowerCase().indexOf(q) !== -1 ||
        r.sector.toLowerCase().indexOf(q) !== -1 ||
        short.indexOf(q) !== -1;
    });
    out.sort(function (a, b) {
      if (sortKey === "code") return a.code.localeCompare(b.code);
      if (sortKey === "faf") return b.faf - a.faf || b.post - a.post;
      if (sortKey === "pre") return b.pre - a.pre || a.code.localeCompare(b.code);
      if (sortKey === "delta") return deltaOf(b) - deltaOf(a) || b.post - a.post;
      return b.post - a.post || a.code.localeCompare(b.code);
    });
    return out;
  }

  function render() {
    if (!tbody) return;
    var list = filtered();
    tbody.innerHTML = list.map(rowHTML).join("");
    if (countEl) countEl.textContent = "現正顯示 " + list.length + " / " + DATA.length + " 隻。";
  }

  if (qEl) qEl.addEventListener("input", render);
  if (secEl) secEl.addEventListener("change", render);
  if (fafEl) fafEl.addEventListener("change", render);
  sortBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      sortKey = b.getAttribute("data-sort");
      sortBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      render();
    });
  });
  var reset = document.getElementById("reset");
  if (reset) reset.addEventListener("click", function () {
    if (qEl) qEl.value = "";
    if (secEl) secEl.value = "全部行業";
    if (fafEl) fafEl.checked = false;
    sortKey = "post";
    sortBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-sort") === "post")); });
    render();
  });
  render();
})();
