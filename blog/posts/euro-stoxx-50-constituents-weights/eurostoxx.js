// Article-only calculator and holdings filter for the EURO STOXX 50 post.
// Shared TOC highlighting lives in /assets/js/blog.js.

(function () {
  var ctyEl = document.getElementById("shock-cty");
  var moveEl = document.getElementById("shock-move");
  var outEl = document.getElementById("shock-out");
  var hintEl = document.getElementById("shock-hint");
  if (!ctyEl || !moveEl || !outEl) return;
  function fmtPct(n) {
    var sign = n < 0 ? "−" : n > 0 ? "+" : "";
    return sign + Math.abs(n).toFixed(2) + "%";
  }
  function fmtMove(n) {
    return (n < 0 ? "下跌 " : n > 0 ? "上升 " : "變動 ") + Math.abs(n) + "%";
  }
  function run() {
    var w = parseFloat(ctyEl.value);
    var raw = String(moveEl.value).trim();
    var m = parseFloat(raw);
    var name = ctyEl.options[ctyEl.selectedIndex].text.replace(/（.*$/, "");
    if (!isFinite(w) || raw === "" || !isFinite(m)) {
      outEl.textContent = "—";
      if (hintEl) hintEl.textContent = "請輸入有效的升跌幅數字，例如 -10 或 2.5。";
      return;
    }
    var imp = w * m / 100;
    outEl.textContent = fmtPct(imp);
    if (hintEl) {
      var dir = imp < 0 ? "下跌 " : imp > 0 ? "上升 " : "變動 ";
      hintEl.textContent = "以" + name + "官方權重 " + w.toFixed(1) + "%（2026-10-30）估算：若" + name + "股票" + fmtMove(m) + "，在其他國家不動的簡化假設下，EURO STOXX 50 約" + dir + Math.abs(imp).toFixed(2) + "%。";
    }
  }
  ctyEl.addEventListener("change", run);
  moveEl.addEventListener("input", run);
  run();
})();

(function () {
  var qEl = document.getElementById("q");
  var ctyEl = document.getElementById("flt-cty");
  var resetBtn = document.getElementById("flt-reset");
  var body = document.getElementById("hold-body");
  var countEl = document.getElementById("tbl-count");
  if (!body) return;
  var rows = Array.prototype.slice.call(body.querySelectorAll("tr"));
  function render() {
    var q = qEl ? qEl.value.trim().toLowerCase() : "";
    var c = ctyEl ? ctyEl.value : "";
    var shown = 0, sum = 0;
    rows.forEach(function (tr) {
      var okQ = !q || (tr.getAttribute("data-search") || "").indexOf(q) !== -1;
      var okC = !c || tr.getAttribute("data-country") === c;
      var ok = okQ && okC;
      tr.hidden = !ok;
      if (ok) {
        shown++;
        var cell = tr.cells[4];
        sum += parseFloat(cell ? cell.textContent : "0") || 0;
      }
    });
    if (countEl) countEl.textContent = "顯示 " + shown + "／" + rows.length + " 隻 · FEZ 權重合計 " + sum.toFixed(2) + "%";
  }
  if (qEl) qEl.addEventListener("input", render);
  if (ctyEl) ctyEl.addEventListener("change", render);
  if (resetBtn) resetBtn.addEventListener("click", function () {
    if (qEl) qEl.value = "";
    if (ctyEl) ctyEl.value = "";
    render();
  });
  render();
})();
