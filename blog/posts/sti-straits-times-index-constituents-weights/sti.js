// Article-only calculator and holdings filter for /blog/sti-straits-times-index-constituents-weights/.
// Shared TOC highlighting lives in /assets/js/blog.js. The header menu is owned by /assets/js/site.js.

(function () {
  "use strict";
  // Weights: SPDR STI ETF (ES3) official daily holdings, as of 22 Dec 2026 (% of fund total).
  var G = {
    banks: { w: 54.50, name: "三大銀行" },
    d05: { w: 27.50, name: "星展集團" },
    o39: { w: 17.85, name: "華僑銀行" },
    u11: { w: 9.15, name: "大華銀行" },
    reits: { w: 9.38, name: "8 隻 REITs" },
    property: { w: 14.28, name: "房地產類 12 隻" }
  };
  var gEl = document.getElementById("calc-group");
  var mEl = document.getElementById("calc-move");
  var oEl = document.getElementById("calc-out");
  var hEl = document.getElementById("calc-hint");
  function fmt(n) { return (Math.round(Math.abs(n) * 100) / 100).toFixed(2); }
  function run() {
    if (!gEl || !mEl || !oEl) return;
    var g = G[gEl.value] || G.banks;
    var raw = String(mEl.value).replace(/[,\s，]/g, "");
    var m = raw === "" ? NaN : Number(raw);
    if (!isFinite(m)) {
      oEl.textContent = "—";
      if (hEl) hEl.textContent = "請輸入升跌百分比，例如 1 或 -2。";
      return;
    }
    var v = g.w * m / 100;
    oEl.textContent = (v < 0 ? "−" : v > 0 ? "+" : "") + fmt(v) + "%";
    if (hEl) {
      hEl.textContent = g.name + " 權重 " + g.w.toFixed(2) + "%（ES3 官方持倉，2026-12-22）× 升跌 " + (m < 0 ? "−" : "") + fmt(m) + "%，假設其他成分股不變。簡化估算，不是官方貢獻點數，亦不是投資建議。";
    }
  }
  if (gEl) gEl.addEventListener("change", run);
  if (mEl) mEl.addEventListener("input", run);
  run();
})();

(function () {
  "use strict";
  var body = document.getElementById("holdings-body");
  if (!body) return;
  var rows = Array.prototype.slice.call(body.querySelectorAll("tr"));
  var qEl = document.getElementById("q-search");
  var sEl = document.getElementById("sector-filter");
  var rEl = document.getElementById("reit-filter");
  var reset = document.getElementById("reset-filters");
  var count = document.getElementById("table-count");
  var banks = { D05: 1, O39: 1, U11: 1 };
  function render() {
    var q = (qEl && qEl.value ? qEl.value : "").trim().toLowerCase();
    var sec = sEl ? sEl.value : "";
    var kind = rEl ? rEl.value : "";
    var shown = 0, sum = 0, rank = 0;
    rows.forEach(function (tr) {
      rank++;
      var cells = tr.querySelectorAll("td");
      var code = cells[1] ? cells[1].textContent.trim() : "";
      var hay = tr.textContent.toLowerCase();
      var ok = true;
      if (sec && tr.getAttribute("data-sector") !== sec) ok = false;
      if (kind === "reit" && tr.getAttribute("data-reit") !== "1") ok = false;
      if (kind === "bank" && !banks[code]) ok = false;
      if (q && hay.indexOf(q) === -1) ok = false;
      tr.hidden = !ok;
      if (cells[0]) cells[0].textContent = String(rank);
      if (ok) {
        shown++;
        var w = cells[4] ? parseFloat(cells[4].textContent) : 0;
        if (isFinite(w)) sum += w;
      }
    });
    if (count) count.textContent = "顯示 " + shown + "／" + rows.length + " 隻 · 權重合計 " + sum.toFixed(2) + "%";
  }
  if (qEl) qEl.addEventListener("input", render);
  if (sEl) sEl.addEventListener("change", render);
  if (rEl) rEl.addEventListener("change", render);
  if (reset) reset.addEventListener("click", function () {
    if (qEl) qEl.value = "";
    if (sEl) sEl.value = "";
    if (rEl) rEl.value = "";
    render();
  });
  render();
})();
