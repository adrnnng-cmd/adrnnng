// Article-only widget for /blog/hk-etf-high-dividend-guide/.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  function fmtMoney(x) {
    var neg = x < 0;
    var n = Math.round(Math.abs(x) * 100) / 100;
    var parts = n.toFixed(2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "−" : "") + parts.join(".");
  }
  function fmtYears(x) {
    var n = Math.round(x * 10) / 10;
    return (Math.abs(n - Math.round(n)) < 1e-9 ? String(Math.round(n)) : n.toFixed(1)) + " 年";
  }
  function num(el) {
    if (!el) return NaN;
    return parseFloat(String(el.value).replace(/,/g, ""));
  }




  var table = document.getElementById("etf-table");
  var qEl = document.getElementById("etf-q");
  var countEl = document.getElementById("etf-count");
  var catBtns = Array.prototype.slice.call(document.querySelectorAll("#etf-cat button[data-cat]"));
  var cat = "all";

  function filterEtf() {
    if (!table) return;
    var q = qEl ? String(qEl.value).trim().toLowerCase() : "";
    var rows = Array.prototype.slice.call(table.querySelectorAll("tbody tr"));
    var shown = 0;
    rows.forEach(function (tr) {
      var okCat = cat === "all" || tr.getAttribute("data-cat") === cat;
      var hay = (tr.getAttribute("data-q") || "") + " " + tr.textContent;
      var okQ = !q || hay.toLowerCase().indexOf(q) !== -1;
      var on = okCat && okQ;
      tr.hidden = !on;
      if (on) shown += 1;
    });
    if (countEl) {
      var label = { all: "全部", hsi: "恒指大市", div: "高息股", cc: "備兌認購高息" }[cat] || "全部";
      countEl.textContent = q
        ? "在「" + label + "」之中，符合「" + qEl.value + "」的有 " + shown + " 隻。"
        : "顯示 " + shown + " 隻（" + label + "）。";
    }
  }
  catBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      cat = b.getAttribute("data-cat") || "all";
      catBtns.forEach(function (x) {
        x.setAttribute("aria-pressed", String(x === b));
      });
      filterEtf();
    });
  });
  if (qEl) {
    qEl.addEventListener("input", filterEtf);
    qEl.addEventListener("change", filterEtf);
  }
  filterEtf();

  var amtEl = document.getElementById("calc-amt");
  var yearsEl = document.getElementById("calc-years");
  var toEl = document.getElementById("calc-to");
  var terEl = document.getElementById("calc-ter");
  var outEtf = document.getElementById("out-etf");
  var outStk = document.getElementById("out-stk");
  var outDiff = document.getElementById("out-diff");
  var outBe = document.getElementById("out-be");
  var hintEl = document.getElementById("calc-hint");
  var terPresets = Array.prototype.slice.call(document.querySelectorAll(".preset-row button[data-ter]"));

  function updateTerPresets(t) {
    terPresets.forEach(function (b) {
      var v = parseFloat(b.getAttribute("data-ter"));
      b.setAttribute("aria-pressed", String(Math.abs(v - t) < 1e-9));
    });
  }

  function calc() {
    var amt = num(amtEl);
    var years = num(yearsEl);
    var turnover = num(toEl);
    var terPct = num(terEl);
    if (!isFinite(amt) || amt < 0 || !isFinite(years) || years < 0 || !isFinite(turnover) || turnover < 0 || !isFinite(terPct) || terPct < 0) {
      if (outEtf) outEtf.textContent = "—";
      if (outStk) outStk.textContent = "—";
      if (outDiff) outDiff.textContent = "—";
      if (outBe) outBe.textContent = "—";
      if (hintEl) hintEl.textContent = "請輸入有效的投入金額、持有年期、每年換手次數與經常性開支。";
      return;
    }
    var etf = amt * (terPct / 100) * years;
    var trips = 1 + turnover * years;
    var stk = amt * 0.001 * 2 * trips;
    var diff = stk - etf;
    var ter = terPct / 100;
    var stampPa = 0.002 * turnover;
    var beText;
    var beHint;
    if (ter <= stampPa + 1e-15) {
      beText = "即時佔優";
      beHint = "以現時換手假設，ETF 每年經常性開支不高於正股因額外換手而重複繳付的印花稅，持有期再短，單計這兩項都是 ETF 較平。";
    } else {
      var be = 0.002 / (ter - stampPa);
      beText = fmtYears(be);
      if (years + 1e-12 < be) {
        beHint = "以目前假設，持有滿 " + fmtYears(be) + " 之後，ETF 累計年費才會追平正股印花稅；在 " + fmtYears(years) + " 的年期內，單計這兩項是正股較平。";
      } else if (Math.abs(years - be) < 0.05) {
        beHint = "目前年期大約等於損益兩平點（" + fmtYears(be) + "）。";
      } else {
        beHint = "損益兩平點約為 " + fmtYears(be) + "。超過此年期後，ETF 累計年費會高過「期初買入、期末賣出，再加你設定的換手」所繳的正股印花稅。";
      }
    }
    if (outEtf) outEtf.textContent = fmtMoney(etf) + " 港元";
    if (outStk) outStk.textContent = fmtMoney(stk) + " 港元";
    if (outDiff) outDiff.textContent = fmtMoney(diff) + " 港元";
    if (outBe) outBe.textContent = beText;
    updateTerPresets(terPct);
    if (hintEl) {
      hintEl.textContent =
        "以投入 " + fmtMoney(amt) + " 港元、持有 " + String(years) +
        " 年、每年額外換手 " + String(turnover) + " 次、TER " + String(terPct) +
        "% 計算。正股印花稅 = 0.1% × 2 ×（1 次往來 + 每年換手次數 × 年期）。ETF 開支 = 投入金額 × TER × 年期（單利、未複利）。差額為正，代表同一年期內正股印花稅較高。" + beHint +
        " 未計經紀佣金、法定徵費、買賣差價同追蹤偏離。";
    }
  }

  [amtEl, yearsEl, toEl, terEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener("input", calc);
    el.addEventListener("change", calc);
  });
  terPresets.forEach(function (b) {
    b.addEventListener("click", function () {
      if (!terEl) return;
      terEl.value = b.getAttribute("data-ter");
      calc();
    });
  });
  calc();
})();
