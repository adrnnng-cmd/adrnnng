// Article-only widget for /blog/hk-tick-size-odd-lots-rights-issue-guide/.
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
  function fmtPrice(x, d) {
    var dec = d == null ? 3 : d;
    var m = Math.pow(10, dec);
    var n = Math.round(x * m) / m;
    return n.toFixed(dec);
  }
  function fmtTick(x) {
    return (Math.round(x * 1000) / 1000).toFixed(3);
  }
  function fmtPct(x) {
    var pct = x * 100;
    var s = (Math.round(pct * 1e6) / 1e6).toFixed(6);
    s = s.replace(/0+$/, "").replace(/\.$/, "");
    if (s.indexOf(".") === -1) s += ".0";
    return s + "%";
  }
  function fmtPct2(x) {
    return (Math.round(x * 10000) / 100).toFixed(2) + "%";
  }




  /* Official Part A bands: first band inclusive both ends; later bands exclusive of lower, inclusive of upper. */
  function tickCurrent(p) {
    if (!(p >= 0.01 && p <= 9995)) return null;
    if (p <= 0.25) return 0.001;
    if (p <= 10) return 0.005;
    if (p <= 20) return 0.01;
    if (p <= 50) return 0.02;
    if (p <= 100) return 0.05;
    if (p <= 200) return 0.1;
    if (p <= 500) return 0.2;
    if (p <= 1000) return 0.5;
    if (p <= 2000) return 1;
    if (p <= 5000) return 2;
    return 5;
  }
  function tickPre2025(p) {
    if (!(p >= 0.01 && p <= 9995)) return null;
    if (p <= 0.25) return 0.001;
    if (p <= 0.5) return 0.005;
    if (p <= 10) return 0.01;
    if (p <= 20) return 0.02;
    if (p <= 50) return 0.05;
    if (p <= 100) return 0.05;
    if (p <= 200) return 0.1;
    if (p <= 500) return 0.2;
    if (p <= 1000) return 0.5;
    if (p <= 2000) return 1;
    if (p <= 5000) return 2;
    return 5;
  }
  function currentBandLabel(p) {
    if (p <= 0.25) return "0.01 至 0.25 港元（含兩端）";
    if (p <= 10) return "超過 0.25 至 10.00 港元";
    if (p <= 20) return "超過 10.00 至 20.00 港元";
    if (p <= 50) return "超過 20.00 至 50.00 港元";
    if (p <= 100) return "超過 50.00 至 100.00 港元";
    if (p <= 200) return "超過 100.00 至 200.00 港元";
    if (p <= 500) return "超過 200.00 至 500.00 港元";
    if (p <= 1000) return "超過 500.00 至 1,000.00 港元";
    if (p <= 2000) return "超過 1,000.00 至 2,000.00 港元";
    if (p <= 5000) return "超過 2,000.00 至 5,000.00 港元";
    return "超過 5,000.00 至 9,995.00 港元";
  }
  function phaseNote(p, cur, old) {
    if (cur === old) return "此價段在兩階段改革中維持不變。";
    var drop = Math.round((1 - cur / old) * 100);
    if (p > 0.5 && p <= 10) {
      return "現行一格 " + fmtTick(cur) + " 港元，是 2026 年 8 月 3 日第二階段由 " + fmtTick(old) + " 港元收窄而來（−" + drop + "%）。";
    }
    if (p > 10 && p <= 50) {
      return "現行一格 " + fmtTick(cur) + " 港元，是 2025 年 8 月 4 日第一階段由 " + fmtTick(old) + " 港元收窄而來（−" + drop + "%）。";
    }
    return "現行一格較 2025 年 8 月前收窄 −" + drop + "%。";
  }

  var tickPriceEl = document.getElementById("tick-price");
  var tickNowEl = document.getElementById("tick-now");
  var tickPctEl = document.getElementById("tick-pct");
  var tickOldEl = document.getElementById("tick-old");
  var tickChgEl = document.getElementById("tick-chg");
  var tickHintEl = document.getElementById("tick-hint");
  var tickPresets = Array.prototype.slice.call(document.querySelectorAll("#tick-calc-box .preset-row button[data-price]"));

  function setTickPresets(p) {
    tickPresets.forEach(function (b) {
      var v = Number(b.getAttribute("data-price"));
      b.setAttribute("aria-pressed", Math.abs(v - p) < 1e-9 ? "true" : "false");
    });
  }

  function calcTick() {
    var raw = tickPriceEl ? tickPriceEl.value : "";
    var p = Number(raw);
    if (!isFinite(p) || raw === "" || p < 0) {
      if (tickNowEl) tickNowEl.textContent = "—";
      if (tickPctEl) tickPctEl.textContent = "—";
      if (tickOldEl) tickOldEl.textContent = "—";
      if (tickChgEl) tickChgEl.textContent = "—";
      if (tickHintEl) tickHintEl.textContent = "請輸入 0.01 至 9,995.00 港元之間的股價。";
      return;
    }
    if (p < 0.01) {
      if (tickNowEl) tickNowEl.textContent = "—";
      if (tickPctEl) tickPctEl.textContent = "—";
      if (tickOldEl) tickOldEl.textContent = "—";
      if (tickChgEl) tickChgEl.textContent = "—";
      if (tickHintEl) {
        tickHintEl.textContent = "主板自動對盤最低價為 0.01 港元。低於 0.01 港元的買賣只可走碎股板，系統下限為 0.001 港元，並受 5 倍／五分一名義價格限制。";
      }
      setTickPresets(NaN);
      return;
    }
    if (p > 9995) {
      if (tickNowEl) tickNowEl.textContent = "—";
      if (tickPctEl) tickPctEl.textContent = "—";
      if (tickOldEl) tickOldEl.textContent = "—";
      if (tickChgEl) tickChgEl.textContent = "—";
      if (tickHintEl) {
        tickHintEl.textContent = "A 部價位表上限為 9,995.00 港元（一格 5.00 港元）。上市規則 13.64 把 9,995.00 港元列為價格上端，交易所可要求分拆或改交易方法。";
      }
      setTickPresets(NaN);
      return;
    }
    var cur = tickCurrent(p);
    var old = tickPre2025(p);
    var pct = (cur / p) * 100;
    var chgTxt = "不變";
    if (cur < old) {
      chgTxt = "−" + String(Math.round((1 - cur / old) * 100)) + "%";
    } else if (cur > old) {
      chgTxt = "較舊制為闊";
    }
    if (tickNowEl) tickNowEl.textContent = fmtTick(cur) + " 港元";
    if (tickPctEl) tickPctEl.textContent = fmtPct(pct / 100);
    if (tickOldEl) tickOldEl.textContent = fmtTick(old) + " 港元";
    if (tickChgEl) tickChgEl.textContent = chgTxt;
    if (tickHintEl) {
      tickHintEl.textContent = fmtPrice(p, p >= 100 ? 2 : 3) + " 港元落在「" + currentBandLabel(p) + "」。" + phaseNote(p, cur, old);
    }
    setTickPresets(p);
  }

  if (tickPriceEl) {
    tickPriceEl.addEventListener("input", calcTick);
    tickPriceEl.addEventListener("change", calcTick);
  }
  tickPresets.forEach(function (b) {
    b.addEventListener("click", function () {
      if (!tickPriceEl) return;
      tickPriceEl.value = Number(b.getAttribute("data-price")).toFixed(2);
      calcTick();
    });
  });
  calcTick();

  var pEl = document.getElementById("terp-price");
  var xEl = document.getElementById("terp-x");
  var yEl = document.getElementById("terp-y");
  var rEl = document.getElementById("terp-rights");
  var sEl = document.getElementById("terp-shares");
  var outTerp = document.getElementById("terp-out-terp");
  var outNpr = document.getElementById("terp-out-npr");
  var outDil = document.getElementById("terp-out-dil");
  var outCash = document.getElementById("terp-out-cash");
  var terpHint = document.getElementById("terp-hint");

  function calcTerp() {
    var P = Number(pEl && pEl.value);
    var X = Number(xEl && xEl.value);
    var Y = Number(yEl && yEl.value);
    var R = Number(rEl && rEl.value);
    var S = Number(sEl && sEl.value);
    if (!(P > 0) || !(X >= 1) || !(Y >= 1) || !(R >= 0) || !(S >= 1) || !isFinite(P + X + Y + R + S)) {
      if (outTerp) outTerp.textContent = "—";
      if (outNpr) outNpr.textContent = "—";
      if (outDil) outDil.textContent = "—";
      if (outCash) outCash.textContent = "—";
      if (terpHint) terpHint.textContent = "請輸入正數的除權前股價、供股比例、供股價與持股數。供股比例以「每持有 X 股可供 Y 股」輸入，例如 2 供 1 即 X = 2、Y = 1。";
      return;
    }
    X = Math.floor(X);
    Y = Math.floor(Y);
    S = Math.floor(S);
    var terp = (X * P + Y * R) / (X + Y);
    var npr = terp - R;
    var dil = Y / (X + Y);
    var entitled = Math.floor(S / X) * Y;
    var rem = S % X;
    var cash = entitled * R;
    var valueDil = (P - terp) / P;
    if (outTerp) outTerp.textContent = fmtPrice(terp, 3) + " 港元";
    if (outNpr) {
      outNpr.textContent = npr >= 0 ? (fmtPrice(npr, 3) + " 港元") : (fmtPrice(npr, 3) + " 港元（負值）");
    }
    if (outDil) outDil.textContent = fmtPct2(dil);
    if (outCash) outCash.textContent = fmtMoney(cash) + " 港元";
    var parts = [];
    parts.push(
      "以除權前 " + fmtPrice(P, 3) + " 港元、每持有 " + String(X) + " 股可供 " + String(Y) +
      " 股、供股價 " + fmtPrice(R, 3) + " 港元、持股 " + String(S) + " 股計算。"
    );
    parts.push("TERP ≈ " + fmtPrice(terp, 3) + " 港元；可供 " + String(entitled) + " 股，需額外投入 " + fmtMoney(cash) + " 港元。");
    if (rem > 0) {
      parts.push("另有 " + String(rem) + " 股不能湊成完整供股倍數，本器不計算這些餘股的供股權。");
    }
    if (npr < 0) {
      parts.push("供股價高於 TERP，供股權理論價值為負，市場上通常難以賣出有意義的權利金。");
    } else {
      parts.push("若屬可供轉讓的供股，理論上賣出全部供股權可收回約 " + fmtMoney(entitled * Math.max(npr, 0)) + " 港元。");
    }
    var gate = "以除權前股價作簡化參考，價值攤薄約 " + fmtPct2(valueDil) + "，";
    if (valueDil >= 0.25) {
      gate += "達到或超過規則 7.27B 的 25% 門檻；發行人須證明有特殊情況，否則原則上不能進行。正式計算須用規則的基準價及 12 個月累計。";
    } else {
      gate += "低於規則 7.27B 的 25% 門檻；正式計算須用規則的基準價及 12 個月累計。";
    }
    parts.push(gate);
    if (terpHint) terpHint.textContent = parts.join("");
  }

  [pEl, xEl, yEl, rEl, sEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener("input", calcTerp);
    el.addEventListener("change", calcTerp);
  });
  calcTerp();
})();
