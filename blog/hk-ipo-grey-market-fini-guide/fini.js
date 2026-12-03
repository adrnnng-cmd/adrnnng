// Article-only widget for /blog/hk-ipo-grey-market-fini-guide/.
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
        document.querySelectorAll(".toc-card a, .secnav a, .rail-nav a").forEach(function (a) {
          a.classList.toggle("on", a.getAttribute("href") === "#" + id);
        });
      });
    }, { rootMargin: "-18% 0px -70% 0px", threshold: 0 });
    Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
  }
  bindToc(document.querySelector(".toc-card"));
  bindToc(document.querySelector(".secnav"));
  bindToc(document.querySelector(".rail-nav"));

  function roundCent(x) {
    return Math.floor(x * 100 + 0.5 + 1e-10) / 100;
  }
  function stampDuty(v) {
    var raw = v * 0.001;
    return Math.ceil(raw - 1e-12);
  }
  function tradingFee(v) { return roundCent(v * 0.0000565); }
  function sfcLevy(v) { return roundCent(v * 0.000027); }
  function afrcLevy(v) { return roundCent(v * 0.0000015); }
  function settleFee(v) { return roundCent(v * 0.000042); }
  function fmtHK(x) {
    var n = roundCent(x);
    var sign = n < 0 ? "-" : "";
    n = Math.abs(n);
    var parts = n.toFixed(2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return sign + "HK$" + parts[0] + "." + parts[1];
  }
  function fmtPx(x) {
    if (!isFinite(x)) return "—";
    var n = Math.round(x * 1e4 + 1e-8) / 1e4;
    return "HK$" + n.toFixed(4);
  }
  function fmtPct(x, d) {
    if (x == null || !isFinite(x)) return "—";
    d = d == null ? 4 : d;
    return x.toFixed(d) + "%";
  }
  function num(id) {
    var el = document.getElementById(id);
    var v = parseFloat(el && el.value);
    return isFinite(v) ? v : 0;
  }
  function sellFees(v) {
    var stamp = stampDuty(v);
    var trading = tradingFee(v);
    var sfc = sfcLevy(v);
    var afrc = afrcLevy(v);
    var settle = settleFee(v);
    return {
      stamp: stamp, trading: trading, sfc: sfc, afrc: afrc, settle: settle,
      total: roundCent(stamp + trading + sfc + afrc + settle)
    };
  }
  function subFees(v) {
    var brokerage = roundCent(v * 0.01);
    var sfc = sfcLevy(v);
    var afrc = afrcLevy(v);
    var trading = tradingFee(v);
    return {
      brokerage: brokerage, sfc: sfc, afrc: afrc, trading: trading,
      total: roundCent(brokerage + sfc + afrc + trading)
    };
  }
  function netFromSell(S) {
    return roundCent(S - sellFees(S).total);
  }
  function breakevenSellValue(targetNet) {
    if (targetNet <= 0) return 0;
    var lo = targetNet;
    var hi = targetNet * 1.05 + 80;
    var i, mid, net;
    for (i = 0; i < 24 && netFromSell(hi) < targetNet; i++) hi *= 1.15;
    for (i = 0; i < 40; i++) {
      mid = (lo + hi) / 2;
      net = netFromSell(mid);
      if (net >= targetNet) hi = mid;
      else lo = mid;
    }
    return roundCent(hi);
  }
  function setText(id, t) {
    var el = document.getElementById(id);
    if (el) el.textContent = t;
  }
  function setHtml(id, t) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = t;
  }

  var includeSell = true;
  var PRESETS = {
    margin1: { price: 10, lot: 1000, apply: 50, margin: 90, rate: 4.5, days: 4, fee: 0, allotted: 1 },
    cash1: { price: 10, lot: 1000, apply: 1, margin: 0, rate: 4.5, days: 4, fee: 0, allotted: 1 },
    poolA: { price: 10, lot: 1000, apply: 500, margin: 90, rate: 4.5, days: 4, fee: 0, allotted: 1 }
  };

  function applyPreset(name) {
    var p = PRESETS[name];
    if (!p) return;
    document.getElementById("calc-price").value = p.price;
    document.getElementById("calc-lot").value = p.lot;
    document.getElementById("calc-apply").value = p.apply;
    document.getElementById("calc-margin").value = p.margin;
    document.getElementById("calc-rate").value = p.rate;
    document.getElementById("calc-days").value = p.days;
    document.getElementById("calc-fee").value = p.fee;
    document.getElementById("calc-allotted").value = p.allotted;
    document.querySelectorAll("#ipo-presets button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-preset") === name));
    });
    compute();
  }

  function compute() {
    var price = num("calc-price");
    var lot = Math.max(0, Math.floor(num("calc-lot") + 1e-9));
    var apply = Math.max(0, Math.floor(num("calc-apply") + 1e-9));
    var margin = num("calc-margin");
    var rate = num("calc-rate");
    var days = num("calc-days");
    var fee = Math.max(0, num("calc-fee"));
    var allotted = Math.max(0, Math.floor(num("calc-allotted") + 1e-9));

    if (price < 0) price = 0;
    if (margin < 0) margin = 0;
    if (margin > 100) margin = 100;
    if (rate < 0) rate = 0;
    if (days < 0) days = 0;

    var applyNotional = roundCent(price * lot * apply);
    var allottedShares = lot * allotted;
    var allottedNotional = roundCent(price * allottedShares);
    var loan = roundCent(applyNotional * margin / 100);
    var interest = roundCent(loan * (rate / 100) * (days / 365));
    var statutory = allotted > 0 && allottedNotional > 0 ? subFees(allottedNotional) : { brokerage: 0, sfc: 0, afrc: 0, trading: 0, total: 0 };
    var costSub = roundCent(interest + fee + statutory.total);
    var pool = "—";
    if (applyNotional > 0) pool = applyNotional > 5000000 ? "乙組（Pool B）" : "甲組（Pool A）";

    var notes = [];
    if (allotted > apply) notes.push("中籤手數高過認購手數，請再核對輸入。");
    if (applyNotional > 0 && applyNotional <= 5000000) {
      notes.push("以申請股份價值 " + fmtHK(applyNotional) + " 計，屬甲組（500 萬港元或以下）。價值一般按招股價 × 股數，不含認購費；請以該招股書為準。");
    } else if (applyNotional > 5000000) {
      notes.push("申請股份價值 " + fmtHK(applyNotional) + "，超過 500 萬港元，會撥入乙組，與其他大額申請分配。");
    }
    if (allotted <= 0) {
      notes.push("未中籤時，孖展利息同認購手續費仍要付，屬於沉沒成本；法定認購費則只按中籤金額收取。");
    }

    var bePct = null, bePrice = null, costAll = costSub, sellVal = 0;
    var sell = { stamp: 0, trading: 0, sfc: 0, afrc: 0, settle: 0, total: 0 };
    if (allotted > 0 && allottedNotional > 0) {
      if (!includeSell) {
        bePct = costSub / allottedNotional * 100;
        bePrice = price * (1 + bePct / 100);
        costAll = costSub;
      } else {
        var targetNet = roundCent(allottedNotional + costSub);
        sellVal = breakevenSellValue(targetNet);
        sell = sellFees(sellVal);
        costAll = roundCent(costSub + sell.total);
        bePct = (sellVal / allottedNotional - 1) * 100;
        bePrice = allottedShares ? sellVal / allottedShares : 0;
      }
    }

    setText("out-notional", fmtHK(applyNotional));
    setText("out-loan", fmtHK(loan));
    setText("out-interest", fmtHK(interest));
    setText("out-statutory", fmtHK(statutory.total));
    setText("out-cost", fmtHK(costAll));
    setText("out-be", allotted > 0 ? fmtPct(bePct, 4) : "未中籤");
    setText("out-notional-sub", apply + " 手 × " + lot + " 股 × " + fmtPx(price).replace("HK$", "HK$"));
    setText("out-loan-sub", "孖展成數 " + margin.toFixed(2) + "%");
    setText("out-interest-sub", "年利率 " + rate.toFixed(2) + "% × " + days + " 日 ÷ 365");
    setText("out-statutory-sub", allotted > 0 ? ("只按中籤金額 " + fmtHK(allottedNotional) + " 計") : "未中籤則為 HK$0.00");
    setText("out-cost-sub", includeSell && allotted > 0 ? "含上市首日賣出法定成本，未計賣出佣金" : "利息 + 手續費 + 法定認購費");
    setText("out-be-sub", allotted > 0 ? ("打和價 " + fmtPx(bePrice) + "（相對招股價）") : "利息同手續費仍要付");

    var rows = [
      ["認購總額（未中籤亦鎖定）", fmtHK(applyNotional), ""],
      ["借貸金額", fmtHK(loan), ""],
      ["孖展利息（無論是否中籤）", fmtHK(interest), ""],
      ["認購手續費（無論是否中籤）", fmtHK(fee), ""],
      ["經紀佣金 1%", fmtHK(statutory.brokerage), ""],
      ["證監會交易徵費 0.0027%", fmtHK(statutory.sfc), ""],
      ["會財局交易徵費 0.00015%", fmtHK(statutory.afrc), ""],
      ["交易所交易費 0.00565%", fmtHK(statutory.trading), ""],
      ["法定認購費合計（名義 1.0085%）", fmtHK(statutory.total), "sub"],
      ["認購階段總成本", fmtHK(costSub), ""]
    ];
    if (includeSell && allotted > 0) {
      rows.push(["賣出印花稅 0.1%（不足 1 元作 1 元計）", fmtHK(sell.stamp), ""]);
      rows.push(["賣出交易費、徵費及交收費", fmtHK(roundCent(sell.trading + sell.sfc + sell.afrc + sell.settle)), ""]);
      rows.push(["賣出法定成本合計", fmtHK(sell.total), "sub"]);
      rows.push(["打和所需賣出總值", fmtHK(sellVal), ""]);
    }
    rows.push(["用以打和的總成本", fmtHK(costAll), "total"]);

    var body = document.getElementById("ipo-breakdown-body");
    if (body) {
      body.innerHTML = rows.map(function (r) {
        var cls = r[2] === "total" ? " class=\"total\"" : (r[2] === "sub" ? " class=\"sub\"" : "");
        return "<tr" + cls + "><th class=\"cell-wrap\" scope=\"row\">" + r[0] + "</th><td class=\"num\">" + r[1] + "</td></tr>";
      }).join("");
    }

    var hint = "甲乙組判斷：" + pool + "。" + notes.join(" ");
    hint += includeSell
      ? " 打和升幅已計入上市首日賣出嘅印花稅、交易費、證監會及會財局徵費，以及 0.0042% 股份交收費（假設全數轉嫁），但未計賣出佣金或平台費，亦未對齊最小價位。各項徵費按官方方法獨立四捨五入至 1 仙，合計或會與 1.0085% 相差 1 仙。利息按 365 日計。"
      : " 此模式只計認購階段成本（利息、手續費、1.0085% 法定認購費），尚未計上市後賣出費用。各項徵費按官方方法獨立四捨五入至 1 仙。利息按 365 日計。";
    setText("calc-notional", "認購總額 " + fmtHK(applyNotional) + "（" + fmtPx(price) + " × " + lot + " 股 × " + apply + " 手）· 中籤 " + allotted + " 手 · " + pool);
    setText("calc-hint", hint);

    var sellBtn = document.getElementById("toggle-sell");
    if (sellBtn) sellBtn.setAttribute("aria-pressed", String(includeSell));
  }

  ["calc-price","calc-lot","calc-apply","calc-margin","calc-rate","calc-days","calc-fee","calc-allotted"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", function () {
      document.querySelectorAll("#ipo-presets button").forEach(function (b) {
        b.setAttribute("aria-pressed", "false");
      });
      compute();
    });
    el.addEventListener("change", compute);
  });
  document.querySelectorAll("#ipo-presets button[data-preset]").forEach(function (b) {
    b.addEventListener("click", function () { applyPreset(b.getAttribute("data-preset")); });
  });
  var sellBtn = document.getElementById("toggle-sell");
  if (sellBtn) {
    sellBtn.addEventListener("click", function () {
      includeSell = !includeSell;
      compute();
    });
  }
  compute();

})();
