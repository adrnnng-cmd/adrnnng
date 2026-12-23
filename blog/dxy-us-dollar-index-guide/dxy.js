// Article-only calculator for /blog/dxy-us-dollar-index-guide/.
// Lightweight DXY calculator (#calc-dxy) using the ICE formula:
// USDX = 50.14348112 x EURUSD^-0.576 x USDJPY^0.136 x GBPUSD^-0.119 x USDCAD^0.091 x USDSEK^0.042 x USDCHF^0.036
// Loaded as a module by the blog template. Shared TOC highlighting lives in /assets/js/blog.js.

(function () {
  "use strict";

  var C = 50.14348112;
  var KEYS = ["eur", "jpy", "gbp", "cad", "sek", "chf"];
  var EXP = { eur: -0.576, jpy: 0.136, gbp: -0.119, cad: 0.091, sek: 0.042, chf: 0.036 };
  var NAME = { eur: "EURUSD", jpy: "USDJPY", gbp: "GBPUSD", cad: "USDCAD", sek: "USDSEK", chf: "USDCHF" };
  // Federal Reserve H.10 noon buying rates, 18 Dec 2026 (release 21 Dec 2026).
  var BASE = { eur: 1.0693, jpy: 161.67, gbp: 1.2787, cad: 1.4418, sek: 10.5236, chf: 0.8683 };

  function dxy(r) {
    var v = C;
    for (var i = 0; i < KEYS.length; i++) v *= Math.pow(r[KEYS[i]], EXP[KEYS[i]]);
    return v;
  }
  var BASE_DXY = dxy(BASE);

  var inputs = {};
  KEYS.forEach(function (k) { inputs[k] = document.getElementById("dxy-" + k); });
  if (!inputs.eur) return;
  var valueEl = document.getElementById("dxy-value");
  var changeEl = document.getElementById("dxy-change");
  var baseEl = document.getElementById("dxy-base");
  var hintEl = document.getElementById("dxy-hint");
  var buttons = Array.prototype.slice.call(document.querySelectorAll("#calc-dxy .preset-row button[data-preset]"));

  function parse(el) {
    var s = String(el.value || "").replace(/,/g, "").trim();
    if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
    var n = parseFloat(s);
    return isFinite(n) && n > 0 ? n : NaN;
  }
  function pct(x) { return (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(2) + "%"; }

  function readAll() {
    var r = {};
    for (var i = 0; i < KEYS.length; i++) {
      var n = parse(inputs[KEYS[i]]);
      if (!isFinite(n)) return null;
      r[KEYS[i]] = n;
    }
    return r;
  }

  function syncPresets(r) {
    buttons.forEach(function (b) {
      var p = presetRates(b.getAttribute("data-preset"));
      var same = !!r && KEYS.every(function (k) { return Math.abs(p[k] - r[k]) < 1e-9; });
      b.setAttribute("aria-pressed", String(same));
    });
  }

  function presetRates(id) {
    var r = {};
    KEYS.forEach(function (k) { r[k] = BASE[k]; });
    if (id === "eur-up") r.eur = BASE.eur * 1.01;
    if (id === "jpy-weak") r.jpy = BASE.jpy * 1.01; // USDJPY up 1% = yen weaker vs USD
    if (id === "all-usd-up") {
      r.eur = BASE.eur / 1.01; r.gbp = BASE.gbp / 1.01;
      r.jpy = BASE.jpy * 1.01; r.cad = BASE.cad * 1.01; r.sek = BASE.sek * 1.01; r.chf = BASE.chf * 1.01;
    }
    return r;
  }

  function fmtRate(k, v) {
    var d = (k === "jpy" || k === "sek") ? 4 : 6;
    var s = v.toFixed(d).replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function calc() {
    var r = readAll();
    if (!r) {
      valueEl.textContent = "—";
      changeEl.textContent = "—";
      baseEl.textContent = "—";
      if (hintEl) hintEl.textContent = "請輸入六個大於 0 的匯率。";
      syncPresets(null);
      return;
    }
    var v = dxy(r);
    valueEl.textContent = v.toFixed(3);
    changeEl.textContent = pct((v / BASE_DXY - 1) * 100);
    var b = (v / 100 - 1) * 100;
    baseEl.textContent = (b >= 0 ? "高 " : "低 ") + Math.abs(b).toFixed(2) + "%";
    if (hintEl) {
      var parts = KEYS.map(function (k) {
        var e = EXP[k];
        return fmtRate(k, r[k]) + "^" + (e < 0 ? "−" : "") + Math.abs(e).toFixed(3);
      });
      var contrib = KEYS.filter(function (k) { return Math.abs(r[k] / BASE[k] - 1) > 1e-12; }).map(function (k) {
        return NAME[k] + " " + pct((r[k] / BASE[k] - 1) * 100) + " → DXY " + pct((Math.pow(r[k] / BASE[k], EXP[k]) - 1) * 100);
      });
      hintEl.textContent = "50.14348112 × " + parts.join(" × ") + " ≈ " + v.toFixed(3) + "。" +
        (contrib.length ? "相對預設值：" + contrib.join("；") + "。" : "預設值為聯儲局 H.10 在 2026 年 12 月 18 日的參考匯率。");
    }
    syncPresets(r);
  }

  KEYS.forEach(function (k) {
    inputs[k].addEventListener("input", calc);
    inputs[k].addEventListener("change", calc);
  });
  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      var r = presetRates(b.getAttribute("data-preset"));
      KEYS.forEach(function (k) { inputs[k].value = fmtRate(k, r[k]); });
      calc();
    });
  });
  calc();
})();
