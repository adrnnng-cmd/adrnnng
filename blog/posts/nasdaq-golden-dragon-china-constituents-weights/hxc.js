// Article-only weight-impact calculator and holdings table for /blog/nasdaq-golden-dragon-china-constituents-weights/.
// Shared TOC highlighting lives in /assets/js/blog.js.
const HXC_HOLDINGS = [{"rank": 1, "ticker": "YUMC", "name": "百勝中國", "nameEn": "Yum China Holdings Inc", "form": "普通股", "spill": "spill-con", "price": 51.56, "weight": 7.7184, "units": 113581}, {"rank": 2, "ticker": "JD", "name": "京東", "nameEn": "JD.com Inc", "form": "ADR", "spill": "spill-it", "price": 26.25, "weight": 7.5926, "units": 221098}, {"rank": 3, "ticker": "BABA", "name": "阿里巴巴", "nameEn": "Alibaba Group Holding Ltd", "form": "ADR", "spill": "spill-it", "price": 84.72, "weight": 7.4045, "units": 66809}, {"rank": 4, "ticker": "MAAS", "name": "Maase", "nameEn": "Maase Inc", "form": "普通股", "spill": "spill-con", "price": 19.19, "weight": 6.6264, "units": 263955}, {"rank": 5, "ticker": "NTES", "name": "網易", "nameEn": "NetEase Inc", "form": "ADR", "spill": "spill-it", "price": 107.09, "weight": 6.0721, "units": 43343}, {"rank": 6, "ticker": "HTHT", "name": "華住集團", "nameEn": "H World Group Ltd", "form": "ADR", "spill": "spill-it", "price": 52.57, "weight": 5.8848, "units": 85569}, {"rank": 7, "ticker": "BZ", "name": "看準科技", "nameEn": "Kanzhun Ltd", "form": "ADR", "spill": "spill-it", "price": 14.92, "weight": 4.0749, "units": 208775}, {"rank": 8, "ticker": "YMM", "name": "滿幫", "nameEn": "Full Truck Alliance Co Ltd", "form": "ADR", "spill": "spill-it", "price": 9.16, "weight": 3.8343, "units": 319978}, {"rank": 9, "ticker": "TME", "name": "騰訊音樂", "nameEn": "Tencent Music Entertainment Group", "form": "ADR", "spill": "spill-it", "price": 10.18, "weight": 3.8169, "units": 286608}, {"rank": 10, "ticker": "BIDU", "name": "百度", "nameEn": "Baidu Inc", "form": "ADR", "spill": "spill-it", "price": 63.15, "weight": 3.764, "units": 45562}, {"rank": 11, "ticker": "VIPS", "name": "唯品會", "nameEn": "Vipshop Holdings Ltd", "form": "ADR", "spill": "spill-it", "price": 11.5, "weight": 3.7204, "units": 232275}, {"rank": 12, "ticker": "EDU", "name": "新東方", "nameEn": "New Oriental Education & Technology Group Inc", "form": "ADR", "spill": "spill-it", "price": 45.15, "weight": 3.3331, "units": 56431}, {"rank": 13, "ticker": "BEKE", "name": "貝殼", "nameEn": "KE Holdings Inc", "form": "ADR", "spill": "spill-it", "price": 18.02, "weight": 3.224, "units": 136762}, {"rank": 14, "ticker": "TAL", "name": "好未來", "nameEn": "TAL Education Group", "form": "ADR", "spill": "spill-it", "price": 9.97, "weight": 2.9563, "units": 226662}, {"rank": 15, "ticker": "NIO", "name": "蔚來", "nameEn": "NIO Inc", "form": "ADR", "spill": "spill-it", "price": 2.75, "weight": 2.8514, "units": 792605}, {"rank": 16, "ticker": "ATAT", "name": "亞朵", "nameEn": "Atour Lifestyle Holdings Ltd", "form": "ADR", "spill": "spill-it", "price": 38.02, "weight": 2.8289, "units": 56876}, {"rank": 17, "ticker": "ZTO", "name": "中通快遞", "nameEn": "ZTO Express Cayman Inc", "form": "ADR", "spill": "spill-it", "price": 20.23, "weight": 2.7619, "units": 104360}, {"rank": 18, "ticker": "LI", "name": "理想汽車", "nameEn": "Li Auto Inc", "form": "ADR", "spill": "spill-it", "price": 12.24, "weight": 1.995, "units": 124592}, {"rank": 19, "ticker": "XPEV", "name": "小鵬汽車", "nameEn": "XPeng Inc", "form": "ADR", "spill": "spill-it", "price": 10.08, "weight": 1.9097, "units": 144822}, {"rank": 20, "ticker": "ATHM", "name": "汽車之家", "nameEn": "Autohome Inc", "form": "ADR", "spill": "spill-it", "price": 22.86, "weight": 1.2244, "units": 40941}, {"rank": 21, "ticker": "BILI", "name": "嗶哩嗶哩", "nameEn": "Bilibili Inc", "form": "ADR", "spill": "spill-it", "price": 13.02, "weight": 1.2152, "units": 71347}, {"rank": 22, "ticker": "GDS", "name": "萬國數據", "nameEn": "GDS Holdings Ltd", "form": "ADR", "spill": "spill-it", "price": 14.09, "weight": 1.1535, "units": 62581}, {"rank": 23, "ticker": "ZLAB", "name": "再鼎醫藥", "nameEn": "Zai Lab Ltd", "form": "ADR", "spill": "spill-it", "price": 25.0, "weight": 1.0335, "units": 31600}, {"rank": 24, "ticker": "CHA", "name": "霸王茶姬", "nameEn": "Chagee Holdings Ltd", "form": "ADR", "spill": "spill-it", "price": 13.71, "weight": 0.9964, "units": 55553}, {"rank": 25, "ticker": "RLX", "name": "霧芯科技", "nameEn": "RLX Technology Inc", "form": "ADR", "spill": "spill-it", "price": 1.61, "weight": 0.8988, "units": 426743}, {"rank": 26, "ticker": "AIFU", "name": "AIFU", "nameEn": "AIFU Inc", "form": "普通股", "spill": "spill-con", "price": 14.14, "weight": 0.6966, "units": 37656}, {"rank": 27, "ticker": "DQ", "name": "大全能源", "nameEn": "Daqo New Energy Corp", "form": "ADR", "spill": "spill-it", "price": 10.09, "weight": 0.5923, "units": 44875}, {"rank": 28, "ticker": "WRD", "name": "文遠知行", "nameEn": "WeRide Inc", "form": "ADR", "spill": "spill-it", "price": 3.15, "weight": 0.5874, "units": 142545}, {"rank": 29, "ticker": "MOMO", "name": "摯文集團", "nameEn": "Hello Group Inc", "form": "ADR", "spill": "spill-it", "price": 4.1, "weight": 0.5642, "units": 105192}, {"rank": 30, "ticker": "QFIN", "name": "奇富科技", "nameEn": "Qfin Holdings Inc", "form": "ADR", "spill": "spill-it", "price": 6.91, "weight": 0.5613, "units": 62088}, {"rank": 31, "ticker": "DAO", "name": "網易有道", "nameEn": "Youdao Inc", "form": "ADR", "spill": "spill-it", "price": 16.31, "weight": 0.4888, "units": 22908}, {"rank": 32, "ticker": "TIGR", "name": "老虎證券", "nameEn": "Up Fintech Holding Ltd", "form": "ADR", "spill": "spill-it", "price": 4.5, "weight": 0.4842, "units": 82255}, {"rank": 33, "ticker": "FINV", "name": "信也科技", "nameEn": "FinVolution Group", "form": "ADR", "spill": "spill-it", "price": 3.04, "weight": 0.4664, "units": 117288}, {"rank": 34, "ticker": "RERE", "name": "萬物新生", "nameEn": "ATRenew Inc", "form": "ADR", "spill": "spill-it", "price": 3.81, "weight": 0.4594, "units": 92174}, {"rank": 35, "ticker": "WB", "name": "微博", "nameEn": "Weibo Corp", "form": "ADR", "spill": "spill-it", "price": 5.16, "weight": 0.3304, "units": 48946}, {"rank": 36, "ticker": "TUYA", "name": "塗鴉智能", "nameEn": "Tuya Inc", "form": "ADR", "spill": "spill-it", "price": 1.47, "weight": 0.2828, "units": 147045}, {"rank": 37, "ticker": "VNET", "name": "世紀互聯", "nameEn": "Vnet Group Inc", "form": "ADR", "spill": "spill-it", "price": 2.18, "weight": 0.2761, "units": 96803}, {"rank": 38, "ticker": "MNSO", "name": "名創優品", "nameEn": "MINISO Group Holding Ltd", "form": "ADR", "spill": "spill-it", "price": 9.76, "weight": 0.2555, "units": 20009}, {"rank": 39, "ticker": "SOHU", "name": "搜狐", "nameEn": "Sohu.com Ltd", "form": "ADR", "spill": "spill-it", "price": 11.99, "weight": 0.2542, "units": 16207}, {"rank": 40, "ticker": "ANL", "name": "Adlai Nortye", "nameEn": "Adlai Nortye Group Ltd", "form": "ADR", "spill": "spill-it", "price": 11.17, "weight": 0.2536, "units": 17358}, {"rank": 41, "ticker": "ZJYL", "name": "Jin Medical", "nameEn": "Jin Medical International Ltd", "form": "普通股", "spill": "spill-con", "price": 4.75, "weight": 0.2408, "units": 38757}, {"rank": 42, "ticker": "CSIQ", "name": "阿特斯太陽能", "nameEn": "Canadian Solar Inc", "form": "普通股", "spill": "spill-con", "price": 4.37, "weight": 0.2353, "units": 41151}, {"rank": 43, "ticker": "GOTU", "name": "高途", "nameEn": "Gaotu Techedu Inc", "form": "ADR", "spill": "spill-it", "price": 1.83, "weight": 0.2202, "units": 91980}, {"rank": 44, "ticker": "JKS", "name": "晶科能源", "nameEn": "Jinko Holdings Ltd", "form": "ADR", "spill": "spill-it", "price": 7.18, "weight": 0.2169, "units": 23088}, {"rank": 45, "ticker": "JXG", "name": "JX Luxventure", "nameEn": "JX Luxventure Group Inc", "form": "普通股", "spill": "spill-con", "price": 16.1, "weight": 0.2152, "units": 10219}, {"rank": 46, "ticker": "DDL", "name": "叮咚買菜", "nameEn": "DingDong Cayman Ltd", "form": "ADR", "spill": "spill-it", "price": 1.86, "weight": 0.2075, "units": 85269}, {"rank": 47, "ticker": "IQ", "name": "愛奇藝", "nameEn": "iQIYI Inc", "form": "ADR", "spill": "spill-it", "price": 0.4926, "weight": 0.205, "units": 318071}, {"rank": 48, "ticker": "ZKH", "name": "震坤行", "nameEn": "ZKH Group Ltd", "form": "ADR", "spill": "spill-it", "price": 2.34, "weight": 0.2036, "units": 66513}, {"rank": 49, "ticker": "HLP", "name": "Hongli", "nameEn": "Hongli Group Inc", "form": "普通股", "spill": "spill-con", "price": 3.125, "weight": 0.1852, "units": 45298}, {"rank": 50, "ticker": "LU", "name": "陸金所", "nameEn": "Lufax Holding Ltd", "form": "ADR", "spill": "spill-it", "price": 7.82, "weight": 0.1734, "units": 16946}, {"rank": 51, "ticker": "NOAH", "name": "諾亞控股", "nameEn": "Noah Holdings Ltd", "form": "ADR", "spill": "spill-it", "price": 4.98, "weight": 0.1574, "units": 24160}, {"rank": 52, "ticker": "HUYA", "name": "虎牙", "nameEn": "HUYA Inc", "form": "ADR", "spill": "spill-it", "price": 1.98, "weight": 0.149, "units": 57515}, {"rank": 53, "ticker": "HSAI", "name": "禾賽科技", "nameEn": "Hesai Group", "form": "ADR", "spill": "spill-it", "price": 17.385, "weight": 0.1396, "units": 6137}, {"rank": 54, "ticker": "XNET", "name": "迅雷", "nameEn": "Xunlei Ltd", "form": "ADR", "spill": "spill-it", "price": 3.2, "weight": 0.1386, "units": 33114}, {"rank": 55, "ticker": "KC", "name": "金山雲", "nameEn": "Kingsoft Cloud Holdings Ltd", "form": "ADR", "spill": "spill-it", "price": 7.46, "weight": 0.1264, "units": 12947}, {"rank": 56, "ticker": "WDH", "name": "水滴", "nameEn": "Waterdrop Inc", "form": "ADR", "spill": "spill-it", "price": 1.0, "weight": 0.1233, "units": 94221}, {"rank": 57, "ticker": "SY", "name": "新氧", "nameEn": "So-Young International Inc", "form": "ADR", "spill": "spill-it", "price": 1.92, "weight": 0.1218, "units": 48499}, {"rank": 58, "ticker": "EH", "name": "億航智能", "nameEn": "EHang Holdings Ltd", "form": "ADR", "spill": "spill-it", "price": 2.71, "weight": 0.1174, "units": 33107}, {"rank": 59, "ticker": "BZUN", "name": "寶尊電商", "nameEn": "Baozun Inc", "form": "ADR", "spill": "spill-it", "price": 3.18, "weight": 0.1153, "units": 27710}, {"rank": 60, "ticker": "ZH", "name": "知乎", "nameEn": "Zhihu Inc", "form": "ADR", "spill": "spill-it", "price": 3.53, "weight": 0.1102, "units": 23874}, {"rank": 61, "ticker": "ADAG", "name": "天演藥業", "nameEn": "Adagene Inc", "form": "ADR", "spill": "spill-it", "price": 1.27, "weight": 0.0876, "units": 52744}, {"rank": 62, "ticker": "FXHO", "name": "UTime", "nameEn": "UTime Ltd", "form": "普通股", "spill": "spill-con", "price": 5.34, "weight": 0.0832, "units": 11915}, {"rank": 63, "ticker": "MTC", "name": "MMTEC", "nameEn": "MMTEC Inc", "form": "普通股", "spill": "spill-con", "price": 4.1, "weight": 0.0644, "units": 12000}, {"rank": 64, "ticker": "XHG", "name": "XChange TEC", "nameEn": "XChange TEC Inc", "form": "ADR", "spill": "spill-it", "price": 0.204, "weight": 0.0092, "units": 34645}];

