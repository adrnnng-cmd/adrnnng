// Article-only calculator for /blog/hk-stock-trading-fees-guide/.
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
  function stampDuty(v, exempt) {
    if (exempt) return 0;
    var raw = v * 0.001;
    return Math.ceil(raw - 1e-12);
  }
  function tradingFee(v) { return roundCent(v * 0.0000565); }
  function sfcLevy(v) { return roundCent(v * 0.000027); }
  function afrcLevy(v) { return roundCent(v * 0.0000015); }
  function settleFee(v) { return roundCent(v * 0.000042); }
  function commissionOf(v, ratePct, minHk) {
    return Math.max(roundCent(v * ratePct / 100), minHk);
  }
  function sideFees(v, exempt, ratePct, minHk, platform) {
    var stamp = stampDuty(v, exempt);
    var trading = tradingFee(v);
    var sfc = sfcLevy(v);
    var afrc = afrcLevy(v);
    var settle = settleFee(v);
    var comm = commissionOf(v, ratePct, minHk);
    var plat = platform;
    var statutory = roundCent(stamp + trading + sfc + afrc + settle);
    var total = roundCent(statutory + comm + plat);
    return { stamp: stamp, trading: trading, sfc: sfc, afrc: afrc, settle: settle, comm: comm, plat: plat, statutory: statutory, total: total };
  }
  function breakevenValue(buyValue, exempt, ratePct, minHk, platform) {
    var buy = sideFees(buyValue, exempt, ratePct, minHk, platform);
    var target = buyValue + buy.total;
    var lo = buyValue;
    var hi = buyValue * 1.05 + 80;
    var i, sell, net, mid;
    for (i = 0; i < 24; i++) {
      sell = sideFees(hi, exempt, ratePct, minHk, platform);
      if (hi - sell.total >= target) break;
      hi *= 2;
    }
    for (i = 0; i < 80; i++) {
      mid = (lo + hi) / 2;
      sell = sideFees(mid, exempt, ratePct, minHk, platform);
      net = mid - sell.total;
      if (net >= target) hi = mid;
      else lo = mid;
    }
    var cand = Math.ceil(hi * 100 - 1e-9) / 100;
    while (cand > 0) {
      sell = sideFees(cand, exempt, ratePct, minHk, platform);
      if (cand - sell.total >= target - 1e-9) cand = roundCent(cand - 0.01);
      else {
        cand = roundCent(cand + 0.01);
        break;
      }
    }
    sell = sideFees(cand, exempt, ratePct, minHk, platform);
    return { value: cand, buy: buy, sell: sell };
  }
  function fmtMoney(x) {
    var n = Number(x);
    var sign = n < 0 ? "−" : "";
    return sign + "HK$" + Math.abs(n).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtPct(x, digits) {
    var d = digits == null ? 4 : digits;
    return x.toFixed(d) + "%";
  }
  function fmtPrice(x) {
    var wholeCent = Math.abs(x * 100 - Math.round(x * 100)) < 1e-8;
    var d = wholeCent || x >= 100 ? 2 : 4;
    return "HK$" + x.toLocaleString("en-HK", { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function num(id, fallback) {
    var el = document.getElementById(id);
    if (!el) return fallback;
    var v = parseFloat(el.value);
    return isFinite(v) ? v : fallback;
  }

  var priceEl = document.getElementById("calc-price");
  var sharesEl = document.getElementById("calc-shares");
  var productEl = document.getElementById("calc-product");
  var commEl = document.getElementById("calc-comm");
  var minEl = document.getElementById("calc-min");
  var platEl = document.getElementById("calc-platform");
  var bodyEl = document.getElementById("fee-breakdown-body");
  var notionEl = document.getElementById("calc-notional");
  var sizeBtns = Array.prototype.slice.call(document.querySelectorAll("#size-presets button[data-size]"));
  var brokerBtns = Array.prototype.slice.call(document.querySelectorAll("#broker-presets button[data-broker]"));

  function setPressed(btns, attr, value) {
    btns.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute(attr) === value));
    });
  }

  function currentSizeKey(value) {
    var keys = ["10000", "100000", "3000000"];
    for (var i = 0; i < keys.length; i++) {
      if (Math.abs(value - Number(keys[i])) < 0.005) return keys[i];
    }
    return "";
  }
  function currentBrokerKey(rate, minHk, plat) {
    if (Math.abs(rate - 0.03) < 1e-9 && Math.abs(minHk) < 1e-9 && Math.abs(plat) < 1e-9) return "pct";
    if (Math.abs(rate) < 1e-9 && Math.abs(minHk) < 1e-9 && Math.abs(plat - 18) < 1e-9) return "plat";
    if (Math.abs(rate - 0.25) < 1e-9 && Math.abs(minHk - 100) < 1e-9 && Math.abs(plat) < 1e-9) return "trad";
    return "";
  }

  var ROWS = [
    { key: "stamp", label: "印花稅（0.1%，不足 1 元作 1 元）" },
    { key: "trading", label: "港交所交易費（0.00565%）" },
    { key: "sfc", label: "證監會交易徵費（0.0027%）" },
    { key: "afrc", label: "會財局交易徵費（0.00015%）" },
    { key: "settle", label: "股份交收費（0.0042%）" },
    { key: "comm", label: "券商佣金" },
    { key: "plat", label: "平台費" }
  ];

  function render() {
    if (!priceEl || !sharesEl || !productEl || !bodyEl) return;
    var price = num("calc-price", NaN);
    var shares = num("calc-shares", NaN);
    var rate = num("calc-comm", 0);
    var minHk = num("calc-min", 0);
    var plat = num("calc-platform", 0);
    var exempt = productEl.value === "exempt";
    if (!(price > 0) || !(shares > 0) || rate < 0 || minHk < 0 || plat < 0) {
      bodyEl.innerHTML = "<tr><td colspan=\"3\">請輸入有效的正數股價與股數，以及不小於 0 的佣金和平台費。</td></tr>";
      document.getElementById("out-rt").textContent = "—";
      document.getElementById("out-rt-pct").textContent = "";
      document.getElementById("out-px").textContent = "—";
      document.getElementById("out-px-sub").textContent = "";
      document.getElementById("out-stat").textContent = "—";
      document.getElementById("out-stat-sub").textContent = "";
      if (notionEl) notionEl.textContent = "請輸入有效數字。";
      return;
    }
    var value = roundCent(price * shares);
    var be = breakevenValue(value, exempt, rate, minHk, plat);
    var buy = be.buy;
    var sell = be.sell;
    var rt = roundCent(buy.total + sell.total);
    var rtPct = rt / value * 100;
    var bePx = be.value / shares;
    var bePct = (be.value / value - 1) * 100;
    var productLabel = exempt ? "免印花稅產品" : "一般港股";
    if (notionEl) {
      notionEl.textContent = "成交額 " + fmtMoney(value) + "（" + fmtPrice(price) + " × " + shares.toLocaleString("en-HK") + " 股）· " + productLabel;
    }
    var html = "";
    ROWS.forEach(function (row) {
      html += "<tr><th class=\"cell-wrap\" scope=\"row\">" + esc(row.label) + "</th>" +
        "<td class=\"num\">" + fmtMoney(buy[row.key]) + "</td>" +
        "<td class=\"num\">" + fmtMoney(sell[row.key]) + "</td></tr>";
    });
    html += "<tr class=\"sub\"><th class=\"cell-wrap\" scope=\"row\">法定及交易所小計（含交收費）</th>" +
      "<td class=\"num\">" + fmtMoney(buy.statutory) + "</td>" +
      "<td class=\"num\">" + fmtMoney(sell.statutory) + "</td></tr>";
    html += "<tr class=\"total\"><th class=\"cell-wrap\" scope=\"row\">單邊合計</th>" +
      "<td class=\"num\">" + fmtMoney(buy.total) + "</td>" +
      "<td class=\"num\">" + fmtMoney(sell.total) + "</td></tr>";
    bodyEl.innerHTML = html;
    document.getElementById("out-rt").textContent = fmtMoney(rt);
    document.getElementById("out-rt-pct").textContent = "佔買入成交額 " + fmtPct(rtPct);
    document.getElementById("out-px").textContent = fmtPrice(bePx);
    document.getElementById("out-px-sub").textContent = "相對買入價須上升 " + fmtPct(bePct);
    document.getElementById("out-stat").textContent = fmtMoney(buy.statutory);
    document.getElementById("out-stat-sub").textContent = "未計佣金及平台費，佔 " + fmtPct(buy.statutory / value * 100);
    setPressed(sizeBtns, "data-size", currentSizeKey(value));
    setPressed(brokerBtns, "data-broker", currentBrokerKey(rate, minHk, plat));
  }

  function onInput() { render(); }
  [priceEl, sharesEl, productEl, commEl, minEl, platEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener("input", onInput);
    el.addEventListener("change", onInput);
  });

  sizeBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      var size = Number(b.getAttribute("data-size"));
      var price = num("calc-price", 50);
      if (!(price > 0)) price = 50;
      var shares = Math.round(size / price);
      if (shares < 1) shares = 1;
      priceEl.value = String(price);
      sharesEl.value = String(shares);
      render();
    });
  });
  brokerBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      var kind = b.getAttribute("data-broker");
      if (kind === "pct") {
        commEl.value = "0.03"; minEl.value = "0"; platEl.value = "0";
      } else if (kind === "plat") {
        commEl.value = "0"; minEl.value = "0"; platEl.value = "18";
      } else if (kind === "trad") {
        commEl.value = "0.25"; minEl.value = "100"; platEl.value = "0";
      }
      render();
    });
  });

  render();
})();
