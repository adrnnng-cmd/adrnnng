// Article-only dataset, calculator, and holdings table.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  var LEVEL = 5348.86;
  var W = {
    "005930": { kospi: 29.26, ewy: 21.08, name: "三星電子" },
    "000660": { kospi: 21.07, ewy: 22.81, name: "SK海力士" },
    both: { kospi: 50.33, ewy: 43.89, name: "三星電子＋SK海力士" }
  };
  var stockEl = document.getElementById("calc-stock");
  var mvEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-points");
  var ewyEl = document.getElementById("calc-ewy");
  var hintEl = document.getElementById("calc-hint");
  function fmt(n) { return (Math.round(n * 100) / 100).toFixed(2); }
  function run() {
    if (!stockEl || !mvEl || !outEl || !ewyEl) return;
    var row = W[stockEl.value] || W.both;
    var m = parseFloat(mvEl.value);
    if (!isFinite(m)) return;
    var pts = LEVEL * (row.kospi / 100) * (m / 100);
    var ewy = row.ewy * (m / 100);
    var sign = pts < 0 ? "−" : "";
    var esign = ewy < 0 ? "−" : "";
    outEl.textContent = sign + fmt(Math.abs(pts)) + " 點";
    ewyEl.textContent = esign + fmt(Math.abs(ewy)) + "%";
    if (hintEl) {
      hintEl.textContent = "以 2026 年 12 月 2 日收市 5,348.86 點 × " + row.name + " 寬基市值估算權重 " + row.kospi.toFixed(2) + "%；EWY 用 2026 年 11 月 30 日官方權重 " + row.ewy.toFixed(2) + "% × 升跌 " + fmt(m) + "%。簡化估算，不是官方貢獻點數，亦不是投資建議。";
    }
  }
  if (stockEl) stockEl.addEventListener("change", run);
  if (mvEl) mvEl.addEventListener("input", run);
  run();
})();

