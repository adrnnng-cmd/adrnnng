// Article-only dataset, divisor calculator, and 30-stock table.
// Shared navigation and TOC highlighting live in /assets/js/blog.js.
const DJIA30 = [{"ticker":"GS","name":"高盛","nameEn":"Goldman Sachs Group Inc.","sector":"金融","spill":"fin","price":830.53,"weight":9.7127,"pts":5.9436},{"ticker":"CAT","name":"卡特彼勒","nameEn":"Caterpillar Inc.","sector":"工業","spill":"ind","price":572.28,"weight":6.6926,"pts":5.9436},{"ticker":"MSFT","name":"微軟","nameEn":"Microsoft Corp.","sector":"科技","spill":"it","price":487.2,"weight":5.6976,"pts":5.9436},{"ticker":"AMGN","name":"安進","nameEn":"Amgen Inc.","sector":"醫療保健","spill":"hlth","price":466.52,"weight":5.4557,"pts":5.9436},{"ticker":"V","name":"Visa","nameEn":"Visa Inc. Class A","sector":"金融","spill":"fin","price":428.75,"weight":5.014,"pts":5.9436},{"ticker":"TRV","name":"旅行者","nameEn":"The Travelers Companies Inc.","sector":"金融","spill":"fin","price":403.64,"weight":4.7204,"pts":5.9436},{"ticker":"SHW","name":"宣偉","nameEn":"The Sherwin-Williams Co.","sector":"原材料","spill":"mat","price":359.56,"weight":4.2049,"pts":5.9436},{"ticker":"HD","name":"家得寶","nameEn":"The Home Depot Inc.","sector":"非必需性消費","spill":"con","price":355.29,"weight":4.155,"pts":5.9436},{"ticker":"UNH","name":"聯合健康","nameEn":"UnitedHealth Group Inc.","sector":"醫療保健","spill":"hlth","price":355.13,"weight":4.1531,"pts":5.9436},{"ticker":"AAPL","name":"蘋果","nameEn":"Apple Inc.","sector":"科技","spill":"it","price":354,"weight":4.1399,"pts":5.9436},{"ticker":"JPM","name":"摩根大通","nameEn":"JPMorgan Chase & Co.","sector":"金融","spill":"fin","price":322.31,"weight":3.7693,"pts":5.9436},{"ticker":"AXP","name":"美國運通","nameEn":"American Express Co.","sector":"金融","spill":"fin","price":315.85,"weight":3.6937,"pts":5.9436},{"ticker":"GOOGL","name":"Alphabet A","nameEn":"Alphabet Inc. Class A","sector":"通訊服務","spill":"tel","price":295.16,"weight":3.4518,"pts":5.9436},{"ticker":"MCD","name":"麥當勞","nameEn":"McDonald's Corp.","sector":"非必需性消費","spill":"con","price":278.42,"weight":3.256,"pts":5.9436},{"ticker":"JNJ","name":"強生","nameEn":"Johnson & Johnson","sector":"醫療保健","spill":"hlth","price":270.96,"weight":3.1688,"pts":5.9436},{"ticker":"AMZN","name":"亞馬遜","nameEn":"Amazon.com Inc.","sector":"非必需性消費","spill":"con","price":258.74,"weight":3.0258,"pts":5.9436},{"ticker":"IBM","name":"IBM","nameEn":"International Business Machines Corp.","sector":"科技","spill":"it","price":245.24,"weight":2.868,"pts":5.9436},{"ticker":"HON","name":"霍尼韋爾","nameEn":"Honeywell International Inc.","sector":"工業","spill":"ind","price":228.18,"weight":2.6685,"pts":5.9436},{"ticker":"CVX","name":"雪佛龍","nameEn":"Chevron Corp.","sector":"能源","spill":"egy","price":211.99,"weight":2.4791,"pts":5.9436},{"ticker":"CRM","name":"Salesforce","nameEn":"Salesforce Inc.","sector":"科技","spill":"it","price":193.56,"weight":2.2636,"pts":5.9436},{"ticker":"MMM","name":"3M","nameEn":"3M Co.","sector":"工業","spill":"ind","price":190.04,"weight":2.2224,"pts":5.9436},{"ticker":"PG","name":"寶潔","nameEn":"The Procter & Gamble Co.","sector":"必需性消費","spill":"stap","price":172.96,"weight":2.0227,"pts":5.9436},{"ticker":"BA","name":"波音","nameEn":"The Boeing Co.","sector":"工業","spill":"ind","price":171.02,"weight":2,"pts":5.9436},{"ticker":"NVDA","name":"Nvidia","nameEn":"NVIDIA Corp.","sector":"科技","spill":"it","price":152.55,"weight":1.784,"pts":5.9436},{"ticker":"MRK","name":"默沙東","nameEn":"Merck & Co. Inc.","sector":"醫療保健","spill":"hlth","price":142.16,"weight":1.6625,"pts":5.9436},{"ticker":"WMT","name":"沃爾瑪","nameEn":"Walmart Inc.","sector":"必需性消費","spill":"stap","price":130.03,"weight":1.5206,"pts":5.9436},{"ticker":"DIS","name":"迪士尼","nameEn":"The Walt Disney Co.","sector":"通訊服務","spill":"tel","price":128.59,"weight":1.5038,"pts":5.9436},{"ticker":"CSCO","name":"思科","nameEn":"Cisco Systems Inc.","sector":"科技","spill":"it","price":98.13,"weight":1.1476,"pts":5.9436},{"ticker":"KO","name":"可口可樂","nameEn":"The Coca-Cola Co.","sector":"必需性消費","spill":"stap","price":95.94,"weight":1.122,"pts":5.9436},{"ticker":"NKE","name":"耐克","nameEn":"Nike Inc. Class B","sector":"非必需性消費","spill":"con","price":36.27,"weight":0.4242,"pts":5.9436}];

