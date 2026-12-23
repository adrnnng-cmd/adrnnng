// MSCI EM post: Top 50 holdings search and filters (page-specific, vanilla JS).
// Rows are rendered statically in body.html, so the table is readable without JavaScript.
(function () {
  var tbody = document.getElementById("hold-body");
  if (!tbody) return;
  var rows = Array.prototype.slice.call(tbody.querySelectorAll("tr"));
  var qEl = document.getElementById("q");
  var ctyEl = document.getElementById("flt-cty");
  var secEl = document.getElementById("flt-sec");
  var resetEl = document.getElementById("flt-reset");
  var countEl = document.getElementById("tbl-count");
  function render() {
    var q = (qEl && qEl.value || "").trim().toLowerCase();
    var cty = ctyEl && ctyEl.value || "";
    var sec = secEl && secEl.value || "";
    var shown = 0;
    rows.forEach(function (tr) {
      var cells = tr.children;
      var ok = true;
      if (cty && cells[3].textContent.trim() !== cty) ok = false;
      if (sec && cells[4].textContent.trim() !== sec) ok = false;
      if (q && tr.textContent.toLowerCase().indexOf(q) === -1) ok = false;
      tr.hidden = !ok;
      if (ok) shown++;
    });
    if (countEl) countEl.textContent = "現正顯示 " + shown + " / " + rows.length + " 隻。";
  }
  if (qEl) qEl.addEventListener("input", render);
  if (ctyEl) ctyEl.addEventListener("change", render);
  if (secEl) secEl.addEventListener("change", render);
  if (resetEl) resetEl.addEventListener("click", function () {
    if (qEl) qEl.value = "";
    if (ctyEl) ctyEl.value = "";
    if (secEl) secEl.value = "";
    render();
  });
  render();
})();