(function () {
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var DATA = [{"code":"000660","name":"SK海力士","nameEn":"SK HYNIX","sector":"資訊科技","weight":22.81},{"code":"005930","name":"三星電子","nameEn":"SAMSUNG ELECTRONICS LTD","sector":"資訊科技","weight":21.08},{"code":"402340","name":"SK Square","nameEn":"SK SQUARE","sector":"工業","weight":2.77},{"code":"105560","name":"KB金融集團","nameEn":"KB FINANCIAL GROUP","sector":"金融","weight":2.18},{"code":"009150","name":"三星電機","nameEn":"SAMSUNG ELECTRO MECHANICS","sector":"資訊科技","weight":2.17},{"code":"068270","name":"Celltrion","nameEn":"CELLTRION","sector":"醫療保健","weight":1.7},{"code":"055550","name":"新韓金融","nameEn":"SHINHAN FINANCIAL GROUP","sector":"金融","weight":1.65},{"code":"005380","name":"現代汽車","nameEn":"HYUNDAI MOTOR","sector":"非必需消費","weight":1.57},{"code":"086790","name":"韓亞金融","nameEn":"HANA FINANCIAL GROUP","sector":"金融","weight":1.55},{"code":"006400","name":"三星SDI","nameEn":"SAMSUNG SDI LTD","sector":"資訊科技","weight":1.37},{"code":"035420","name":"NAVER","nameEn":"NAVER","sector":"通訊服務","weight":1.18},{"code":"316140","name":"友利金融","nameEn":"WOORI FINANCIAL GROUP INC","sector":"金融","weight":1.12},{"code":"028260","name":"三星物產","nameEn":"SAMSUNG C&T CORP","sector":"工業","weight":1.12},{"code":"000270","name":"起亞","nameEn":"KIA CORPORATION","sector":"非必需消費","weight":1.11},{"code":"032830","name":"三星人壽","nameEn":"SAMSUNG LIFE LTD","sector":"金融","weight":1.11},{"code":"012450","name":"韓華宇航","nameEn":"HANWHA AEROSPACE LTD","sector":"工業","weight":1.05},{"code":"012330","name":"現代摩比斯","nameEn":"HYUNDAI MOBIS LTD","sector":"非必需消費","weight":1.04},{"code":"033780","name":"KT&G","nameEn":"KT&G CORP","sector":"主要消費","weight":0.97},{"code":"000810","name":"三星火災","nameEn":"SAMSUNG FIRE & MARINE INSURANCE LT","sector":"金融","weight":0.97},{"code":"207940","name":"三星生物製劑","nameEn":"SAMSUNG BIOLOGICS","sector":"醫療保健","weight":0.97},{"code":"034020","name":"斗山能源","nameEn":"DOOSAN ENERBILITY LTD","sector":"工業","weight":0.95},{"code":"005490","name":"浦項控股","nameEn":"POSCO","sector":"原材料","weight":0.93},{"code":"066570","name":"LG電子","nameEn":"LG ELECTRONICS INC","sector":"非必需消費","weight":0.92},{"code":"373220","name":"LG能源解決方案","nameEn":"LG ENERGY SOLUTION LTD","sector":"工業","weight":0.88},{"code":"034730","name":"SK集團","nameEn":"SK INC","sector":"工業","weight":0.87},{"code":"138040","name":"Meritz金融","nameEn":"MERITZ FINANCIAL GROUP INC","sector":"金融","weight":0.79},{"code":"086280","name":"現代格羅維斯","nameEn":"HYUNDAI GLOVIS LTD","sector":"工業","weight":0.69},{"code":"018260","name":"三星SDS","nameEn":"SAMSUNG SDS","sector":"資訊科技","weight":0.67},{"code":"035720","name":"Kakao","nameEn":"KAKAO","sector":"通訊服務","weight":0.67},{"code":"003490","name":"大韓航空","nameEn":"KOREAN AIR LINES","sector":"工業","weight":0.66},{"code":"003550","name":"LG","nameEn":"LG","sector":"工業","weight":0.65},{"code":"051910","name":"LG化學","nameEn":"LG CHEM LTD","sector":"原材料","weight":0.64},{"code":"196170","name":"Alteogen","nameEn":"ALTEOGEN INC","sector":"醫療保健","weight":0.64},{"code":"011200","name":"HMM","nameEn":"HMM LTD","sector":"工業","weight":0.62},{"code":"005830","name":"DB保險","nameEn":"DB INSURANCE LTD","sector":"金融","weight":0.62},{"code":"009540","name":"HD韓國造船海洋","nameEn":"HD KOREA SHIPBUILDING & OFFSHORE E","sector":"工業","weight":0.62},{"code":"003230","name":"三養食品","nameEn":"SAM YANG FOODS INC","sector":"主要消費","weight":0.6},{"code":"278470","name":"APR","nameEn":"APR LTD","sector":"主要消費","weight":0.59},{"code":"010140","name":"三星重工","nameEn":"SAMSUNG HEAVY INDUSTRIES LTD","sector":"工業","weight":0.58},{"code":"010120","name":"LS ELECTRIC","nameEn":"LS ELECTRIC LTD","sector":"工業","weight":0.58},{"code":"090430","name":"愛茉莉太平洋","nameEn":"AMOREPACIFIC","sector":"主要消費","weight":0.57},{"code":"000100","name":"柳韓洋行","nameEn":"YUHAN","sector":"醫療保健","weight":0.57},{"code":"298040","name":"曉星重工","nameEn":"HYOSUNG HEAVY INDUSTRIES CORP","sector":"工業","weight":0.57},{"code":"267260","name":"HD現代電氣","nameEn":"HD HYUNDAI ELECTRIC","sector":"工業","weight":0.56},{"code":"003670","name":"POSCO Future-M","nameEn":"POSCO FUTURE M LTD","sector":"工業","weight":0.56},{"code":"024110","name":"企業銀行","nameEn":"INDUSTRIAL BANK OF KOREA","sector":"金融","weight":0.55},{"code":"323410","name":"Kakao Bank","nameEn":"KAKAOBANK","sector":"金融","weight":0.55},{"code":"047810","name":"韓國航空宇宙","nameEn":"KOREA AEROSPACE INDUSTRIES","sector":"工業","weight":0.54},{"code":"086520","name":"EcoPro","nameEn":"ECOPRO LTD","sector":"工業","weight":0.53},{"code":"259960","name":"KRAFTON","nameEn":"KRAFTON","sector":"通訊服務","weight":0.53}];
  var MAXW = 0;
  for (var i = 0; i < DATA.length; i++) { if (DATA[i].weight > MAXW) MAXW = DATA[i].weight; }
  var qEl = document.getElementById("q-search");
  var secEl = document.getElementById("sector-filter");
  var resetBtn = document.getElementById("reset-filters");
  var bodyEl = document.getElementById("holdings-body");
  var countEl = document.getElementById("table-count");
  function render() {
    if (!bodyEl) return;
    var q = (qEl && qEl.value ? qEl.value : "").trim().toLowerCase();
    var sec = secEl ? secEl.value : "";
    var list = DATA.filter(function (r) {
      if (sec && r.sector !== sec) return false;
      if (!q) return true;
      var hay = (r.code + " " + r.name + " " + r.nameEn + " " + r.sector).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    bodyEl.innerHTML = list.map(function (r, i) {
      var bar = Math.max(0, Math.min(100, (r.weight / MAXW) * 100));
      return "<tr>" +
        '<td class="num">' + (i + 1) + "</td>" +
        '<td class="mono">' + esc(r.code) + "</td>" +
        '<td class="cell-wrap">' + esc(r.name) + '<div class="muted" style="font-size:12px">' + esc(r.nameEn) + "</div></td>" +
        '<td class="cell-wrap">' + esc(r.sector) + "</td>" +
        '<td class="num"><span class="wcell"><span class="num">' + r.weight.toFixed(2) +
        '%</span><span class="wmini" aria-hidden="true"><i style="width:' + bar.toFixed(2) + '%"></i></span></span></td>' +
        "</tr>";
    }).join("");
    var wsum = list.reduce(function (s, r) { return s + r.weight; }, 0);
    if (countEl) countEl.textContent = "顯示 " + list.length + "／50 隻 · 權重合計 " + wsum.toFixed(2) + "%";
  }
  if (qEl) qEl.addEventListener("input", render);
  if (secEl) secEl.addEventListener("change", render);
  if (resetBtn) resetBtn.addEventListener("click", function () {
    if (qEl) qEl.value = "";
    if (secEl) secEl.value = "";
    render();
  });
  render();
})();
