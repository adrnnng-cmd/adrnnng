// Article-only dataset, calculator, and holdings table.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  var LEVEL = 41119.55;
  var TSMC_W = 44.0187;
  var TSMC_PX = 2280;
  var PTS_PER_NTD = LEVEL * (TSMC_W / 100) / TSMC_PX;
  var DATA = [{"rank": 1, "ticker": "2330", "name": "台積電", "sector": "資訊科技", "weight": 44.0187, "in0050": true, "w0050": 59.21, "wewt": 23.04}, {"rank": 2, "ticker": "2454", "name": "聯發科", "sector": "資訊科技", "weight": 4.7735, "in0050": true, "w0050": 6.52, "wewt": 6.92}, {"rank": 3, "ticker": "2317", "name": "鴻海", "sector": "資訊科技", "weight": 2.384, "in0050": true, "w0050": 2.94, "wewt": 3.47}, {"rank": 4, "ticker": "2308", "name": "台達電", "sector": "資訊科技", "weight": 2.2529, "in0050": true, "w0050": 2.39, "wewt": 2.86}, {"rank": 5, "ticker": "3711", "name": "日月光投控", "sector": "資訊科技", "weight": 1.8812, "in0050": true, "w0050": 2.01, "wewt": 2.82}, {"rank": 6, "ticker": "1303", "name": "南亞", "sector": "原材料", "weight": 1.5292, "in0050": true, "w0050": 1.4, "wewt": 2.28}, {"rank": 7, "ticker": "2881", "name": "富邦金", "sector": "金融", "weight": 1.4704, "in0050": true, "w0050": 1.25, "wewt": 1.85}, {"rank": 8, "ticker": "2882", "name": "國泰金", "sector": "金融", "weight": 1.1413, "in0050": true, "w0050": 1.05, "wewt": 1.45}, {"rank": 9, "ticker": "2383", "name": "台光電", "sector": "資訊科技", "weight": 1.0577, "in0050": true, "w0050": 1.28, "wewt": 1.78}, {"rank": 10, "ticker": "2891", "name": "中信金", "sector": "金融", "weight": 1.0078, "in0050": true, "w0050": 1.27, "wewt": 1.77}, {"rank": 11, "ticker": "2412", "name": "中華電", "sector": "通訊", "weight": 0.9529, "in0050": true, "w0050": 0.66, "wewt": 0.99}, {"rank": 12, "ticker": "3017", "name": "奇鋐", "sector": "資訊科技", "weight": 0.8829, "in0050": true, "w0050": 0.99, "wewt": 1.89}, {"rank": 13, "ticker": "3037", "name": "欣興", "sector": "資訊科技", "weight": 0.8676, "in0050": true, "w0050": 1.09, "wewt": 1.56}, {"rank": 14, "ticker": "2303", "name": "聯電", "sector": "資訊科技", "weight": 0.8572, "in0050": true, "w0050": 1.18, "wewt": 1.56}, {"rank": 15, "ticker": "2382", "name": "廣達", "sector": "資訊科技", "weight": 0.8486, "in0050": true, "w0050": 0.78, "wewt": 1.22}, {"rank": 16, "ticker": "2408", "name": "南亞科", "sector": "資訊科技", "weight": 0.7809, "in0050": true, "w0050": 0.51, "wewt": 0.57}, {"rank": 17, "ticker": "6669", "name": "緯穎", "sector": "資訊科技", "weight": 0.7236, "in0050": true, "w0050": 0.55, "wewt": 1.28}, {"rank": 18, "ticker": "2345", "name": "智邦", "sector": "資訊科技", "weight": 0.6768, "in0050": true, "w0050": 0.87, "wewt": 1.46}, {"rank": 19, "ticker": "2885", "name": "元大金", "sector": "金融", "weight": 0.6627, "in0050": true, "w0050": 0.79, "wewt": 1.28}, {"rank": 20, "ticker": "2887", "name": "台新新光金", "sector": "金融", "weight": 0.6507, "in0050": true, "w0050": 0.85, "wewt": 1.54}, {"rank": 21, "ticker": "6505", "name": "台塑化", "sector": "能源", "weight": 0.639, "in0050": true, "w0050": 0.11, "wewt": null}, {"rank": 22, "ticker": "2327", "name": "國巨*", "sector": "資訊科技", "weight": 0.5729, "in0050": true, "w0050": 0.65, "wewt": 1.18}, {"rank": 23, "ticker": "3653", "name": "健策", "sector": "資訊科技", "weight": 0.571, "in0050": true, "w0050": 0.49, "wewt": 1.08}, {"rank": 24, "ticker": "3443", "name": "創意", "sector": "資訊科技", "weight": 0.5582, "in0050": true, "w0050": 0.52, "wewt": 1.3}, {"rank": 25, "ticker": "2059", "name": "川湖", "sector": "資訊科技", "weight": 0.5396, "in0050": true, "w0050": 0.46, "wewt": 0.93}, {"rank": 26, "ticker": "2886", "name": "兆豐金", "sector": "金融", "weight": 0.529, "in0050": true, "w0050": 0.63, "wewt": 0.92}, {"rank": 27, "ticker": "2884", "name": "玉山金", "sector": "金融", "weight": 0.5219, "in0050": true, "w0050": 0.67, "wewt": 1.01}, {"rank": 28, "ticker": "2880", "name": "華南金", "sector": "金融", "weight": 0.4741, "in0050": true, "w0050": 0.42, "wewt": 0.86}, {"rank": 29, "ticker": "2357", "name": "華碩", "sector": "資訊科技", "weight": 0.4523, "in0050": true, "w0050": 0.58, "wewt": 1.02}, {"rank": 30, "ticker": "7769", "name": "鴻勁", "sector": "資訊科技", "weight": 0.4501, "in0050": true, "w0050": 0.22, "wewt": 0.48}, {"rank": 31, "ticker": "3008", "name": "大立光", "sector": "資訊科技", "weight": 0.447, "in0050": true, "w0050": 0.47, "wewt": 1.01}, {"rank": 32, "ticker": "3231", "name": "緯創", "sector": "資訊科技", "weight": 0.4264, "in0050": true, "w0050": 0.54, "wewt": 0.97}, {"rank": 33, "ticker": "2603", "name": "長榮", "sector": "工業", "weight": 0.4102, "in0050": true, "w0050": 0.29, "wewt": 0.68}, {"rank": 34, "ticker": "2890", "name": "永豐金", "sector": "金融", "weight": 0.4042, "in0050": true, "w0050": 0.53, "wewt": 0.91}, {"rank": 35, "ticker": "2368", "name": "金像電", "sector": "資訊科技", "weight": 0.4029, "in0050": true, "w0050": 0.37, "wewt": 0.76}, {"rank": 36, "ticker": "2395", "name": "研華", "sector": "資訊科技", "weight": 0.3992, "in0050": true, "w0050": 0.3, "wewt": 0.86}, {"rank": 37, "ticker": "2883", "name": "凱基金", "sector": "金融", "weight": 0.3873, "in0050": true, "w0050": 0.51, "wewt": 0.93}, {"rank": 38, "ticker": "6446", "name": "藥華藥", "sector": "醫療保健", "weight": 0.3837, "in0050": true, "w0050": 0.42, "wewt": 0.99}, {"rank": 39, "ticker": "2892", "name": "第一金", "sector": "金融", "weight": 0.3827, "in0050": true, "w0050": 0.45, "wewt": 0.79}, {"rank": 40, "ticker": "2344", "name": "華邦電", "sector": "資訊科技", "weight": 0.3819, "in0050": true, "w0050": 0.4, "wewt": 0.73}, {"rank": 41, "ticker": "2360", "name": "致茂", "sector": "資訊科技", "weight": 0.372, "in0050": true, "w0050": 0.51, "wewt": 0.77}, {"rank": 42, "ticker": "2301", "name": "光寶科", "sector": "資訊科技", "weight": 0.363, "in0050": true, "w0050": 0.45, "wewt": 0.82}, {"rank": 43, "ticker": "8046", "name": "南電", "sector": "資訊科技", "weight": 0.3594, "in0050": true, "w0050": 0.21, "wewt": 0.51}, {"rank": 44, "ticker": "3045", "name": "台灣大", "sector": "通訊", "weight": 0.3451, "in0050": true, "w0050": 0.19, "wewt": 0.55}, {"rank": 45, "ticker": "1216", "name": "統一", "sector": "必需性消費", "weight": 0.3283, "in0050": true, "w0050": 0.41, "wewt": 0.71}, {"rank": 46, "ticker": "5880", "name": "合庫金", "sector": "金融", "weight": 0.3219, "in0050": true, "w0050": 0.3, "wewt": 0.68}, {"rank": 47, "ticker": "4958", "name": "臻鼎-KY", "sector": "資訊科技", "weight": 0.3215, "in0050": true, "w0050": 0.34, "wewt": 0.88}, {"rank": 48, "ticker": "1301", "name": "台塑", "sector": "原材料", "weight": 0.2962, "in0050": false, "w0050": null, "wewt": 0.67}, {"rank": 49, "ticker": "1326", "name": "台化", "sector": "原材料", "weight": 0.2863, "in0050": false, "w0050": null, "wewt": 0.68}, {"rank": 50, "ticker": "2379", "name": "瑞昱", "sector": "資訊科技", "weight": 0.2825, "in0050": false, "w0050": null, "wewt": 0.79}];
  var MAX_W = 44.0187;
  var SPILL = {
    "資訊科技": "it",
    "金融": "fin",
    "原材料": "mat",
    "通訊": "tel",
    "工業": "ind",
    "必需性消費": "stap",
    "醫療保健": "hlth",
    "能源": "egy"
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function fmt(n, d) {
    d = d == null ? 2 : d;
    var x = Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
    var t = x.toFixed(d);
    return t;
  }
  function fmtPts(n) {
    var sign = n < 0 ? "−" : "+";
    return sign + fmt(Math.abs(n), 2) + " 點";
  }

  var tsmcMove = document.getElementById("tsmc-move");
  var tsmcOut = document.getElementById("tsmc-points");
  var tsmcHint = document.getElementById("tsmc-hint");
  function runTsmc() {
    if (!tsmcMove || !tsmcOut) return;
    var m = parseFloat(tsmcMove.value);
    if (!isFinite(m)) return;
    var pts = PTS_PER_NTD * m;
    tsmcOut.textContent = fmtPts(pts);
    if (tsmcHint) {
      tsmcHint.textContent = "以 2026 年 11 月 30 日收市 41,119.55 點、台積電權重 44.0187%、收市價 2,280 元估算：每 NT$1 約 7.94 點。目前輸入 NT$" + fmt(m, m % 1 === 0 ? 0 : 2) + "，約 " + fmt(Math.abs(pts), 2) + " 點。";
    }
  }
  if (tsmcMove) tsmcMove.addEventListener("input", runTsmc);
  runTsmc();

  var stockEl = document.getElementById("calc-stock");
  var wtEl = document.getElementById("calc-weight");
  var mvEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-points");
  var hintEl = document.getElementById("calc-hint");
  if (stockEl) {
    DATA.forEach(function (r) {
      var opt = document.createElement("option");
      opt.value = r.ticker;
      opt.textContent = r.ticker + " " + r.name + "（" + fmt(r.weight, 4) + "%）";
      stockEl.appendChild(opt);
    });
    stockEl.value = "2330";
    stockEl.addEventListener("change", function () {
      var hit = DATA.filter(function (r) { return r.ticker === stockEl.value; })[0];
      if (hit && wtEl) wtEl.value = String(hit.weight);
      runCustom();
    });
  }
  function runCustom() {
    if (!wtEl || !mvEl || !outEl) return;
    var w = parseFloat(wtEl.value);
    var m = parseFloat(mvEl.value);
    if (!isFinite(w) || !isFinite(m)) return;
    var pts = LEVEL * (w / 100) * (m / 100);
    outEl.textContent = fmtPts(pts);
    if (hintEl) {
      var label = stockEl && stockEl.options[stockEl.selectedIndex] ? stockEl.options[stockEl.selectedIndex].textContent : "自選";
      hintEl.textContent = "以 2026 年 11 月 30 日收市 41,119.55 點估算：權重 " + fmt(w, 4) + "% × 升跌 " + fmt(m, 1) + "%。簡化估算，不等於官方貢獻點數。";
    }
  }
  if (wtEl) wtEl.addEventListener("input", runCustom);
  if (mvEl) mvEl.addEventListener("input", runCustom);
  runCustom();

  var qEl = document.getElementById("q");
  var sectorEl = document.getElementById("sector");
  var onlyEl = document.getElementById("only-0050");
  var bodyEl = document.getElementById("taiex-body");
  var countEl = document.getElementById("count");
  var sortKey = "weight";
  var sortBtns = Array.prototype.slice.call(document.querySelectorAll(".filters [data-sort]"));

  function filtered() {
    var q = (qEl && qEl.value ? qEl.value : "").trim().toLowerCase().replace(/\s+/g, "");
    var sec = sectorEl ? sectorEl.value : "";
    var only = onlyEl && onlyEl.checked;
    return DATA.filter(function (r) {
      if (sec && r.sector !== sec) return false;
      if (only && !r.in0050) return false;
      if (!q) return true;
      var blob = (r.ticker + r.name + (r.sector || "")).toLowerCase().replace(/\s+/g, "");
      return blob.indexOf(q) !== -1;
    });
  }
  function render() {
    if (!bodyEl) return;
    var list = filtered();
    list.sort(function (a, b) {
      if (sortKey === "ticker") return a.ticker < b.ticker ? -1 : a.ticker > b.ticker ? 1 : 0;
      if (sortKey === "rank") return a.rank - b.rank;
      return b.weight - a.weight;
    });
    var html = "";
    list.forEach(function (r) {
      var bar = Math.max(0, Math.min(100, (r.weight / MAX_W) * 100));
      var spill = SPILL[r.sector] || "ind";
      var badge = r.in0050
        ? '<span class="badge-in">0050</span>'
        : '<span class="badge-out">非成分</span>';
      html += "<tr>" +
        '<td class="num">' + r.rank + "</td>" +
        '<td class="num">' + esc(r.ticker) + "</td>" +
        '<td class="c-name cell-wrap">' + esc(r.name) + "</td>" +
        '<td class="c-sector cell-wrap"><span class="spill spill-' + spill + '">' + esc(r.sector) + "</span></td>" +
        '<td class="r"><div class="wcell"><span class="num">' + fmt(r.weight, 4) + '%</span><span class="wmini" aria-hidden="true"><i style="width:' + bar.toFixed(2) + '%"></i></span></div></td>' +
        "<td>" + badge + "</td>" +
        "</tr>";
    });
    bodyEl.innerHTML = html;
    if (countEl) {
      var suffix = list.length !== DATA.length ? "（已篩選，全集 " + DATA.length + " 隻）" : "。";
      countEl.textContent = "現正顯示 " + list.length + " / " + DATA.length + " 隻" + suffix;
    }
  }
  if (qEl) qEl.addEventListener("input", render);
  if (sectorEl) sectorEl.addEventListener("change", render);
  if (onlyEl) onlyEl.addEventListener("change", render);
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
    if (sectorEl) sectorEl.value = "";
    if (onlyEl) onlyEl.checked = false;
    sortKey = "weight";
    sortBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-sort") === "weight")); });
    render();
  });
  render();
})();
