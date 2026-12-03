// Article-only calculator for /blog/hk-warrants-cbbc-guide/.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  var PRESETS = {
    "bear-r": { type: "bear", strike: 110, call: 100, low: 90, high: 106, ratio: 100, units: 100 },
    "bull-r": { type: "bull", strike: 90, call: 95, low: 92, high: 110, ratio: 50, units: 100 },
    "bull-zero": { type: "bull", strike: 90, call: 95, low: 88, high: 110, ratio: 50, units: 100 },
    "bull-n": { type: "bull", strike: 90, call: 90, low: 88, high: 110, ratio: 50, units: 100 }
  };

  var typeEl = document.getElementById("calc-type");
  var strikeEl = document.getElementById("calc-strike");
  var callEl = document.getElementById("calc-call");
  var lowEl = document.getElementById("calc-low");
  var highEl = document.getElementById("calc-high");
  var ratioEl = document.getElementById("calc-ratio");
  var unitsEl = document.getElementById("calc-units");
  var catEl = document.getElementById("calc-cat");
  var unitEl = document.getElementById("calc-unit");
  var totalEl = document.getElementById("calc-total");
  var hintEl = document.getElementById("calc-hint");
  var outEl = document.getElementById("calc-out");
  var buttons = document.querySelectorAll(".preset-row button[data-preset]");

  function num(el) {
    if (!el) return NaN;
    return parseFloat(String(el.value).replace(/,/g, ""));
  }
  function fmtUnit(n) {
    return "HK$" + n.toFixed(4);
  }
  function fmtTotal(n) {
    return "HK$" + n.toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function setPressed(id) {
    buttons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-preset") === id));
    });
  }
  function applyPreset(id, mark) {
    var p = PRESETS[id];
    if (!p) return;
    typeEl.value = p.type;
    strikeEl.value = String(p.strike);
    callEl.value = String(p.call);
    lowEl.value = String(p.low);
    highEl.value = String(p.high);
    ratioEl.value = String(p.ratio);
    unitsEl.value = String(p.units);
    if (mark) setPressed(id);
    run();
  }
  function run() {
    var type = typeEl ? typeEl.value : "bear";
    var strike = num(strikeEl);
    var call = num(callEl);
    var low = num(lowEl);
    var high = num(highEl);
    var ratio = num(ratioEl);
    var units = num(unitsEl);
    if (![strike, call, low, high, ratio, units].every(isFinite) || strike < 0 || call < 0 || low < 0 || high < 0 || ratio <= 0 || units < 0) {
      catEl.textContent = "—";
      unitEl.textContent = "—";
      totalEl.textContent = "—";
      outEl.classList.remove("is-zero");
      hintEl.textContent = "請輸入有效的非負數字；換股比率須大於零。";
      return;
    }

    var isN = Math.abs(call - strike) < 1e-12;
    var cat = isN ? "N 類" : "R 類";
    var notes = [];
    if (type === "bull" && call < strike - 1e-12) {
      notes.push("一般而言，牛證的收回價不應低於行使價，請再核對該系列條款。");
    }
    if (type === "bear" && call > strike + 1e-12) {
      notes.push("一般而言，熊證的收回價不應高於行使價，請再核對該系列條款。");
    }
    if (low > high + 1e-12) {
      notes.push("觀察期最低價高於最高價，數字可能前後矛盾。");
    }
    if (type === "bull" && low > call + 1e-12) {
      notes.push("牛證須在現貨等於或低於收回價時才打靶；若觀察期最低價仍高於收回價，強制收回可能尚未發生。");
    }
    if (type === "bear" && high < call - 1e-12) {
      notes.push("熊證須在現貨等於或高於收回價時才打靶；若觀察期最高價仍低於收回價，強制收回可能尚未發生。");
    }

    var residual = 0;
    var extreme = type === "bull" ? low : high;
    if (isN) {
      residual = 0;
    } else if (type === "bull") {
      residual = Math.max(0, (low - strike) / ratio);
    } else {
      residual = Math.max(0, (strike - high) / ratio);
    }
    var total = residual * units;
    var isZero = residual <= 0;

    catEl.textContent = cat;
    unitEl.textContent = fmtUnit(residual);
    totalEl.textContent = fmtTotal(total);
    outEl.classList.toggle("is-zero", isZero);

    var parts = [];
    if (isN) {
      parts.push("收回價等於行使價，屬 N 類：一旦發生強制收回事件，剩餘價值為零，不會獲派現金。");
    } else if (type === "bull") {
      parts.push("屬 R 類牛證。公式：max(0,（觀察期最低價 " + low + " − 行使價 " + strike + "）÷ 換股比率 " + ratio + "）= 每份 " + fmtUnit(residual) + "。");
      if (isZero) {
        parts.push("因為觀察期最低價等於或低於行使價，剩餘價值被「走光」，總派發為零。R 類並不保證打靶後仍可取回部分本金。");
      } else {
        parts.push("持有 " + units.toLocaleString("en-HK") + " 份，總派發 " + fmtTotal(total) + "。這是教育試算，尚未計入任何行使開支，亦未做上市文件規定的進位。");
      }
    } else {
      parts.push("屬 R 類熊證。公式：max(0,（行使價 " + strike + " − 觀察期最高價 " + high + "）÷ 換股比率 " + ratio + "）= 每份 " + fmtUnit(residual) + "。");
      if (isZero) {
        parts.push("因為觀察期最高價等於或高於行使價，剩餘價值被「走光」，總派發為零。R 類並不保證打靶後仍可取回部分本金。");
      } else {
        parts.push("持有 " + units.toLocaleString("en-HK") + " 份，總派發 " + fmtTotal(total) + "。這是教育試算，尚未計入任何行使開支，亦未做上市文件規定的進位。");
      }
    }
    if (notes.length) parts = parts.concat(notes);
    hintEl.textContent = parts.join(" ");
  }

  ["change", "input"].forEach(function (ev) {
    [typeEl, strikeEl, callEl, lowEl, highEl, ratioEl, unitsEl].forEach(function (el) {
      if (el) el.addEventListener(ev, function () { setPressed(""); run(); });
    });
  });
  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      applyPreset(b.getAttribute("data-preset"), true);
    });
  });
  run();
})();
