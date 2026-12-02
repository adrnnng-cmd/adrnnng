// Article-only dataset, calculator, and holdings table.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  var moveEl = document.getElementById("shock-move");
  var usEl = document.getElementById("shock-us");
  var outEl = document.getElementById("shock-out");
  var hintEl = document.getElementById("shock-hint");
  function fmtPct(n) {
    var sign = n < 0 ? "−" : n > 0 ? "+" : "";
    return sign + Math.abs(n).toFixed(2) + "%";
  }
  function runShock() {
    if (!moveEl || !usEl || !outEl) return;
    var m = parseFloat(moveEl.value);
    var u = parseFloat(usEl.value);
    if (!isFinite(m) || !isFinite(u)) return;
    var imp = m * (u / 100);
    outEl.textContent = fmtPct(imp);
    if (hintEl) {
      hintEl.textContent = "以美國權重 " + u.toFixed(2) + "% 估算：若美股變動 " + m + "%，在其他市場不動的簡化假設下，MSCI World 約變動 " + fmtPct(imp) + "。這只說明權重集中，不是預測，亦不是投資建議。";
    }
  }
  if (moveEl) moveEl.addEventListener("input", runShock);
  if (usEl) usEl.addEventListener("input", runShock);
  runShock();
})();

(function () {
  function money(n) {
    return "US$" + Math.round(n).toLocaleString("en-US");
  }
  var FUNDS = [
    { id: "URTH", ter: 0.0024, us: 0.7277, wht: 0.30, tax: true },
    { id: "IWDA／SWDA", ter: 0.0020, us: 0.7277, wht: 0.15, tax: true },
    { id: "SWRD／SPPW", ter: 0.0012, us: 0.7277, wht: 0.15, tax: true },
    { id: "VT", ter: 0.0006, us: null, wht: 0.30, tax: false },
    { id: "VWRA／VWCE", ter: 0.0014, us: 0.6283, wht: 0.15, tax: true }
  ];
  var amtEl = document.getElementById("calc-amt");
  var yldEl = document.getElementById("calc-yld");
  var body = document.getElementById("calc-body");
  function run() {
    if (!amtEl || !yldEl || !body) return;
    var amt = parseFloat(amtEl.value);
    var yld = parseFloat(yldEl.value);
    if (!isFinite(amt) || !isFinite(yld) || amt < 0 || yld < 0) return;
    var y = yld / 100;
    var html = "";
    for (var i = 0; i < FUNDS.length; i++) {
      var f = FUNDS[i];
      var ter = amt * f.ter;
      var tax = (f.tax && f.us != null) ? amt * y * f.us * f.wht : null;
      var tot = tax == null ? ter : ter + tax;
      html += "<tr><td class=\"cell-wrap\">" + f.id + "</td>";
      html += "<td class=\"num cell-wrap\">" + money(ter) + "</td>";
      html += "<td class=\"num cell-wrap\">" + (tax == null ? "未代入官方美國比重" : money(tax)) + "</td>";
      html += "<td class=\"num cell-wrap\">" + (tax == null ? money(ter) + "（僅 TER）" : money(tot)) + "</td></tr>";
    }
    body.innerHTML = html;
  }
  if (amtEl) amtEl.addEventListener("input", run);
  if (yldEl) yldEl.addEventListener("input", run);
  run();
})();

