// Article-only dataset, calculator, and holdings table.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  var LEVEL = 13287.07;
  var stockEl = document.getElementById("calc-stock");
  var wtEl = document.getElementById("calc-weight");
  var mvEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-points");
  var hintEl = document.getElementById("calc-hint");
  function fmt(n) {
    return (Math.round(n * 100) / 100).toFixed(2);
  }
  function run() {
    if (!wtEl || !mvEl || !outEl) return;
    var w = parseFloat(wtEl.value);
    var m = parseFloat(mvEl.value);
    if (!isFinite(w) || !isFinite(m)) return;
    var pts = LEVEL * (w / 100) * (m / 100);
    var sign = pts < 0 ? "−" : "";
    outEl.textContent = sign + fmt(Math.abs(pts)) + " 點";
    if (hintEl) {
      hintEl.textContent = "以 2026 年 12 月 1 日收市 13,287.07 點估算：權重 " + w + "% × 升跌 " + m + "%。簡化估算，不等於官方貢獻點數，亦不是投資建議。";
    }
  }
  if (stockEl) {
    stockEl.addEventListener("change", function () {
      var opt = stockEl.options[stockEl.selectedIndex];
      if (opt && wtEl) wtEl.value = opt.getAttribute("data-weight");
      run();
    });
  }
  if (wtEl) wtEl.addEventListener("input", run);
  if (mvEl) mvEl.addEventListener("input", run);
  run();
})();

