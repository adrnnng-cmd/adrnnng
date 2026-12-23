// Article-only calculator and holdings filter for /blog/ftse-100-constituents-weights/.
// Shared TOC highlighting lives in /assets/js/blog.js. The header menu is owned by /assets/js/site.js.

(function () {
  "use strict";
  var mEl = document.getElementById("fx-move");
  var oEl = document.getElementById("fx-overseas");
  var rEl = document.getElementById("fx-out-rev");
  var tEl = document.getElementById("fx-out-total");
  var hEl = document.getElementById("fx-hint");
  function num(el) {
    var raw = String(el && el.value != null ? el.value : "").replace(/[,\s，%]/g, "").replace(/−/g, "-");
    return raw === "" ? NaN : Number(raw);
  }
  function pct(n) {
    var v = Math.round(Math.abs(n) * 100) / 100;
    return (n < 0 && v !== 0 ? "−" : n > 0 && v !== 0 ? "+" : "") + v.toFixed(2) + "%";
  }
  function run() {
    if (!mEl || !oEl || !rEl || !tEl) return;
    var m = num(mEl);
    var o = num(oEl);
    if (!isFinite(m) || !isFinite(o) || m <= -100 || o < 0 || o > 100) {
      rEl.textContent = "—";
      tEl.textContent = "—";
      if (hEl) hEl.textContent = "請輸入英鎊變動（須大於 −100%）及 0 至 100 之間的海外收入佔比。";
      return;
    }
    var rev = (1 / (1 + m / 100) - 1) * 100;
    var total = rev * o / 100;
    rEl.textContent = pct(rev);
    tEl.textContent = pct(total);
    if (hEl) {
      var dir = m < 0 ? "跌" : m > 0 ? "升" : "不變";
      var mag = (Math.round(Math.abs(m) * 100) / 100).toFixed(2);
      hEl.textContent = "英鎊兌外幣" + dir + (m === 0 ? "" : " " + mag + "%") + "，海外收入換算成英鎊的變化為 1 ÷ " + (1 + m / 100).toFixed(2) + " − 1 = " + pct(rev) + "；乘以海外收入佔比 " + o.toFixed(0) + "%，整體收入約變化 " + pct(total) + "。純換算的簡化估算，未計對沖、成本、商品價格和市場情緒，不是指數預測，亦不是投資建議。";
    }
  }
  if (mEl) mEl.addEventListener("input", run);
  if (oEl) oEl.addEventListener("input", run);
  run();
})();

(function () {
  "use strict";
  var body = document.getElementById("holdings-body");
  if (!body) return;
  var rows = Array.prototype.slice.call(body.querySelectorAll("tr"));
  var qEl = document.getElementById("q-search");
  var sEl = document.getElementById("sector-filter");
  var reset = document.getElementById("reset-filters");
  var count = document.getElementById("table-count");
  function render() {
    var q = (qEl && qEl.value ? qEl.value : "").trim().toLowerCase();
    var sec = sEl ? sEl.value : "";
    var shown = 0, sum = 0, rank = 0;
    rows.forEach(function (tr) {
      rank++;
      var cells = tr.querySelectorAll("td");
      var hay = tr.textContent.toLowerCase();
      var ok = true;
      if (sec && tr.getAttribute("data-sector") !== sec) ok = false;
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
  if (reset) reset.addEventListener("click", function () {
    if (qEl) qEl.value = "";
    if (sEl) sEl.value = "";
    render();
  });
  render();
})();
