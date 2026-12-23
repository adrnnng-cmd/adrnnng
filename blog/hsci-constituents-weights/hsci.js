// HSCI article: simple index-point impact calculator.
(function () {
  var CLOSE = 3246.52; // HSCI close on 2026-12-23 (Hang Seng Indexes Company)
  var stockEl = document.getElementById("calc-stock");
  var wtEl = document.getElementById("calc-weight");
  var mvEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-points");
  var hintEl = document.getElementById("calc-hint");
  if (!stockEl || !wtEl || !mvEl || !outEl) return;

  function calc() {
    var w = parseFloat(wtEl.value);
    var m = parseFloat(mvEl.value);
    if (!isFinite(w) || !isFinite(m) || w < 0) {
      outEl.textContent = "—";
      if (hintEl) hintEl.textContent = "請輸入有效的比重與升跌幅。";
      return;
    }
    var pts = CLOSE * (w / 100) * (m / 100);
    var sign = pts > 0 ? "+" : pts < 0 ? "−" : "";
    outEl.textContent = sign + Math.abs(pts).toFixed(2) + " 點";
    if (hintEl) {
      hintEl.textContent = "以 2026 年 12 月 23 日收市 3,246.52 點估算：比重 " + w.toFixed(2) + "% × 升跌 " + m + "%。簡化估算，不等於官方貢獻點數。";
    }
  }
  stockEl.addEventListener("change", function () {
    var opt = stockEl.options[stockEl.selectedIndex];
    var w = opt.getAttribute("data-weight");
    if (w !== null && w !== "") wtEl.value = parseFloat(w).toFixed(2);
    calc();
  });
  wtEl.addEventListener("input", function () {
    if (stockEl.value !== "custom") stockEl.value = "custom";
    calc();
  });
  mvEl.addEventListener("input", calc);
  calc();
})();
