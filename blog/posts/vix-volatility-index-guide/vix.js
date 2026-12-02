// Article-only dataset, calculator, and holdings table.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }

function bindToc(root) {
    if (!root || !("IntersectionObserver" in window)) return;
    var links = Array.prototype.slice.call(root.querySelectorAll("a[href^='#']"));
    var map = {};
    links.forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      var el = document.getElementById(id);
      if (el) map[id] = true;
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id;
        document.querySelectorAll(".toc-card a, .secnav a").forEach(function (a) {
          a.classList.toggle("on", a.getAttribute("href") === "#" + id);
        });
      });
    }, { rootMargin: "-18% 0px -70% 0px", threshold: 0 });
    Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
  }
  bindToc(document.querySelector(".toc-card"));
  bindToc(document.querySelector(".secnav"));

  var vixEl = document.getElementById("calc-vix");
  var dailyEl = document.getElementById("calc-daily");
  var monthlyEl = document.getElementById("calc-monthly");
  var hintEl = document.getElementById("calc-hint");
  var presets = Array.prototype.slice.call(document.querySelectorAll(".preset-row button[data-vix]"));
  var SQRT252 = Math.sqrt(252);
  var SQRT12 = Math.sqrt(12);

  function fmtPct(x) {
    return x.toFixed(2) + "%";
  }
  function updatePresets(v) {
    presets.forEach(function (b) {
      var pv = parseFloat(b.getAttribute("data-vix"));
      b.setAttribute("aria-pressed", String(Math.abs(pv - v) < 1e-9));
    });
  }
  function calc() {
    if (!vixEl || !dailyEl || !monthlyEl) return;
    var v = parseFloat(vixEl.value);
    if (!isFinite(v) || v <= 0) {
      dailyEl.textContent = "—";
      monthlyEl.textContent = "—";
      if (hintEl) hintEl.textContent = "請輸入大於 0 的 VIX 讀數。";
      return;
    }
    var daily = v / SQRT252;
    var monthly = v / SQRT12;
    dailyEl.textContent = fmtPct(daily);
    monthlyEl.textContent = fmtPct(monthly);
    if (hintEl) {
      hintEl.textContent =
        "以 VIX " + v.toFixed(2) + " 計算：" +
        v.toFixed(2) + " ÷ √252 ≈ " + daily.toFixed(2) + "%，" +
        v.toFixed(2) + " ÷ √12 ≈ " + monthly.toFixed(2) +
        "%。預設值為 2026 年 12 月 1 日 Cboe 官方收市 19.26。";
    }
    updatePresets(v);
    // keep esc() live so a future label path is safe
    if (vixEl.hasAttribute("data-debug")) vixEl.setAttribute("data-label", esc(String(v)));
  }
  if (vixEl) {
    vixEl.addEventListener("input", calc);
    vixEl.addEventListener("change", calc);
  }
  presets.forEach(function (b) {
    b.addEventListener("click", function () {
      var pv = parseFloat(b.getAttribute("data-vix"));
      if (!isFinite(pv) || !vixEl) return;
      vixEl.value = String(pv);
      calc();
    });
  });
  calc();
})();
