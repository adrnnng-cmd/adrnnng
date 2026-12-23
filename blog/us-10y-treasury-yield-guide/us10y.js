// Article-only calculator for /blog/us-10y-treasury-yield-guide/.
// Lightweight bond price & duration calculator (#calc-bond), semi-annual coupons, face value 100:
// P = sum_{k=1..N} C/(1+y/2)^k + 100/(1+y/2)^N ; Macaulay = sum((k/2)*PV_k)/P ; Modified = Macaulay/(1+y/2)
// Loaded as a module by the blog template. Shared TOC highlighting lives in /assets/js/blog.js.

(function () {
  "use strict";

  var FACE = 100;
  var FREQ = 2;
  var PRESETS = {
    base: { coupon: "5", yield: "5.02", years: "10", shift: "100" },
    par: { coupon: "5.02", yield: "5.02", years: "10", shift: "100" },
    down: { coupon: "5", yield: "5.02", years: "10", shift: "-100" },
    short: { coupon: "4.85", yield: "4.85", years: "2", shift: "100" },
    zero: { coupon: "0", yield: "5.02", years: "10", shift: "100" }
  };

  var el = {
    coupon: document.getElementById("bd-coupon"),
    yield: document.getElementById("bd-yield"),
    years: document.getElementById("bd-years"),
    shift: document.getElementById("bd-shift")
  };
  if (!el.coupon) return;
  var out = {
    price: document.getElementById("bd-price"),
    mac: document.getElementById("bd-mac"),
    mod: document.getElementById("bd-mod"),
    est: document.getElementById("bd-est"),
    nw: document.getElementById("bd-new"),
    act: document.getElementById("bd-act")
  };
  var hintEl = document.getElementById("bd-hint");
  var buttons = Array.prototype.slice.call(document.querySelectorAll("#calc-bond .preset-row button[data-preset]"));

  function parse(input, allowNegative) {
    var raw = String(input.value).replace(/[,\s%]/g, "").replace(/\u2212/g, "-");
    if (raw === "" || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(raw)) return null;
    var v = parseFloat(raw);
    if (!isFinite(v)) return null;
    if (!allowNegative && v < 0) return null;
    return v;
  }

  function bond(couponPct, yieldPct, years) {
    var n = Math.round(years * FREQ);
    var c = FACE * couponPct / 100 / FREQ;
    var y = yieldPct / 100 / FREQ;
    var price = 0, weighted = 0;
    for (var k = 1; k <= n; k++) {
      var cf = c + (k === n ? FACE : 0);
      var pv = cf / Math.pow(1 + y, k);
      price += pv;
      weighted += (k / FREQ) * pv;
    }
    var mac = weighted / price;
    return { price: price, mac: mac, mod: mac / (1 + y), n: n };
  }

  function fmt(v, d) { return v.toFixed(d); }
  function signed(v, d) {
    var r = Math.abs(v).toFixed(d);
    if (parseFloat(r) === 0) return (0).toFixed(d) + "%";
    return (v < 0 ? "\u2212" : "+") + r + "%";
  }
  function pct(v) { return fmt(v, 2).replace(/\.?0+$/, "") + "%"; }
  function bp(v) { return (v < 0 ? "\u2212" : v > 0 ? "+" : "") + fmt(Math.abs(v), 0) + " 基點"; }

  function clear(msg) {
    Object.keys(out).forEach(function (k) { out[k].textContent = "\u2014"; });
    if (hintEl) hintEl.textContent = msg;
  }

  function update() {
    var coupon = parse(el.coupon, false);
    var yld = parse(el.yield, true);
    var years = parse(el.years, false);
    var shift = parse(el.shift, true);
    if (coupon === null || yld === null || years === null || shift === null) {
      clear("請輸入有效數字；票息率不可為負數。");
      return;
    }
    if (coupon > 30) { clear("票息率請輸入 0 至 30% 之間。"); return; }
    if (years < 0.5 || years > 30 || Math.abs(years * 2 - Math.round(years * 2)) > 1e-9) {
      clear("剩餘年期請輸入 0.5 至 30 之間、0.5 的倍數。");
      return;
    }
    if (1 + yld / 100 / FREQ <= 0 || 1 + (yld + shift / 100) / 100 / FREQ <= 0) {
      clear("孳息率或變動後孳息率過低，請重新輸入。");
      return;
    }
    var b = bond(coupon, yld, years);
    var newYield = yld + shift / 100;
    var b2 = bond(coupon, newYield, years);
    var estPct = -b.mod * (shift / 100);
    var actPct = (b2.price / b.price - 1) * 100;
    out.price.textContent = fmt(b.price, 2);
    out.mac.textContent = fmt(b.mac, 2) + " 年";
    out.mod.textContent = fmt(b.mod, 2);
    out.est.textContent = signed(estPct, 2);
    out.nw.textContent = fmt(b2.price, 2);
    out.act.textContent = signed(actPct, 2);

    if (hintEl) {
      var rel = Math.abs(b.price - FACE) < 0.005 ? "等於" : b.price < FACE ? "低於" : "高於";
      var s = "票息率 " + pct(coupon) + (Math.abs(coupon - yld) < 1e-9 ? " 等於" : coupon < yld ? " 低於" : " 高於") + "孳息率 " + pct(yld) + "，所以價格 " + fmt(b.price, 2) + " " + rel + "面值。";
      if (shift === 0) {
        s += " 孳息率變動為 0，價格不變。";
      } else {
        s += " 孳息率" + (shift > 0 ? "升 " : "跌 ") + fmt(Math.abs(shift), 0) + " 基點至 " + pct(newYield) + "，重新計價價格 " + fmt(b2.price, 2) + "，" + (actPct < 0 ? "跌 " : "升 ") + fmt(Math.abs(actPct), 2) + "%；久期直線估算為 " + signed(estPct, 2) + "，差距來自凸性。";
      }
      hintEl.textContent = s;
    }
  }

  function syncPresets() {
    buttons.forEach(function (btn) {
      var p = PRESETS[btn.getAttribute("data-preset")];
      var same = p && ["coupon", "yield", "years", "shift"].every(function (k) {
        var a = parse(el[k], true), b = parseFloat(p[k]);
        return a !== null && Math.abs(a - b) < 1e-9;
      });
      btn.setAttribute("aria-pressed", same ? "true" : "false");
    });
  }

  ["coupon", "yield", "years", "shift"].forEach(function (k) {
    el[k].addEventListener("input", function () { update(); syncPresets(); });
    el[k].addEventListener("change", function () { update(); syncPresets(); });
  });
  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var p = PRESETS[btn.getAttribute("data-preset")];
      if (!p) return;
      el.coupon.value = p.coupon; el.yield.value = p.yield; el.years.value = p.years; el.shift.value = p.shift;
      update(); syncPresets();
    });
  });

  update();
  syncPresets();
})();