(function () {
  var DIVISOR = 0.1682481652835;
  var PTS = 1 / DIVISOR;
  var stockEl = document.getElementById("calc-stock");
  var mvEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-points");
  var hintEl = document.getElementById("calc-hint");
  function calc() {
    if (!stockEl || !mvEl || !outEl) return;
    var opt = stockEl.options[stockEl.selectedIndex];
    var price = parseFloat(opt.getAttribute("data-price"));
    var w = parseFloat(opt.getAttribute("data-weight"));
    var m = parseFloat(mvEl.value);
    if (!isFinite(price) || !isFinite(m)) { outEl.textContent = "—"; return; }
    var pts = price * (m / 100) / DIVISOR;
    var sign = pts > 0 ? "+" : pts < 0 ? "−" : "";
    outEl.textContent = sign + Math.abs(pts).toFixed(2) + " 點";
    if (hintEl) {
      hintEl.textContent = "以 2026 年 11 月 30 日 " + opt.value + " 收市 US$" + price.toFixed(2) + "（權重 " + w.toFixed(2) + "%）計算：US$" + Math.abs(price * m / 100).toFixed(2) + " ÷ 除數 0.16824816528350。任何一隻升跌 US$1，都是約 " + PTS.toFixed(4) + " 點。";
    }
  }
  if (stockEl) stockEl.addEventListener("change", calc);
  if (mvEl) mvEl.addEventListener("input", calc);
  calc();

  var DATA = DJIA30;
  var tbody = document.querySelector("#djia-table tbody");
  var qEl = document.getElementById("q");
  var secEl = document.getElementById("sec");
  var countEl = document.getElementById("count");
  var sortBtns = Array.prototype.slice.call(document.querySelectorAll("[data-sort]"));
  var sortKey = "weight";
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function rowHTML(r, idx) {
    var nameHtml = r.name === r.nameEn
      ? '<span class="zh">' + esc(r.name) + '</span>'
      : '<span class="zh">' + esc(r.name) + '</span> <span class="fine">' + esc(r.nameEn) + '</span>';
    var barPct = Math.min(100, Math.max(0, (r.weight / 9.712665) * 100)).toFixed(1);
    return '<tr>' +
      '<td class="c-code num">' + (idx + 1) + '</td>' +
      '<td class="c-code num">' + esc(r.ticker) + '</td>' +
      '<td class="c-name cell-wrap">' + nameHtml + '</td>' +
      '<td class="c-sec cell-wrap"><span class="spill spill-' + esc(r.spill) + '">' + esc(r.sector) + '</span></td>' +
      '<td class="c-post r num">' + Number(r.price).toFixed(2) + '</td>' +
      '<td class="c-post"><span class="wcell"><span class="num">' + Number(r.weight).toFixed(2) + '%</span><span class="wmini" aria-hidden="true"><i style="width:' + barPct + '%"></i></span></span></td>' +
      '<td class="c-pts num">' + Number(r.pts).toFixed(4) + '</td>' +
      '</tr>';
  }
  function filtered() {
    var qRaw = (qEl && qEl.value || "").trim().toLowerCase();
    var sec = secEl && secEl.value || "全部行業";
    var out = DATA.filter(function (r) {
      if (sec !== "全部行業" && r.sector !== sec) return false;
      if (!qRaw) return true;
      return r.ticker.toLowerCase().indexOf(qRaw) !== -1 ||
        r.name.toLowerCase().indexOf(qRaw) !== -1 ||
        r.nameEn.toLowerCase().indexOf(qRaw) !== -1;
    });
    out.sort(function (a, b) {
      if (sortKey === "ticker") return a.ticker.localeCompare(b.ticker);
      if (sortKey === "price") return b.price - a.price || a.ticker.localeCompare(b.ticker);
      if (sortKey === "name") return a.name.localeCompare(b.name, "zh-Hant") || a.ticker.localeCompare(b.ticker);
      return b.weight - a.weight || a.ticker.localeCompare(b.ticker);
    });
    return out;
  }
  function render() {
    if (!tbody) return;
    var list = filtered();
    tbody.innerHTML = list.map(rowHTML).join("");
    if (countEl) countEl.textContent = "現正顯示 " + list.length + " / " + DATA.length + " 隻。";
  }
  if (qEl) qEl.addEventListener("input", render);
  if (secEl) secEl.addEventListener("change", render);
  sortBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      sortKey = b.getAttribute("data-sort");
      sortBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      render();
    });
  });
  var reset = document.getElementById("reset");
  if (reset) reset.addEventListener("click", function () {
    if (qEl) qEl.value = "";
    if (secEl) secEl.value = "全部行業";
    sortKey = "weight";
    sortBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-sort") === "weight")); });
    render();
  });
  render();
})();