(function () {
  "use strict";
  var CLOSE = 5492.0915802282;

  var stockEl = document.getElementById("calc-stock");
  var wtEl = document.getElementById("calc-weight");
  var mvEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-points");
  var hintEl = document.getElementById("calc-hint");
  function calc() {
    if (!wtEl || !mvEl || !outEl) return;
    var w = parseFloat(wtEl.value);
    var m = parseFloat(mvEl.value);
    if (!isFinite(w) || !isFinite(m) || w < 0) { outEl.textContent = "—"; return; }
    var pts = CLOSE * (w / 100) * (m / 100);
    var sign = pts > 0 ? "+" : pts < 0 ? "−" : "";
    outEl.textContent = sign + Math.abs(pts).toFixed(1) + " 點";
    if (hintEl) {
      hintEl.textContent = "以 2026 年 12 月 22 日收市 5,492.09 點估算：權重 " + w.toFixed(2) + "% × 升跌 " + m + "%。簡化估算，不等於官方貢獻點數。";
    }
  }
  if (stockEl) {
    stockEl.addEventListener("change", function () {
      if (wtEl) wtEl.value = parseFloat(stockEl.value).toFixed(2);
      calc();
    });
  }
  if (wtEl) wtEl.addEventListener("input", calc);
  if (mvEl) mvEl.addEventListener("input", calc);
  calc();

  var DATA = HXC_HOLDINGS;
  var tbody = document.querySelector("#hxc-table tbody");
  var qEl = document.getElementById("q");
  var secEl = document.getElementById("sec");
  var countEl = document.getElementById("count");
  var sortBtns = Array.prototype.slice.call(document.querySelectorAll(".filters .btn[data-sort]"));
  var sortKey = "weight";
  var maxW = DATA.reduce(function (a, r) { return Math.max(a, r.weight); }, 0) || 1;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function rowHTML(r) {
    var barPct = (r.weight / maxW * 100).toFixed(1);
    return '<tr><td class="c-code">' + r.rank + '</td><td class="c-code">' + esc(r.ticker) + '</td>' +
      '<td class="c-name cell-wrap"><span class="zh">' + esc(r.name) + '</span> <span class="fine">' + esc(r.nameEn) + '</span></td>' +
      '<td class="c-sec cell-wrap"><span class="spill ' + esc(r.spill) + '">' + esc(r.form) + '</span></td>' +
      '<td class="c-post"><span class="wcell"><span class="num">' + Number(r.weight).toFixed(2) + '%</span><span class="wmini" aria-hidden="true"><i style="width:' + barPct + '%"></i></span></span></td>' +
      '</tr>';
  }
  function filtered() {
    var qRaw = (qEl && qEl.value || "").trim().toLowerCase();
    var sec = secEl && secEl.value || "全部形式";
    var out = DATA.filter(function (r) {
      if (sec !== "全部形式" && r.form !== sec) return false;
      if (!qRaw) return true;
      return r.ticker.toLowerCase().indexOf(qRaw) !== -1 ||
        r.name.toLowerCase().indexOf(qRaw) !== -1 ||
        r.nameEn.toLowerCase().indexOf(qRaw) !== -1;
    });
    out.sort(function (a, b) {
      if (sortKey === "ticker") return a.ticker.localeCompare(b.ticker);
      if (sortKey === "name") return a.name.localeCompare(b.name, "zh-Hant") || a.ticker.localeCompare(b.ticker);
      return b.weight - a.weight || a.ticker.localeCompare(b.ticker);
    });
    return out;
  }
  function render() {
    if (!tbody) return;
    var list = filtered();
    tbody.innerHTML = list.length ? list.map(rowHTML).join("") : '<tr><td class="cell-wrap" colspan="5">找不到符合的持倉。</td></tr>';
    if (countEl) countEl.textContent = "現正顯示 " + list.length + " / " + DATA.length + " 隻。";
  }
  if (qEl) qEl.addEventListener("input", render);
  if (secEl) secEl.addEventListener("change", render);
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
    if (secEl) secEl.value = "全部形式";
    sortKey = "weight";
    sortBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-sort") === "weight")); });
    render();
  });
  render();
})();
