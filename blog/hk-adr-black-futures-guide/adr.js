// Article-only calculator for /blog/hk-adr-black-futures-guide/.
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

  var NAMES = {
    BABA: "阿里巴巴（BABA／9988，1 張 ADR = 8 股）",
    JD: "京東（JD／9618，1 張 ADR = 2 股）",
    NTES: "網易（NTES／9999，1 張 ADR = 5 股）",
    HSBC: "滙豐（HSBC／0005，1 張 ADR = 5 股）",
    TCEHY: "騰訊（TCEHY／0700，1 張 ADR = 1 股，無主辦 OTC）",
    CUSTOM: "自訂比例"
  };

  var adrEl = document.getElementById("calc-adr");
  var nEl = document.getElementById("calc-n");
  var fxEl = document.getElementById("calc-fx");
  var hkEl = document.getElementById("calc-hk");
  var impliedEl = document.getElementById("calc-implied");
  var diffEl = document.getElementById("calc-diff");
  var premEl = document.getElementById("calc-prem");
  var hintEl = document.getElementById("calc-hint");
  var presets = Array.prototype.slice.call(document.querySelectorAll(".preset-row button[data-key]"));
  var currentKey = "BABA";

  function fmt2(x) {
    var neg = x < 0;
    var v = Math.abs(x).toFixed(2);
    return (neg ? "−" : "") + v;
  }
  function parseNum(el) {
    if (!el) return NaN;
    return parseFloat(el.value);
  }
  function setPressed(key) {
    presets.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-key") === key));
    });
  }
  function calc() {
    if (!impliedEl || !diffEl || !premEl) return;
    var adr = parseNum(adrEl);
    var n = parseNum(nEl);
    var fx = parseNum(fxEl);
    var hk = parseNum(hkEl);
    if (![adr, n, fx, hk].every(function (v) { return isFinite(v) && v > 0; })) {
      impliedEl.textContent = "—";
      diffEl.textContent = "—";
      premEl.textContent = "—";
      if (hintEl) hintEl.textContent = "請輸入大於 0 的 ADR 美元價、換股比例 N、匯率及港股上日收市價。";
      return;
    }
    var implied = adr * fx / n;
    var diff = implied - hk;
    var prem = implied / hk - 1;
    impliedEl.textContent = fmt2(implied);
    var diffTxt = (diff > 0 ? "+" : "") + fmt2(diff);
    diffEl.textContent = diffTxt;
    var pct = Math.abs(prem * 100).toFixed(2) + "%";
    var label;
    if (Math.abs(prem) < 0.00005) {
      label = "持平 0.00%";
    } else if (prem > 0) {
      label = "溢價 " + pct;
    } else {
      label = "折讓 " + pct;
    }
    premEl.textContent = label;
    var name = NAMES[currentKey] || NAMES.CUSTOM;
    if (hintEl) {
      hintEl.textContent =
        "以" + name + "計算：" +
        fmt2(adr) + " × " + fmt2(fx) + " ÷ " + fmt2(n) +
        " = " + fmt2(implied) + " 港元；相對上日收市 " + fmt2(hk) +
        " 港元，" + label +
        "。數字僅供試算，不是即時行情或投資建議。";
    }
  }

  [adrEl, nEl, fxEl, hkEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener("input", function () {
      if (el === nEl) {
        currentKey = "CUSTOM";
        setPressed("CUSTOM");
      }
      calc();
    });
    el.addEventListener("change", calc);
  });
  presets.forEach(function (b) {
    b.addEventListener("click", function () {
      var key = b.getAttribute("data-key");
      var n = b.getAttribute("data-n");
      currentKey = key || "CUSTOM";
      if (n && nEl) nEl.value = n;
      setPressed(currentKey);
      calc();
    });
  });
  calc();
  // keep esc() referenced so future label paths stay consistent
  if (adrEl && adrEl.hasAttribute("data-debug")) {
    adrEl.setAttribute("data-label", esc(adrEl.value || ""));
  }
})();
