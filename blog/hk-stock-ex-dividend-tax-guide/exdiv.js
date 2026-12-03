// Article-only calculator for /blog/hk-stock-ex-dividend-tax-guide/.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }
  function fmtMoney(x) {
    var n = Math.round(x * 100) / 100;
    var parts = n.toFixed(2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }
  function fmtPrice(x) {
    var n = Math.round(x * 1000) / 1000;
    var s = n.toFixed(3);
    if (s.charAt(s.length - 1) === "0") s = s.slice(0, -1);
    return s;
  }
  function fmtPct(x) {
    return (Math.round(x * 10000) / 100).toFixed(2) + "%";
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

  var priceEl = document.getElementById("calc-price");
  var dpsEl = document.getElementById("calc-dps");
  var sharesEl = document.getElementById("calc-shares");
  var taxEl = document.getElementById("calc-tax");
  var feePctEl = document.getElementById("calc-fee-pct");
  var feeMinEl = document.getElementById("calc-fee-min");
  var outEx = document.getElementById("out-ex");
  var outGross = document.getElementById("out-gross");
  var outTax = document.getElementById("out-tax");
  var outFee = document.getElementById("out-fee");
  var outNet = document.getElementById("out-net");
  var outYield = document.getElementById("out-yield");
  var hintEl = document.getElementById("calc-hint");
  var presets = Array.prototype.slice.call(document.querySelectorAll(".preset-row button[data-tax]"));

  function num(el) {
    if (!el) return NaN;
    return parseFloat(String(el.value).replace(/,/g, ""));
  }

  function updatePresets(t) {
    presets.forEach(function (b) {
      b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-tax")) === t));
    });
  }

  function calc() {
    var price = num(priceEl);
    var dps = num(dpsEl);
    var shares = num(sharesEl);
    var taxPct = num(taxEl);
    var feePct = num(feePctEl);
    var feeMin = num(feeMinEl);
    if (!isFinite(price) || price < 0 || !isFinite(dps) || dps < 0 || !isFinite(shares) || shares <= 0) {
      if (outEx) outEx.textContent = "—";
      if (outGross) outGross.textContent = "—";
      if (outTax) outTax.textContent = "—";
      if (outFee) outFee.textContent = "—";
      if (outNet) outNet.textContent = "—";
      if (outYield) outYield.textContent = "—";
      if (hintEl) hintEl.textContent = "請輸入有效的收市價、每股股息與持股數量。";
      return;
    }
    if (!isFinite(taxPct) || taxPct < 0) taxPct = 0;
    if (!isFinite(feePct) || feePct < 0) feePct = 0;
    if (!isFinite(feeMin) || feeMin < 0) feeMin = 0;

    var ex = price - dps;
    var gross = dps * shares;
    var tax = gross * (taxPct / 100);
    var fee = Math.max(feeMin, gross * (feePct / 100));
    var net = gross - tax - fee;
    if (net < 0) {
      fee = Math.max(0, gross - tax);
      net = 0;
    }
    var cost = price * shares;
    var yld = cost > 0 ? (net / cost) * 100 : 0;

    if (outEx) outEx.textContent = fmtPrice(ex) + " 港元";
    if (outGross) outGross.textContent = fmtMoney(gross) + " 港元";
    if (outTax) outTax.textContent = fmtMoney(tax) + " 港元";
    if (outFee) outFee.textContent = fmtMoney(fee) + " 港元";
    if (outNet) outNet.textContent = fmtMoney(net) + " 港元";
    if (outYield) outYield.textContent = (Math.round(yld * 100) / 100).toFixed(2) + "%";
    updatePresets(taxPct);
    if (hintEl) {
      hintEl.textContent =
        "以除淨前收市價 " + fmtPrice(price) + " 港元、每股股息 " + fmtPrice(dps) +
        " 港元、" + String(Math.round(shares)) + " 股、稅率 " + String(taxPct) +
        "%、收取費 " + (Math.round(feePct * 100) / 100) + "%（最低 " + fmtMoney(feeMin) +
        " 港元）計算。理論除淨開市價按毛股息下調；實收息率 = 實收現金 ÷（持股 × 除淨前收市價）。收取費按總股息毛額計算，再與最低收費取較高者。";
    }
    if (priceEl && priceEl.hasAttribute("data-debug")) priceEl.setAttribute("data-label", esc(String(price)));
  }

  [priceEl, dpsEl, sharesEl, taxEl, feePctEl, feeMinEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener("input", calc);
    el.addEventListener("change", calc);
  });
  presets.forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-tax");
      if (!taxEl) return;
      taxEl.value = String(t);
      calc();
    });
  });
  calc();
})();
