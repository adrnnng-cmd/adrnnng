// Article-only calculators for /blog/hk-warrants-cbbc-guide/ (tutorial hub upgrade).
// Four lightweight calculators: residual value (#cbbc-calc / #calc-residual), knock-out distance
// (#calc-knockout), CBBC gearing & breakeven (#calc-gearing), warrant gearing & moneyness (#calc-warrant),
// plus a small street-ratio helper (#street-helper).
// Shared TOC highlighting lives in /assets/js/blog.js. The header menu is owned by /assets/js/site.js.

(function () {
  "use strict";

  var EPS = 1e-9;

  function $(id) { return document.getElementById(id); }
  function num(el) {
    if (!el) return NaN;
    var s = String(el.value).replace(/[,\s，]/g, "");
    if (s === "") return NaN;
    return Number(s);
  }
  function val(id) { var el = $(id); return el ? el.value : ""; }
  function setText(id, t) { var el = $(id); if (el) el.textContent = t; }
  function fmtUnit(n) { return "HK$" + n.toFixed(4); }
  function fmtHKD(n, dp) {
    return "HK$" + n.toLocaleString("en-HK", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  }
  function fmtTotal(n) { return fmtHKD(n, 2); }
  function fmtNum(n, dp) {
    return n.toLocaleString("en-HK", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  }
  function fmtPct(n, dp) { return n.toFixed(dp == null ? 2 : dp) + "%"; }
  function fmtX(n) { return n.toFixed(2) + "x"; }
  function ceilTo(n, dp) {
    if (n <= 0) return 0;
    var f = Math.pow(10, dp);
    return Math.ceil(n * f - 1e-7) / f;
  }
  function bind(ids, fn) {
    ["input", "change"].forEach(function (ev) {
      ids.forEach(function (id) {
        var el = $(id);
        if (el) el.addEventListener(ev, fn);
      });
    });
  }
  function presets(groupSelector, apply) {
    var buttons = Array.prototype.slice.call(document.querySelectorAll(groupSelector + " button[data-preset]"));
    function mark(id) {
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-preset") === id)); });
    }
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        apply(b.getAttribute("data-preset"));
        mark(b.getAttribute("data-preset"));
      });
    });
    return mark;
  }
  function setVal(id, v) { var el = $(id); if (el) el.value = String(v); }

  /* ---------------- 1. Residual value ---------------- */
  (function residualCalc() {
    if (!$("calc-type")) return;
    var PRESETS = {
      "bear-r": { type: "bear", strike: 110, call: 100, low: 90, high: 106, ratio: 100, units: 100 },
      "bull-r": { type: "bull", strike: 90, call: 95, low: 92, high: 110, ratio: 50, units: 100 },
      "bull-zero": { type: "bull", strike: 90, call: 95, low: 88, high: 110, ratio: 50, units: 100 },
      "bull-n": { type: "bull", strike: 90, call: 90, low: 88, high: 110, ratio: 50, units: 100 }
    };
    var ids = ["calc-type", "calc-strike", "calc-call", "calc-low", "calc-high", "calc-ratio", "calc-units", "calc-round"];
    var mark = presets('#cbbc-calc .preset-row', function (id) {
      var p = PRESETS[id];
      if (!p) return;
      setVal("calc-type", p.type);
      setVal("calc-strike", p.strike);
      setVal("calc-call", p.call);
      setVal("calc-low", p.low);
      setVal("calc-high", p.high);
      setVal("calc-ratio", p.ratio);
      setVal("calc-units", p.units);
      run();
    });

    function run() {
      var type = val("calc-type") || "bear";
      var strike = num($("calc-strike"));
      var call = num($("calc-call"));
      var low = num($("calc-low"));
      var high = num($("calc-high"));
      var ratio = num($("calc-ratio"));
      var units = num($("calc-units"));
      var round = val("calc-round") || "none";
      var outEl = $("calc-out");
      if (![strike, call, low, high, ratio, units].every(isFinite) || strike <= 0 || call <= 0 || low <= 0 || high <= 0 || ratio <= 0 || units <= 0) {
        setText("calc-cat", "—");
        setText("calc-unit", "—");
        setText("calc-total", "—");
        if (outEl) outEl.classList.remove("is-zero");
        setText("calc-hint", "請輸入有效的正數；換股比率與持有數量須大於零。");
        return;
      }

      var isN = Math.abs(call - strike) < 1e-12;
      var notes = [];
      if (type === "bull" && call < strike - EPS) notes.push("一般而言，牛證的收回價不應低於行使價，請再核對該系列條款。");
      if (type === "bear" && call > strike + EPS) notes.push("一般而言，熊證的收回價不應高於行使價，請再核對該系列條款。");
      if (low > high + EPS) notes.push("觀察期最低價高於最高價，數字可能前後矛盾。");
      if (type === "bull" && low > call + EPS) notes.push("牛證須在現貨等於或低於收回價時才打靶；若觀察期最低價仍高於收回價，強制收回可能尚未發生。");
      if (type === "bear" && high < call - EPS) notes.push("熊證須在現貨等於或高於收回價時才打靶；若觀察期最高價仍低於收回價，強制收回可能尚未發生。");

      var residual = 0;
      if (isN) residual = 0;
      else if (type === "bull") residual = Math.max(0, (low - strike) / ratio);
      else residual = Math.max(0, (strike - high) / ratio);

      var shown = residual;
      var roundNote = "";
      if (round !== "none" && residual > 0) {
        var dp = round === "3" ? 3 : 4;
        shown = ceilTo(residual, dp);
        roundNote = "未取整為 " + residual.toFixed(6) + "，按「向上取整至 " + dp + " 位小數」顯示 " + shown.toFixed(dp) + "（官方沒有訂明小數位，以該系列上市文件為準）。";
      }
      var total = shown * units;
      var isZero = residual <= 0;

      setText("calc-cat", isN ? "N 類" : "R 類");
      setText("calc-unit", round !== "none" && residual > 0 ? "HK$" + shown.toFixed(round === "3" ? 3 : 4) : (residual > 0 && residual < 0.0001 ? "HK$" + residual.toFixed(6) : fmtUnit(residual)));
      setText("calc-total", fmtTotal(total));
      if (outEl) outEl.classList.toggle("is-zero", isZero);

      var parts = [];
      if (isN) {
        parts.push("收回價等於行使價，屬 N 類：一旦發生強制收回事件，剩餘價值為零，不會獲派現金。");
      } else if (type === "bull") {
        parts.push("屬 R 類牛證。公式：max(0,（觀察期最低價 " + low + " − 行使價 " + strike + "）÷ 換股比率 " + ratio + "）= 每份 " + (residual > 0 && residual < 0.0001 ? residual.toFixed(6) : residual.toFixed(4)) + "。");
        if (isZero) parts.push("因為觀察期最低價等於或低於行使價，剩餘價值被「走光」，總派發為零。R 類並不保證打靶後仍可取回部分本金。");
        else parts.push("持有 " + units.toLocaleString("en-HK") + " 份，總派發 " + fmtTotal(total) + "。");
      } else {
        parts.push("屬 R 類熊證。公式：max(0,（行使價 " + strike + " − 觀察期最高價 " + high + "）÷ 換股比率 " + ratio + "）= 每份 " + (residual > 0 && residual < 0.0001 ? residual.toFixed(6) : residual.toFixed(4)) + "。");
        if (isZero) parts.push("因為觀察期最高價等於或高於行使價，剩餘價值被「走光」，總派發為零。R 類並不保證打靶後仍可取回部分本金。");
        else parts.push("持有 " + units.toLocaleString("en-HK") + " 份，總派發 " + fmtTotal(total) + "。");
      }
      if (roundNote) parts.push(roundNote);
      if (!isZero && !isN) parts.push("剩餘價值不包括剩餘財務費用。教育試算，實際派發與進位以該系列上市文件為準。");
      if (notes.length) parts = parts.concat(notes);
      setText("calc-hint", parts.join(" "));
    }

    bind(ids, function () { mark(""); run(); });
    run();
  })();

  /* ---------------- 2. Knock-out distance ---------------- */
  (function knockoutCalc() {
    if (!$("ko-type")) return;
    var PRESETS = {
      "idx-bull": { type: "bull", asset: "index", spot: 26000, call: 25500 },
      "idx-bear": { type: "bear", asset: "index", spot: 26000, call: 26500 },
      "stk-bull": { type: "bull", asset: "stock", spot: 400, call: 380 },
      "idx-near": { type: "bull", asset: "index", spot: 19100, call: 19000 }
    };
    var ids = ["ko-type", "ko-asset", "ko-spot", "ko-call"];
    var mark = presets('#calc-knockout .preset-row', function (id) {
      var p = PRESETS[id];
      if (!p) return;
      setVal("ko-type", p.type); setVal("ko-asset", p.asset); setVal("ko-spot", p.spot); setVal("ko-call", p.call);
      run();
    });

    function clear(msg) {
      ["ko-pts", "ko-pct", "ko-quote"].forEach(function (id) { setText(id, "—"); });
      var q = $("ko-quote"); if (q) q.className = "big ko-flag";
      setText("ko-hint", msg);
    }

    function run() {
      var type = val("ko-type") || "bull";
      var asset = val("ko-asset") || "index";
      var spot = num($("ko-spot"));
      var call = num($("ko-call"));
      var unitWord = asset === "index" ? "點" : "元";
      var dp = asset === "index" ? 0 : 2;
      if (![spot, call].every(isFinite) || spot <= 0 || call <= 0) {
        clear("請輸入大於零的現貨價／水平和收回價／水平。");
        return;
      }
      var dist = Math.abs(spot - call);
      var pct = dist / spot * 100;
      var threshold = asset === "index" ? 1 : 2;
      var knocked = type === "bull" ? spot <= call + EPS : spot >= call - EPS;
      var wrongSide = type === "bull" ? call > spot + EPS : call < spot - EPS;

      setText("ko-pts", fmtNum(dist, asset === "index" && Math.abs(dist - Math.round(dist)) < 1e-9 ? 0 : (asset === "index" ? 2 : 2)) + " " + unitWord);
      setText("ko-pct", fmtPct(pct));

      var q = $("ko-quote");
      var parts = [];
      var typeName = type === "bull" ? "牛證" : "熊證";
      var assetName = asset === "index" ? "指數" : "正股";
      parts.push(typeName + "：收回距離 =｜" + fmtNum(spot, dp) + " − " + fmtNum(call, dp) + "｜= " + fmtNum(dist, 2).replace(/\.00$/, "") + " " + unitWord + "；佔現貨 " + fmtNum(dist, 2).replace(/\.00$/, "") + " ÷ " + fmtNum(spot, dp) + " = " + fmtPct(pct) + "。");

      if (knocked) {
        setText("ko-quote", "已觸及收回價");
        if (q) q.className = "big ko-flag is-hit";
        parts.push(type === "bull" ? "現貨等於或低於收回價，牛證已符合強制收回條件。" : "現貨等於或高於收回價，熊證已符合強制收回條件。");
      } else {
        var outside = pct > threshold + 1e-9;
        if (outside) {
          setText("ko-quote", "在門檻以外");
          if (q) q.className = "big ko-flag is-ok";
          parts.push(assetName + "距離收回價超過 " + threshold + "%，就距離而言符合主動報價條件；仍須同時符合街貨比 50% 或以下等其他條件。");
        } else {
          setText("ko-quote", "已進入 " + threshold + "% 門檻");
          if (q) q.className = "big ko-flag is-warn";
          parts.push(assetName + "距離收回價只有 " + fmtPct(pct) + "，未超過 " + threshold + "%，可能不符合主動報價的距離條件，報價可以變疏或暫停。");
        }
      }
      parts.push("這只是距離計算，不預測會否打靶；打靶與否以相關資產現貨價／水平是否觸及收回價為準。");
      setText("ko-hint", parts.filter(Boolean).join(" "));
    }

    bind(ids, function () { mark(""); run(); });
    run();
  })();

  /* ---------------- 3. CBBC gearing, effective gearing, breakeven ---------------- */
  (function gearingCalc() {
    if (!$("cg-type")) return;
    var PRESETS = {
      "a": { type: "bull", spot: 26000, strike: 25300, call: 25500, ratio: 10000, price: 0.085, delta: "" },
      "b": { type: "bull", spot: 26000, strike: 25000, call: 25200, ratio: 10000, price: 0.130, delta: "" },
      "bear": { type: "bear", spot: 26000, strike: 26800, call: 26600, ratio: 10000, price: 0.095, delta: "" }
    };
    var ids = ["cg-type", "cg-spot", "cg-strike", "cg-call", "cg-ratio", "cg-price", "cg-delta"];
    var mark = presets('#calc-gearing .preset-row', function (id) {
      var p = PRESETS[id];
      if (!p) return;
      setVal("cg-type", p.type); setVal("cg-spot", p.spot); setVal("cg-strike", p.strike); setVal("cg-call", p.call);
      setVal("cg-ratio", p.ratio); setVal("cg-price", p.price); setVal("cg-delta", p.delta);
      run();
    });

    function run() {
      var type = val("cg-type") || "bull";
      var S = num($("cg-spot")), K = num($("cg-strike")), C = num($("cg-call"));
      var R = num($("cg-ratio")), P = num($("cg-price"));
      var dRaw = String(($("cg-delta") || {}).value || "").trim();
      var D = dRaw === "" ? NaN : Number(dRaw.replace(/[,\s]/g, ""));
      var outs = ["cg-gearing", "cg-eff", "cg-be", "cg-prem", "cg-dist"];
      if (![S, K, R, P].every(isFinite) || S <= 0 || K <= 0 || R <= 0 || P <= 0) {
        outs.forEach(function (id) { setText(id, "—"); });
        setText("cg-hint", "請輸入大於零的相關資產價、行使價、換股比率和牛熊證價。");
        return;
      }
      var gearing = S / (P * R);
      var be = type === "bull" ? K + P * R : K - P * R;
      var prem = type === "bull" ? (be - S) / S * 100 : (S - be) / S * 100;
      var intrinsic = type === "bull" ? (S - K) / R : (K - S) / R;
      var funding = P - intrinsic;

      setText("cg-gearing", fmtX(gearing));
      if (isFinite(D)) {
        setText("cg-eff", fmtX(gearing * Math.abs(D)));
      } else {
        setText("cg-eff", "≈ " + fmtX(gearing));
      }
      setText("cg-be", fmtNum(be, be >= 1000 ? 0 : 2));
      setText("cg-prem", fmtPct(prem));

      var notes = [];
      if (isFinite(C) && C > 0) {
        var dist = Math.abs(S - C);
        setText("cg-dist", fmtNum(dist, dist >= 100 ? 0 : 2) + "（" + fmtPct(dist / S * 100) + "）");
      } else {
        setText("cg-dist", "—");
      }

      var tn = type === "bull" ? "牛證" : "熊證";
      notes.push(tn + "槓桿比率 = " + fmtNum(S, 2).replace(/\.00$/, "") + " ÷（" + P + " × " + fmtNum(R, 0) + "）= " + fmtX(gearing) + "。");
      notes.push("到期打和點 = 行使價 " + (type === "bull" ? "＋" : "−") + " 產品價 × 換股比率 = " + fmtNum(be, 2).replace(/\.00$/, "") + "；溢價 " + fmtPct(prem) + "。");
      if (isFinite(D)) {
        if (Math.abs(D) > 1 + EPS) notes.push("Delta 的絕對值一般不應大於 1，請核對輸入。");
        notes.push("實際槓桿 = 槓桿比率 ×｜Delta｜= " + fmtX(gearing * Math.abs(D)) + "。");
      } else {
        notes.push("未輸入 Delta：牛證 Delta 接近 1、熊證接近 −1，港交所指出牛熊證的槓桿比率與實際槓桿在大多數情況下相同，所以實際槓桿約等於槓桿比率。");
      }
      if (funding < -EPS) notes.push("產品價低於內在值，可能受街貨或報價影響。");
      else notes.push("每份內在值約 " + intrinsic.toFixed(4) + "，價格內含財務費用約 " + funding.toFixed(4) + "（" + fmtPct(funding / P * 100, 1) + "）。");
      if (isFinite(C) && C > 0) {
        if (type === "bull" && C < K - EPS) notes.push("一般而言，牛證收回價不應低於行使價，請再核對條款。");
        if (type === "bear" && C > K + EPS) notes.push("一般而言，熊證收回價不應高於行使價，請再核對條款。");
        if ((type === "bull" && S <= C + EPS) || (type === "bear" && S >= C - EPS)) notes.push("現價已觸及收回價，這張牛熊證應已發生強制收回。");
      }
      notes.push("打和點以到期結算為準，未計買賣差價和交易成本；恒指牛熊證的溢價宜以期貨估計價計算。教育試算，實際條款以上市文件為準。");
      setText("cg-hint", notes.join(" "));
    }

    bind(ids, function () { mark(""); run(); });
    run();
  })();

  /* ---------------- 4. Warrant gearing, effective gearing, moneyness ---------------- */
  (function warrantCalc() {
    if (!$("wg-type")) return;
    var PRESETS = {
      "otm-call": { type: "call", spot: 400, strike: 420, price: 0.20, ratio: 100, delta: 0.45 },
      "itm-call": { type: "call", spot: 400, strike: 380, price: 0.32, ratio: 100, delta: 0.62 },
      "put": { type: "put", spot: 400, strike: 390, price: 0.18, ratio: 100, delta: -0.40 }
    };
    var ids = ["wg-type", "wg-spot", "wg-strike", "wg-price", "wg-ratio", "wg-delta"];
    var mark = presets('#calc-warrant .preset-row', function (id) {
      var p = PRESETS[id];
      if (!p) return;
      setVal("wg-type", p.type); setVal("wg-spot", p.spot); setVal("wg-strike", p.strike); setVal("wg-price", p.price);
      setVal("wg-ratio", p.ratio); setVal("wg-delta", p.delta);
      run();
    });

    function run() {
      var type = val("wg-type") || "call";
      var S = num($("wg-spot")), K = num($("wg-strike")), W = num($("wg-price")), R = num($("wg-ratio"));
      var dRaw = String(($("wg-delta") || {}).value || "").trim();
      var D = dRaw === "" ? NaN : Number(dRaw.replace(/[,\s]/g, ""));
      var outs = ["wg-money", "wg-gearing", "wg-eff", "wg-be", "wg-prem", "wg-tv"];
      if (![S, K, W, R].every(isFinite) || S <= 0 || K <= 0 || W <= 0 || R <= 0) {
        outs.forEach(function (id) { setText(id, "—"); });
        setText("wg-hint", "請輸入大於零的相關資產價、行使價、輪價和換股比率。");
        return;
      }
      var m = type === "call" ? (S - K) / S * 100 : (K - S) / S * 100;
      var label = Math.abs(m) < 1e-9 ? "平價" : (m > 0 ? "價內" : "價外");
      var gearing = S / (W * R);
      var be = type === "call" ? K + W * R : K - W * R;
      var prem = type === "call" ? (be - S) / S * 100 : (S - be) / S * 100;
      var intrinsic = type === "call" ? Math.max(0, S - K) / R : Math.max(0, K - S) / R;
      var tv = W - intrinsic;

      setText("wg-money", label + (label === "平價" ? "" : " " + fmtPct(Math.abs(m))));
      setText("wg-gearing", fmtX(gearing));
      setText("wg-eff", isFinite(D) ? fmtX(gearing * Math.abs(D)) : "需輸入 Delta");
      setText("wg-be", fmtNum(be, 2).replace(/\.00$/, ""));
      setText("wg-prem", fmtPct(prem));
      setText("wg-tv", tv.toFixed(4));

      var tn = type === "call" ? "認購證" : "認沽證";
      var notes = [];
      notes.push(tn + "價值狀況 =（" + (type === "call" ? "現貨 − 行使價" : "行使價 − 現貨") + "）÷ 現貨 = " + fmtPct(m) + "，屬" + label + "。（按港交所定義除以相關資產價，不是除以行使價。）");
      notes.push("槓桿比率 = " + S + " ÷（" + W + " × " + R + "）= " + fmtX(gearing) + "。");
      if (isFinite(D)) {
        if (Math.abs(D) > 1 + EPS) notes.push("Delta 的絕對值一般不應大於 1，請核對輸入。");
        if ((type === "call" && D < 0) || (type === "put" && D > 0)) notes.push("認購證 Delta 一般為正、認沽證一般為負；本計算器以絕對值計算實際槓桿。");
        notes.push("實際槓桿 = 槓桿比率 ×｜Delta｜= " + fmtX(gearing) + " × " + Math.abs(D) + " = " + fmtX(gearing * Math.abs(D)) + "。");
      } else {
        notes.push("輸入 Delta 後可計算實際槓桿。");
      }
      notes.push("到期打和點 = 行使價 " + (type === "call" ? "＋" : "−") + " 輪價 × 換股比率 = " + fmtNum(be, 2).replace(/\.00$/, "") + "；溢價 " + fmtPct(prem) + "。");
      if (tv < -EPS) notes.push("輪價低於內在值，請核對報價。");
      else notes.push("每份內在值 " + intrinsic.toFixed(4) + "，時間值 " + tv.toFixed(4) + "；時間值會隨到期日接近而減少，到期歸零。");
      if (Math.abs(m) > 20 + EPS) notes.push("價值狀況超出 20% 價內至 20% 價外的範圍，可能不符合窩輪主動報價條件。");
      notes.push("教育試算，實際條款以上市文件為準。");
      setText("wg-hint", notes.join(" "));
    }

    bind(ids, function () { mark(""); run(); });
    run();
  })();

  /* ---------------- 5. Street-ratio helper ---------------- */
  (function streetHelper() {
    if (!$("st-held")) return;
    function run() {
      var held = num($("st-held")), issued = num($("st-issued"));
      if (![held, issued].every(isFinite) || held < 0 || issued <= 0) {
        setText("st-ratio", "—");
        setText("st-hint", "請輸入市場持有數量（0 或以上）和大於零的已發行總量。");
        return;
      }
      if (held > issued + EPS) {
        setText("st-ratio", "—");
        setText("st-hint", "市場持有數量不應大於已發行總量，請核對數字。");
        return;
      }
      var r = held / issued * 100;
      setText("st-ratio", fmtPct(r));
      var parts = ["街貨比 = " + fmtNum(held, 0) + " ÷ " + fmtNum(issued, 0) + " = " + fmtPct(r) + "。"];
      if (r > 50 + 1e-9) parts.push("街貨比高於 50%，不符合主動報價的街貨條件，價格較易受供求影響。");
      else parts.push("街貨比在 50% 或以下，符合主動報價的街貨條件；牛熊證仍須符合距離收回價等其他條件。");
      if (r >= 50 - 1e-9) parts.push("發行人持有不多於 50%（即街貨比 50% 或以上），發行人可以申請增發，增發後街貨比會下降。");
      else parts.push("街貨比低於 50%，即發行人仍持有多於 50%，未符合可申請增發的條件。");
      setText("st-hint", parts.join(" "));
    }
    bind(["st-held", "st-issued"], run);
    run();
  })();
})();