(function () {
  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  var DATA = [{"rank":1,"ticker":"AAPL","name":"蘋果","nameEn":"APPLE","country":"美國","countryEn":"United States","sector":"資訊科技","weight":5.96},{"rank":2,"ticker":"NVDA","name":"英偉達","nameEn":"NVIDIA","country":"美國","countryEn":"United States","sector":"資訊科技","weight":4.03},{"rank":3,"ticker":"MSFT","name":"微軟","nameEn":"MICROSOFT","country":"美國","countryEn":"United States","sector":"資訊科技","weight":3.97},{"rank":4,"ticker":"AMZN","name":"亞馬遜","nameEn":"AMAZON.COM INC","country":"美國","countryEn":"United States","sector":"非必需消費","weight":2.9},{"rank":5,"ticker":"GOOGL","name":"Alphabet A","nameEn":"ALPHABET CLASS A","country":"美國","countryEn":"United States","sector":"通訊服務","weight":2.0},{"rank":6,"ticker":"AVGO","name":"博通","nameEn":"BROADCOM INC","country":"美國","countryEn":"United States","sector":"資訊科技","weight":1.7},{"rank":7,"ticker":"META","name":"Meta","nameEn":"META PLATFORMS CLASS A","country":"美國","countryEn":"United States","sector":"通訊服務","weight":1.61},{"rank":8,"ticker":"GOOG","name":"Alphabet C","nameEn":"ALPHABET CLASS C","country":"美國","countryEn":"United States","sector":"通訊服務","weight":1.58},{"rank":9,"ticker":"TSLA","name":"特斯拉","nameEn":"TESLA INC","country":"美國","countryEn":"United States","sector":"非必需消費","weight":1.37},{"rank":10,"ticker":"LLY","name":"禮來","nameEn":"ELI LILLY","country":"美國","countryEn":"United States","sector":"醫療保健","weight":1.29},{"rank":11,"ticker":"JPM","name":"摩根大通","nameEn":"JPMORGAN CHASE & CO","country":"美國","countryEn":"United States","sector":"金融","weight":0.99},{"rank":12,"ticker":"BRK B","name":"伯克希爾 B","nameEn":"BERKSHIRE HATHAWAY INC CLASS B","country":"美國","countryEn":"United States","sector":"金融","weight":0.93},{"rank":13,"ticker":"MU","name":"美光","nameEn":"MICRON TECHNOLOGY","country":"美國","countryEn":"United States","sector":"資訊科技","weight":0.9},{"rank":14,"ticker":"V","name":"Visa","nameEn":"VISA CLASS A","country":"美國","countryEn":"United States","sector":"金融","weight":0.84},{"rank":15,"ticker":"AMD","name":"超微半導體","nameEn":"ADVANCED MICRO DEVICES","country":"美國","countryEn":"United States","sector":"資訊科技","weight":0.8},{"rank":16,"ticker":"XOM","name":"埃克森美孚","nameEn":"EXXONMOBIL HOLDINGS CORP","country":"美國","countryEn":"United States","sector":"能源","weight":0.77},{"rank":17,"ticker":"JNJ","name":"強生","nameEn":"JOHNSON & JOHNSON","country":"美國","countryEn":"United States","sector":"醫療保健","weight":0.75},{"rank":18,"ticker":"WMT","name":"沃爾瑪","nameEn":"WALMART","country":"美國","countryEn":"United States","sector":"必需消費","weight":0.65},{"rank":19,"ticker":"MA","name":"萬事達","nameEn":"MASTERCARD CLASS A","country":"美國","countryEn":"United States","sector":"金融","weight":0.62},{"rank":20,"ticker":"ABBV","name":"艾伯維","nameEn":"ABBVIE","country":"美國","countryEn":"United States","sector":"醫療保健","weight":0.59},{"rank":21,"ticker":"ASML","name":"ASML 控股","nameEn":"ASML HOLDING","country":"荷蘭","countryEn":"Netherlands","sector":"資訊科技","weight":0.59},{"rank":22,"ticker":"COST","name":"好市多","nameEn":"COSTCO WHOLESALE CORP","country":"美國","countryEn":"United States","sector":"必需消費","weight":0.55},{"rank":23,"ticker":"PG","name":"寶潔","nameEn":"PROCTER & GAMBLE","country":"美國","countryEn":"United States","sector":"必需消費","weight":0.46},{"rank":24,"ticker":"CVX","name":"雪佛龍","nameEn":"CHEVRON","country":"美國","countryEn":"United States","sector":"能源","weight":0.45},{"rank":25,"ticker":"CSCO","name":"思科","nameEn":"CISCO SYSTEMS INC","country":"美國","countryEn":"United States","sector":"資訊科技","weight":0.44},{"rank":26,"ticker":"KO","name":"可口可樂","nameEn":"COCA-COLA","country":"美國","countryEn":"United States","sector":"必需消費","weight":0.43},{"rank":27,"ticker":"PLTR","name":"Palantir","nameEn":"PALANTIR TECHNOLOGIES CLASS A","country":"美國","countryEn":"United States","sector":"資訊科技","weight":0.42},{"rank":28,"ticker":"HD","name":"家得寶","nameEn":"HOME DEPOT","country":"美國","countryEn":"United States","sector":"非必需消費","weight":0.41},{"rank":29,"ticker":"GE","name":"GE 航天","nameEn":"GE AEROSPACE","country":"美國","countryEn":"United States","sector":"工業","weight":0.4},{"rank":30,"ticker":"MRK","name":"默沙東","nameEn":"MERCK & CO","country":"美國","countryEn":"United States","sector":"醫療保健","weight":0.4},{"rank":31,"ticker":"ROP","name":"羅氏分紅股","nameEn":"ROCHE PS PAR AG","country":"瑞士","countryEn":"Switzerland","sector":"醫療保健","weight":0.39},{"rank":32,"ticker":"PANW","name":"Palo Alto","nameEn":"PALO ALTO NETWORKS","country":"美國","countryEn":"United States","sector":"資訊科技","weight":0.38},{"rank":33,"ticker":"UNH","name":"聯合健康","nameEn":"UNITEDHEALTH GROUP","country":"美國","countryEn":"United States","sector":"醫療保健","weight":0.37},{"rank":34,"ticker":"BAC","name":"美國銀行","nameEn":"BANK OF AMERICA","country":"美國","countryEn":"United States","sector":"金融","weight":0.36},{"rank":35,"ticker":"HSBA","name":"匯豐控股","nameEn":"HSBC HOLDINGS PLC","country":"英國","countryEn":"United Kingdom","sector":"金融","weight":0.33},{"rank":36,"ticker":"PM","name":"菲利普莫里斯","nameEn":"PHILIP MORRIS INTERNATIONAL","country":"美國","countryEn":"United States","sector":"必需消費","weight":0.33},{"rank":37,"ticker":"INTC","name":"英特爾","nameEn":"INTEL CORPORATION","country":"美國","countryEn":"United States","sector":"資訊科技","weight":0.32},{"rank":38,"ticker":"SHEL","name":"殼牌","nameEn":"SHELL","country":"英國","countryEn":"United Kingdom","sector":"能源","weight":0.32},{"rank":39,"ticker":"AZN","name":"阿斯利康","nameEn":"ASTRAZENECA PLC","country":"英國","countryEn":"United Kingdom","sector":"醫療保健","weight":0.31},{"rank":40,"ticker":"NOVN","name":"諾華","nameEn":"NOVARTIS AG","country":"瑞士","countryEn":"Switzerland","sector":"醫療保健","weight":0.31},{"rank":41,"ticker":"RTX","name":"RTX","nameEn":"RTX","country":"美國","countryEn":"United States","sector":"工業","weight":0.31},{"rank":42,"ticker":"AMAT","name":"應用材料","nameEn":"APPLIED MATERIAL","country":"美國","countryEn":"United States","sector":"資訊科技","weight":0.3},{"rank":43,"ticker":"CAT","name":"卡特彼勒","nameEn":"CATERPILLAR INC","country":"美國","countryEn":"United States","sector":"工業","weight":0.3},{"rank":44,"ticker":"NESN","name":"雀巢","nameEn":"NESTLE SA","country":"瑞士","countryEn":"Switzerland","sector":"必需消費","weight":0.3},{"rank":45,"ticker":"NFLX","name":"Netflix","nameEn":"NETFLIX","country":"美國","countryEn":"United States","sector":"通訊服務","weight":0.3},{"rank":46,"ticker":"RY","name":"加拿大皇家銀行","nameEn":"ROYAL BANK OF CANADA","country":"加拿大","countryEn":"Canada","sector":"金融","weight":0.3},{"rank":47,"ticker":"TXN","name":"德州儀器","nameEn":"TEXAS INSTRUMENT","country":"美國","countryEn":"United States","sector":"資訊科技","weight":0.3},{"rank":48,"ticker":"AMGN","name":"安進","nameEn":"AMGEN INC","country":"美國","countryEn":"United States","sector":"醫療保健","weight":0.29},{"rank":49,"ticker":"TMO","name":"賽默飛世爾","nameEn":"THERMO FISHER SCIENTIFIC","country":"美國","countryEn":"United States","sector":"醫療保健","weight":0.29},{"rank":50,"ticker":"WFC","name":"富國銀行","nameEn":"WELLS FARGO","country":"美國","countryEn":"United States","sector":"金融","weight":0.29}];
  var MAXW = 5.96;
  var qEl = document.getElementById("q");
  var ctyEl = document.getElementById("flt-cty");
  var secEl = document.getElementById("flt-sec");
  var resetBtn = document.getElementById("flt-reset");
  var body = document.getElementById("hold-body");
  var countEl = document.getElementById("tbl-count");
  function render() {
    if (!body) return;
    var q = (qEl && qEl.value ? qEl.value : "").trim().toLowerCase();
    var cty = ctyEl ? ctyEl.value : "";
    var sec = secEl ? secEl.value : "";
    var list = DATA.filter(function (r) {
      if (cty && r.country !== cty) return false;
      if (sec && r.sector !== sec) return false;
      if (!q) return true;
      return (
        r.ticker.toLowerCase().indexOf(q) !== -1 ||
        r.name.toLowerCase().indexOf(q) !== -1 ||
        r.nameEn.toLowerCase().indexOf(q) !== -1 ||
        r.country.toLowerCase().indexOf(q) !== -1 ||
        r.countryEn.toLowerCase().indexOf(q) !== -1
      );
    });
    body.innerHTML = list.map(function (r) {
      var bar = Math.max(0, Math.min(100, (r.weight / MAXW) * 100));
      return (
        "<tr>" +
        '<td class="num">' + r.rank + "</td>" +
        '<td class="mono">' + esc(r.ticker) + "</td>" +
        '<td class="cell-wrap">' + esc(r.name) + '<br><span style="color:var(--muted);font-size:11.5px">' + esc(r.nameEn) + "</span></td>" +
        '<td class="cell-wrap"><span class="tag">' + esc(r.country) + "</span></td>" +
        '<td class="cell-wrap"><span class="tag">' + esc(r.sector) + "</span></td>" +
        '<td class="num"><span class="wcell"><span class="num">' + r.weight.toFixed(2) +
        '%</span><span class="wmini" aria-hidden="true"><i style="width:' + bar.toFixed(2) + '%"></i></span></span></td>' +
        "</tr>"
      );
    }).join("");
    var wsum = list.reduce(function (s, r) { return s + r.weight; }, 0);
    if (countEl) {
      countEl.textContent = "顯示 " + list.length + "／50 隻 · 權重合計 " + wsum.toFixed(2) + "%";
    }
  }
  if (qEl) qEl.addEventListener("input", render);
  if (ctyEl) ctyEl.addEventListener("change", render);
  if (secEl) secEl.addEventListener("change", render);
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (qEl) qEl.value = "";
      if (ctyEl) ctyEl.value = "";
      if (secEl) secEl.value = "";
      render();
    });
  }
  render();
})();
