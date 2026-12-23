// Article-only behaviour for /blog/nifty-50-constituents-weights/.
// Small impact calculator (#calc-impact) and constituent table search/sector filter (#nifty-table).
// Weights: NSE Indices official monthly report, as of 30 Nov 2026.
(function () {
  "use strict";

  var DATA = [{"sym": "HDFCBANK", "name": "HDFC Bank Ltd.", "sector": "金融服務", "w": 11.09}, {"sym": "ICICIBANK", "name": "ICICI Bank Ltd.", "sector": "金融服務", "w": 9.99}, {"sym": "RELIANCE", "name": "Reliance Industries Ltd.", "sector": "石油、天然氣及燃料", "w": 7.65}, {"sym": "BHARTIARTL", "name": "Bharti Airtel Ltd.", "sector": "電訊", "w": 5.4}, {"sym": "LT", "name": "Larsen & Toubro Ltd.", "sector": "建築", "w": 4.07}, {"sym": "SBIN", "name": "State Bank of India", "sector": "金融服務", "w": 3.98}, {"sym": "INFY", "name": "Infosys Ltd.", "sector": "資訊科技", "w": 3.46}, {"sym": "AXISBANK", "name": "Axis Bank Ltd.", "sector": "金融服務", "w": 3.31}, {"sym": "KOTAKBANK", "name": "Kotak Mahindra Bank Ltd.", "sector": "金融服務", "w": 3.12}, {"sym": "M&M", "name": "Mahindra & Mahindra Ltd.", "sector": "汽車及零部件", "w": 2.59}, {"sym": "BAJFINANCE", "name": "Bajaj Finance Ltd.", "sector": "金融服務", "w": 2.48}, {"sym": "ITC", "name": "ITC Ltd.", "sector": "快速消費品", "w": 2.48}, {"sym": "ETERNAL", "name": "Eternal Ltd.", "sector": "消費服務", "w": 2.29}, {"sym": "TCS", "name": "Tata Consultancy Services Ltd.", "sector": "資訊科技", "w": 2.2}, {"sym": "SUNPHARMA", "name": "Sun Pharmaceutical Industries Ltd.", "sector": "醫療保健", "w": 1.73}, {"sym": "TITAN", "name": "Titan Company Ltd.", "sector": "耐用消費品", "w": 1.61}, {"sym": "HINDUNILVR", "name": "Hindustan Unilever Ltd.", "sector": "快速消費品", "w": 1.58}, {"sym": "MARUTI", "name": "Maruti Suzuki India Ltd.", "sector": "汽車及零部件", "w": 1.49}, {"sym": "BSE", "name": "BSE Ltd.", "sector": "金融服務", "w": 1.37}, {"sym": "NTPC", "name": "NTPC Ltd.", "sector": "電力", "w": 1.32}, {"sym": "ULTRACEMCO", "name": "UltraTech Cement Ltd.", "sector": "建築材料", "w": 1.26}, {"sym": "HCLTECH", "name": "HCL Technologies Ltd.", "sector": "資訊科技", "w": 1.25}, {"sym": "BEL", "name": "Bharat Electronics Ltd.", "sector": "資本品", "w": 1.22}, {"sym": "ADANIPORTS", "name": "Adani Ports and Special Economic Zone Ltd.", "sector": "服務", "w": 1.2}, {"sym": "TATASTEEL", "name": "Tata Steel Ltd.", "sector": "金屬及採礦", "w": 1.14}, {"sym": "HINDALCO", "name": "Hindalco Industries Ltd.", "sector": "金屬及採礦", "w": 1.11}, {"sym": "SHRIRAMFIN", "name": "Shriram Finance Ltd.", "sector": "金融服務", "w": 1.09}, {"sym": "INDIGO", "name": "InterGlobe Aviation Ltd.", "sector": "服務", "w": 1.06}, {"sym": "JSWSTEEL", "name": "JSW Steel Ltd.", "sector": "金屬及採礦", "w": 1.06}, {"sym": "POWERGRID", "name": "Power Grid Corporation of India Ltd.", "sector": "電力", "w": 1.05}, {"sym": "GRASIM", "name": "Grasim Industries Ltd.", "sector": "建築材料", "w": 1.01}, {"sym": "TECHM", "name": "Tech Mahindra Ltd.", "sector": "資訊科技", "w": 1.0}, {"sym": "ASIANPAINT", "name": "Asian Paints Ltd.", "sector": "耐用消費品", "w": 0.95}, {"sym": "BAJAJ-AUTO", "name": "Bajaj Auto Ltd.", "sector": "汽車及零部件", "w": 0.95}, {"sym": "EICHERMOT", "name": "Eicher Motors Ltd.", "sector": "汽車及零部件", "w": 0.92}, {"sym": "BAJAJFINSV", "name": "Bajaj Finserv Ltd.", "sector": "金融服務", "w": 0.91}, {"sym": "TRENT", "name": "Trent Ltd.", "sector": "消費服務", "w": 0.91}, {"sym": "NESTLEIND", "name": "Nestle India Ltd.", "sector": "快速消費品", "w": 0.79}, {"sym": "COALINDIA", "name": "Coal India Ltd.", "sector": "石油、天然氣及燃料", "w": 0.78}, {"sym": "APOLLOHOSP", "name": "Apollo Hospitals Enterprise Ltd.", "sector": "醫療保健", "w": 0.77}, {"sym": "ADANIENT", "name": "Adani Enterprises Ltd.", "sector": "金屬及採礦", "w": 0.74}, {"sym": "ONGC", "name": "Oil & Natural Gas Corporation Ltd.", "sector": "石油、天然氣及燃料", "w": 0.72}, {"sym": "SBILIFE", "name": "SBI Life Insurance Company Ltd.", "sector": "金融服務", "w": 0.7}, {"sym": "DRREDDY", "name": "Dr. Reddy's Laboratories Ltd.", "sector": "醫療保健", "w": 0.69}, {"sym": "CIPLA", "name": "Cipla Ltd.", "sector": "醫療保健", "w": 0.68}, {"sym": "MAXHEALTH", "name": "Max Healthcare Institute Ltd.", "sector": "醫療保健", "w": 0.65}, {"sym": "JIOFIN", "name": "Jio Financial Services Ltd.", "sector": "金融服務", "w": 0.61}, {"sym": "TATACONSUM", "name": "Tata Consumer Products Ltd.", "sector": "快速消費品", "w": 0.6}, {"sym": "HDFCLIFE", "name": "HDFC Life Insurance Company Ltd.", "sector": "金融服務", "w": 0.53}, {"sym": "TMPV", "name": "Tata Motors Passenger Vehicles Ltd.", "sector": "汽車及零部件", "w": 0.45}];

  function num(el) {
    if (!el) return NaN;
    var v = parseFloat(String(el.value).replace(/,/g, ""));
    return isFinite(v) ? v : NaN;
  }
  function setText(id, s) { var el = document.getElementById(id); if (el) el.textContent = s; }
  function fmtSigned(v, dp, unit) {
    var s = (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(dp);
    return s + unit;
  }

  // Calculator
  (function () {
    var sel = document.getElementById("nf-stock");
    var wEl = document.getElementById("nf-weight");
    var mEl = document.getElementById("nf-move");
    var lEl = document.getElementById("nf-level");
    if (!sel || !wEl || !mEl) return;
    var custom = document.createElement("option");
    custom.value = "";
    custom.textContent = "自訂權重";
    sel.appendChild(custom);
    DATA.forEach(function (d, i) {
      var o = document.createElement("option");
      o.value = String(i);
      o.textContent = d.sym + " " + d.name + "（" + d.w.toFixed(2) + "%）";
      sel.appendChild(o);
    });
    sel.value = "0";

    function run() {
      var w = num(wEl), m = num(mEl), lv = num(lEl);
      var d = sel.value === "" ? null : DATA[Number(sel.value)];
      if (!(w >= 0) || w > 100 || !isFinite(m)) {
        setText("nf-pct", "—");
        setText("nf-pts", "—");
        setText("nf-hint", "請輸入 0 至 100 之間的權重，以及升跌百分比。");
        return;
      }
      var pct = w * m / 100;
      setText("nf-pct", fmtSigned(pct, 2, "%"));
      if (lv > 0) setText("nf-pts", fmtSigned(lv * pct / 100, 2, " 點"));
      else setText("nf-pts", "—");
      var who = d ? d.name : "自訂成分股";
      var hint = "以 2026 年 11 月 30 日官方權重估算：" + who + " 權重 " + w.toFixed(2) + "% × " + (m >= 0 ? "升 " : "跌 ") + Math.abs(m).toFixed(2) + "% ≈ 指數 " + fmtSigned(pct, 2, "%") + "。";
      hint += lv > 0 ? "以指數 " + lv.toLocaleString("en-US") + " 點計，約 " + fmtSigned(lv * pct / 100, 2, " 點") + "。" : "輸入指數點位可同時估算點數。";
      hint += "簡化估算，假設其他成分股不變，並非投資建議。";
      setText("nf-hint", hint);
    }
    sel.addEventListener("change", function () {
      if (sel.value !== "") wEl.value = DATA[Number(sel.value)].w.toFixed(2);
      run();
    });
    wEl.addEventListener("input", function () {
      if (sel.value !== "" && Math.abs(num(wEl) - DATA[Number(sel.value)].w) > 1e-9) sel.value = "";
      run();
    });
    [mEl, lEl].forEach(function (el) { if (el) el.addEventListener("input", run); });
    run();
  })();

  // Table filter
  (function () {
    var q = document.getElementById("nf-q");
    var sec = document.getElementById("nf-sector");
    var reset = document.getElementById("nf-reset");
    var body = document.getElementById("nifty-body");
    var count = document.getElementById("nf-count");
    if (!body) return;
    var rows = Array.prototype.slice.call(body.querySelectorAll("tr"));
    function apply() {
      var term = (q && q.value ? q.value : "").trim().toLowerCase();
      var s = sec ? sec.value : "";
      var shown = 0;
      rows.forEach(function (r) {
        var okS = !s || r.getAttribute("data-sector") === s;
        var okQ = !term || r.textContent.toLowerCase().indexOf(term) !== -1;
        var show = okS && okQ;
        r.hidden = !show;
        if (show) shown++;
      });
      if (count) count.textContent = "現正顯示 " + shown + " / " + rows.length + " 隻。";
    }
    if (q) q.addEventListener("input", apply);
    if (sec) sec.addEventListener("change", apply);
    if (reset) reset.addEventListener("click", function () {
      if (q) q.value = "";
      if (sec) sec.value = "";
      apply();
    });
    apply();
  })();
})();