(function () {
  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  var DATA = [{"code":"600519","name":"貴州茅台","nameEn":"Kweichow Moutai (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"主要消費","weight":10.01,"status":"現行","added":false},{"code":"300750","name":"寧德時代","nameEn":"Contemporary Amperex Technology (A) (SC SZ)","exchange":"深圳","board":"創業板","sector":"工業","weight":5.24,"status":"現行","added":false},{"code":"600036","name":"招商銀行","nameEn":"China Merchants Bank (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":4.71,"status":"現行","added":false},{"code":"600900","name":"長江電力","nameEn":"China Yangtze Power (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"公用事業","weight":4.13,"status":"現行","added":false},{"code":"601398","name":"工商銀行","nameEn":"Industrial and Commercial Bank of China (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":3.72,"status":"現行","added":false},{"code":"601288","name":"農業銀行","nameEn":"Agricultural Bank of China (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":3.68,"status":"現行","added":false},{"code":"688256","name":"寒武紀","nameEn":"Cambricon Technologies (A) (SC SH)","exchange":"上海","board":"科創板","sector":"資訊科技","weight":3.62,"status":"現行","added":false},{"code":"601318","name":"中國平安","nameEn":"Ping An Insurance (Group) Company Of China (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":3.23,"status":"現行","added":false},{"code":"300308","name":"中際旭創","nameEn":"Zhongji Innolight (A) (SC SZ)","exchange":"深圳","board":"創業板","sector":"資訊科技","weight":2.97,"status":"現行","added":false},{"code":"601899","name":"紫金礦業","nameEn":"Zijin Mining Group (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"原材料","weight":2.75,"status":"現行","added":false},{"code":"601138","name":"工業富聯","nameEn":"Foxconn Industrial Internet (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"資訊科技","weight":2.72,"status":"現行","added":false},{"code":"688041","name":"海光信息","nameEn":"Hygon Information Technology (A) (SC SH)","exchange":"上海","board":"科創板","sector":"資訊科技","weight":2.45,"status":"現行","added":false},{"code":"601166","name":"興業銀行","nameEn":"Industrial Bank (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":2.26,"status":"現行","added":false},{"code":"002594","name":"比亞迪","nameEn":"BYD (A) (SC SZ)","exchange":"深圳","board":"深市主板","sector":"可選消費","weight":2.25,"status":"現行","added":false},{"code":"601328","name":"交通銀行","nameEn":"Bank of Communications (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":2.24,"status":"現行","added":false},{"code":"002371","name":"北方華創","nameEn":"NAURA Technology Group (A) (SC SZ)","exchange":"深圳","board":"深市主板","sector":"資訊科技","weight":2.21,"status":"現行","added":false},{"code":"603259","name":"藥明康德","nameEn":"Wuxi Apptec (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"醫療保健","weight":2.02,"status":"現行","added":false},{"code":"002475","name":"立訊精密","nameEn":"Luxshare Precision Industry (A) (SC SZ)","exchange":"深圳","board":"深市主板","sector":"資訊科技","weight":1.97,"status":"現行","added":false},{"code":"600000","name":"浦發銀行","nameEn":"Shanghai Pudong Development Bank (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":1.84,"status":"現行","added":false},{"code":"601857","name":"中國石油","nameEn":"PetroChina (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"能源","weight":1.78,"status":"現行","added":false},{"code":"600030","name":"中信證券","nameEn":"Citic Securities (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":1.71,"status":"現行","added":false},{"code":"601988","name":"中國銀行","nameEn":"Bank of China (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":1.69,"status":"現行","added":false},{"code":"300502","name":"新易盛","nameEn":"Eoptolink Technology (A) (SC SZ)","exchange":"深圳","board":"創業板","sector":"資訊科技","weight":1.66,"status":"現行","added":false},{"code":"600276","name":"恆瑞醫藥","nameEn":"Jiangsu Hengrui Medicine (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"醫療保健","weight":1.66,"status":"現行","added":false},{"code":"601088","name":"中國神華","nameEn":"China Shenhua Energy (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"能源","weight":1.6,"status":"現行","added":false},{"code":"300059","name":"東方財富","nameEn":"East Money Information (A) (SC SZ)","exchange":"深圳","board":"創業板","sector":"金融","weight":1.58,"status":"現行","added":false},{"code":"000858","name":"五糧液","nameEn":"Wuliangye Yibin (A) (SC SZ)","exchange":"深圳","board":"深市主板","sector":"主要消費","weight":1.51,"status":"現行","added":false},{"code":"601225","name":"陝西煤業","nameEn":"Shaanxi Coal Industry (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"能源","weight":1.46,"status":"現行","added":false},{"code":"600150","name":"中國船舶","nameEn":"China Cssc Holdings (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"工業","weight":1.44,"status":"現行","added":false},{"code":"688012","name":"中微公司","nameEn":"Advanced Micro-Fabrication Equipment (A) (SC SH)","exchange":"上海","board":"科創板","sector":"資訊科技","weight":1.43,"status":"2026年9月調入","added":true},{"code":"601939","name":"建設銀行","nameEn":"China Construction Bank (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":1.4,"status":"現行","added":false},{"code":"601816","name":"京滬高鐵","nameEn":"Beijing-Shanghai High Speed Railway (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"工業","weight":1.32,"status":"現行","added":false},{"code":"601601","name":"中國太保","nameEn":"China Pacific Insurance Group (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":1.25,"status":"現行","added":false},{"code":"601211","name":"國泰海通","nameEn":"Guotai Haitong Securities (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":1.23,"status":"現行","added":false},{"code":"601919","name":"中遠海控","nameEn":"COSCO Shipping Holdings (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"工業","weight":1.2,"status":"現行","added":false},{"code":"603993","name":"洛陽鉬業","nameEn":"CMOC Group (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"原材料","weight":1.18,"status":"現行","added":false},{"code":"601658","name":"郵儲銀行","nameEn":"Postal Savings Bank of China (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":1.02,"status":"現行","added":false},{"code":"600183","name":"生益科技","nameEn":"Shengyi Technology (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"資訊科技","weight":0.97,"status":"2026年9月調入","added":true},{"code":"600028","name":"中國石化","nameEn":"China Petroleum & Chemical (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"能源","weight":0.96,"status":"現行","added":false},{"code":"688008","name":"瀾起科技","nameEn":"Montage Technology (A) (SC SH)","exchange":"上海","board":"科創板","sector":"資訊科技","weight":0.94,"status":"現行","added":false},{"code":"300394","name":"天孚通信","nameEn":"Suzhou TFC Optical Communication (A) (SC SZ)","exchange":"深圳","board":"創業板","sector":"資訊科技","weight":0.9,"status":"現行","added":false},{"code":"000651","name":"格力電器","nameEn":"Gree Electric Appliances Inc of Zhuhai (A) (SC SZ)","exchange":"深圳","board":"深市主板","sector":"可選消費","weight":0.87,"status":"現行","added":false},{"code":"002384","name":"東山精密","nameEn":"Suzhou Dongshan Precision Manufacturing (A) (SC SZ)","exchange":"深圳","board":"深市主板","sector":"資訊科技","weight":0.87,"status":"現行","added":false},{"code":"603986","name":"兆易創新","nameEn":"Gigadevice Semiconductor Beijing (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"資訊科技","weight":0.87,"status":"現行","added":false},{"code":"300274","name":"陽光電源","nameEn":"Sungrow Power Supply (A) (SC SZ)","exchange":"深圳","board":"創業板","sector":"工業","weight":0.84,"status":"現行","added":false},{"code":"000338","name":"濰柴動力","nameEn":"Weichai Power (A) (SC SZ)","exchange":"深圳","board":"深市主板","sector":"工業","weight":0.73,"status":"現行","added":false},{"code":"601998","name":"中信銀行","nameEn":"China Citic Bank (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":0.66,"status":"現行","added":false},{"code":"300476","name":"勝宏科技","nameEn":"Victory Giant Technology (HuiZhou) (A) (SC SZ)","exchange":"深圳","board":"創業板","sector":"資訊科技","weight":0.65,"status":"現行","added":false},{"code":"601319","name":"中國人保","nameEn":"People's Insurance Company Group of China (A) (SC SH)","exchange":"上海","board":"滬市主板","sector":"金融","weight":0.42,"status":"現行","added":false},{"code":"688235","name":"百濟神州","nameEn":"BeOne Medicines (A) (SC SH)","exchange":"上海","board":"科創板","sector":"醫療保健","weight":0.18,"status":"現行","added":false}];
  var MAXW = 10.01;
  var tbody = document.getElementById("a50-body");
  var qEl = document.getElementById("q");
  var secEl = document.getElementById("sector");
  var boardEl = document.getElementById("board");
  var exchEl = document.getElementById("exch");
  var onlyIn = document.getElementById("only-in");
  var resetBtn = document.getElementById("reset");
  var countEl = document.getElementById("count");

  function render() {
    if (!tbody) return;
    var qRaw = (qEl && qEl.value ? qEl.value : "").trim().toLowerCase();
    var sec = secEl ? secEl.value : "";
    var board = boardEl ? boardEl.value : "";
    var exch = exchEl ? exchEl.value : "";
    var addOnly = onlyIn && onlyIn.checked;
    var list = DATA.filter(function (r) {
      if (sec && r.sector !== sec) return false;
      if (board && r.board !== board) return false;
      if (exch && r.exchange !== exch) return false;
      if (addOnly && !r.added) return false;
      if (!qRaw) return true;
      return (
        r.code.toLowerCase().indexOf(qRaw) !== -1 ||
        r.name.toLowerCase().indexOf(qRaw) !== -1 ||
        r.nameEn.toLowerCase().indexOf(qRaw) !== -1 ||
        r.sector.toLowerCase().indexOf(qRaw) !== -1 ||
        r.board.toLowerCase().indexOf(qRaw) !== -1
      );
    });
    tbody.innerHTML = list.map(function (r, i) {
      var bar = Math.max(0, Math.min(100, (r.weight / MAXW) * 100));
      var st = r.added ? '<span class="badge">' + esc(r.status) + "</span>" : esc(r.status);
      return (
        "<tr>" +
        '<td class="num">' + (i + 1) + "</td>" +
        '<td class="mono">' + esc(r.code) + "</td>" +
        '<td class="cell-wrap">' + esc(r.name) + "</td>" +
        '<td class="cell-wrap">' + esc(r.exchange) + "</td>" +
        '<td class="cell-wrap">' + esc(r.board) + "</td>" +
        '<td class="cell-wrap">' + esc(r.sector) + "</td>" +
        '<td class="num"><span class="wcell"><span class="num">' + r.weight.toFixed(2) +
        '%</span><span class="wmini" aria-hidden="true"><i style="width:' + bar.toFixed(2) + '%"></i></span></span></td>' +
        '<td class="cell-wrap">' + st + "</td>" +
        "</tr>"
      );
    }).join("");
    var wsum = list.reduce(function (s, r) { return s + r.weight; }, 0);
    if (countEl) {
      countEl.textContent = "顯示 " + list.length + "／50 隻 · 權重合計 " + wsum.toFixed(2) + "%";
    }
  }

  if (qEl) qEl.addEventListener("input", render);
  if (secEl) secEl.addEventListener("change", render);
  if (boardEl) boardEl.addEventListener("change", render);
  if (exchEl) exchEl.addEventListener("change", render);
  if (onlyIn) onlyIn.addEventListener("change", render);
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (qEl) qEl.value = "";
      if (secEl) secEl.value = "";
      if (boardEl) boardEl.value = "";
      if (exchEl) exchEl.value = "";
      if (onlyIn) onlyIn.checked = false;
      render();
    });
  }
  render();
})();
