// Article-only dataset, point-impact calculator, and 101-holding table.
// Shared TOC highlighting lives in /assets/js/blog.js.
const QQQ101 = [{"ticker":"AAPL","name":"蘋果","nameEn":"Apple Inc","securityType":"Common Stock","weight":7.531828,"units":104441076},{"ticker":"MSFT","name":"微軟","nameEn":"Microsoft Corp","securityType":"Common Stock","weight":5.195734,"units":53371190},{"ticker":"NVDA","name":"輝達","nameEn":"NVIDIA Corp","securityType":"Common Stock","weight":5.12499,"units":173203865},{"ticker":"AMZN","name":"亞馬遜","nameEn":"Amazon.com Inc","securityType":"Common Stock","weight":4.445728,"units":77712742},{"ticker":"AVGO","name":"博通","nameEn":"Broadcom Inc","securityType":"Common Stock","weight":4.268716,"units":51268138},{"ticker":"META","name":"Meta","nameEn":"Meta Platforms Inc","securityType":"Common Stock","weight":3.656277,"units":23783133},{"ticker":"SPCX","name":"SpaceX","nameEn":"Space Exploration Technologies Corp","securityType":"Common Stock","weight":3.535795,"units":109236521},{"ticker":"TSLA","name":"特斯拉","nameEn":"Tesla Inc","securityType":"Common Stock","weight":3.485244,"units":42452079},{"ticker":"MU","name":"美光","nameEn":"Micron Technology Inc","securityType":"Common Stock","weight":3.460557,"units":21820089},{"ticker":"AMD","name":"超微半導體","nameEn":"Advanced Micro Devices Inc","securityType":"Common Stock","weight":3.450783,"units":34380718},{"ticker":"WMT","name":"沃爾瑪","nameEn":"Walmart Inc","securityType":"Common Stock","weight":3.019971,"units":115864800},{"ticker":"ANT","name":"Anthropic PBC","nameEn":"Anthropic PBC","securityType":"Common Stock","weight":2.944365,"units":89864111},{"ticker":"GOOGL","name":"Alphabet A","nameEn":"Alphabet Inc Class A","securityType":"Common Stock","weight":2.585889,"units":42316355},{"ticker":"GOOG","name":"Alphabet C","nameEn":"Alphabet Inc Class C","securityType":"Common Stock","weight":2.419148,"units":40095606},{"ticker":"CSCO","name":"思科","nameEn":"Cisco Systems Inc","securityType":"Common Stock","weight":2.27633,"units":81896572},{"ticker":"PLTR","name":"Palantir","nameEn":"Palantir Technologies Inc","securityType":"Common Stock","weight":2.080925,"units":47917249},{"ticker":"COST","name":"好市多","nameEn":"Costco Wholesale Corp","securityType":"Common Stock","weight":2.019923,"units":9205136},{"ticker":"PANW","name":"Palo Alto","nameEn":"Palo Alto Networks Inc","securityType":"Common Stock","weight":1.782397,"units":17054646},{"ticker":"INTC","name":"英特爾","nameEn":"Intel Corp","securityType":"Common Stock","weight":1.314553,"units":110408617},{"ticker":"NFLX","name":"Netflix","nameEn":"Netflix Inc","securityType":"Common Stock","weight":1.167235,"units":85300810},{"ticker":"TXN","name":"德州儀器","nameEn":"Texas Instruments Inc","securityType":"Common Stock","weight":1.163036,"units":18981767},{"ticker":"CRWD","name":"CrowdStrike","nameEn":"Crowdstrike Holdings Inc","securityType":"Common Stock","weight":1.159651,"units":21408605},{"ticker":"AMGN","name":"安進","nameEn":"Amgen Inc","securityType":"Common Stock","weight":1.116867,"units":11236365},{"ticker":"AMAT","name":"應用材料","nameEn":"Applied Materials Inc","securityType":"Common Stock","weight":1.023255,"units":16485425},{"ticker":"LIN","name":"Linde","nameEn":"Linde PLC","securityType":"Common Stock","weight":1.011198,"units":9536554},{"ticker":"LRCX","name":"拉姆研究","nameEn":"Lam Research Corp","securityType":"Common Stock","weight":0.971159,"units":25949062},{"ticker":"SHOP","name":"Shopify","nameEn":"Shopify Inc","securityType":"Common Stock","weight":0.942642,"units":25103308},{"ticker":"GILD","name":"吉利德","nameEn":"Gilead Sciences Inc","securityType":"Common Stock","weight":0.882548,"units":25765587},{"ticker":"PEP","name":"百事可樂","nameEn":"PepsiCo Inc","securityType":"Common Stock","weight":0.85697,"units":28634708},{"ticker":"TMUS","name":"T-Mobile US","nameEn":"T-Mobile US Inc","securityType":"Common Stock","weight":0.793679,"units":22004292},{"ticker":"KLAC","name":"KLA","nameEn":"KLA Corp","securityType":"Common Stock","weight":0.78264,"units":27066461},{"ticker":"QCOM","name":"高通","nameEn":"QUALCOMM Inc","securityType":"Common Stock","weight":0.76448,"units":22227134},{"ticker":"ADI","name":"亞德諾","nameEn":"Analog Devices Inc","securityType":"Common Stock","weight":0.751631,"units":10026646},{"ticker":"APP","name":"AppLovin","nameEn":"AppLovin Corp","securityType":"Common Stock","weight":0.660169,"units":6258034},{"ticker":"ISRG","name":"Intuitive Surgical","nameEn":"Intuitive Surgical Inc","securityType":"Common Stock","weight":0.658418,"units":7200833},{"ticker":"FTNT","name":"Fortinet","nameEn":"Fortinet Inc","securityType":"Common Stock","weight":0.643629,"units":15262148},{"ticker":"MRVL","name":"Marvell","nameEn":"Marvell Technology Inc","securityType":"Common Stock","weight":0.611122,"units":18238457},{"ticker":"STX","name":"希捷","nameEn":"Seagate Technology Holdings PLC","securityType":"Common Stock","weight":0.598703,"units":4768671},{"ticker":"WDC","name":"西部數據","nameEn":"Western Digital Corp","securityType":"Common Stock","weight":0.583631,"units":7775822},{"ticker":"VRTX","name":"Vertex","nameEn":"Vertex Pharmaceuticals Inc","securityType":"Common Stock","weight":0.577309,"units":5266751},{"ticker":"ADP","name":"ADP","nameEn":"Automatic Data Processing Inc","securityType":"Common Stock","weight":0.546743,"units":8200342},{"ticker":"ASML","name":"ASML","nameEn":"ASML Holding NV","securityType":"American Depository Receipt - NY","weight":0.535749,"units":1909941},{"ticker":"SBUX","name":"星巴克","nameEn":"Starbucks Corp","securityType":"Common Stock","weight":0.527001,"units":23683327},{"ticker":"BKNG","name":"Booking","nameEn":"Booking Holdings Inc","securityType":"Common Stock","weight":0.494551,"units":15448927},{"ticker":"REGN","name":"Regeneron","nameEn":"Regeneron Pharmaceuticals Inc","securityType":"Common Stock","weight":0.462252,"units":2111178},{"ticker":"MAR","name":"萬豪","nameEn":"Marriott International Inc/MD","securityType":"Common Stock","weight":0.451091,"units":5349153},{"ticker":"SNDK","name":"Sandisk","nameEn":"Sandisk Corp","securityType":"Common Stock","weight":0.443981,"units":24332525},{"ticker":"MRNA","name":"Moderna","nameEn":"Moderna Inc","securityType":"Common Stock","weight":0.439893,"units":8405199},{"ticker":"CEG","name":"Constellation Energy","nameEn":"Constellation Energy Corp","securityType":"Common Stock","weight":0.427661,"units":7303981},{"ticker":"CMCSA","name":"康卡斯特","nameEn":"Comcast Corp","securityType":"Common Stock","weight":0.419931,"units":73568958},{"ticker":"CSX","name":"CSX","nameEn":"CSX Corp","securityType":"Common Stock","weight":0.39553,"units":38292958},{"ticker":"CTAS","name":"Cintas","nameEn":"Cintas Corp","securityType":"Common Stock","weight":0.392902,"units":8248459},{"ticker":"MNST","name":"Monster Beverage","nameEn":"Monster Beverage Corp","securityType":"Common Stock","weight":0.377682,"units":40663449},{"ticker":"SNPS","name":"新思科技","nameEn":"Synopsys Inc","securityType":"Common Stock","weight":0.353573,"units":3980865},{"ticker":"ARM","name":"Arm","nameEn":"ARM Holdings PLC","securityType":"American Depository Receipt","weight":0.353305,"units":9164393},{"ticker":"ADBE","name":"Adobe","nameEn":"Adobe Inc","securityType":"Common Stock","weight":0.353028,"units":8084857},{"ticker":"MDLZ","name":"億滋國際","nameEn":"Mondelez International Inc","securityType":"Common Stock","weight":0.350492,"units":26295296},{"ticker":"HLT","name":"Hilton Worldwide Holdings Inc","nameEn":"Hilton Worldwide Holdings Inc","securityType":"Common Stock","weight":0.34452,"units":4622093},{"ticker":"ABNB","name":"Airbnb","nameEn":"Airbnb Inc","securityType":"Common Stock","weight":0.339707,"units":8819803},{"ticker":"MELI","name":"MercadoLibre","nameEn":"MercadoLibre Inc","securityType":"Common Stock","weight":0.335897,"units":1052455},{"ticker":"GM","name":"General Motors Co","nameEn":"General Motors Co","securityType":"Common Stock","weight":0.335124,"units":17523080},{"ticker":"CDNS","name":"鏗騰電子","nameEn":"Cadence Design Systems Inc","securityType":"Common Stock","weight":0.332495,"units":5699674},{"ticker":"INTU","name":"Intuit","nameEn":"Intuit Inc","securityType":"Common Stock","weight":0.324744,"units":5473048},{"ticker":"HON","name":"霍尼韋爾","nameEn":"Honeywell International Inc","securityType":"Common Stock","weight":0.322495,"units":6592492},{"ticker":"DASH","name":"DoorDash","nameEn":"DoorDash Inc","securityType":"Common Stock","weight":0.316643,"units":8558455},{"ticker":"ORLY","name":"O'Reilly","nameEn":"O'Reilly Automotive Inc","securityType":"Common Stock","weight":0.311684,"units":16660971},{"ticker":"MPWR","name":"Monolithic Power","nameEn":"Monolithic Power Systems Inc","securityType":"Common Stock","weight":0.303344,"units":1013059},{"ticker":"AEP","name":"美國電力","nameEn":"American Electric Power Co Inc","securityType":"Common Stock","weight":0.298852,"units":11303391},{"ticker":"NXPI","name":"恩智浦","nameEn":"NXP Semiconductors NV","securityType":"Common Stock","weight":0.293382,"units":5235894},{"ticker":"DDOG","name":"Datadog","nameEn":"Datadog Inc","securityType":"Common Stock","weight":0.287729,"units":7006880},{"ticker":"KMB","name":"Kimberly-Clark Corp","nameEn":"Kimberly-Clark Corp","securityType":"Common Stock","weight":0.274649,"units":12737959},{"ticker":"ROST","name":"Ross Stores","nameEn":"Ross Stores Inc","securityType":"Common Stock","weight":0.26998,"units":6663589},{"ticker":"PDD","name":"拼多多","nameEn":"PDD Holdings Inc","securityType":"American Depository Receipt","weight":0.260684,"units":13863664},{"ticker":"FAST","name":"Fastenal","nameEn":"Fastenal Co","securityType":"Common Stock","weight":0.260475,"units":23813240},{"ticker":"IDXX","name":"IDEXX","nameEn":"IDEXX Laboratories Inc","securityType":"Common Stock","weight":0.249982,"units":1636618},{"ticker":"PCAR","name":"PACCAR","nameEn":"PACCAR Inc","securityType":"Common Stock","weight":0.24944,"units":10927584},{"ticker":"LITE","name":"Lumentum","nameEn":"Lumentum Holdings Inc","securityType":"Common Stock","weight":0.24834,"units":1882504},{"ticker":"HONA","name":"霍尼韋爾航空航天","nameEn":"Honeywell Aerospace Inc","securityType":"Common Stock","weight":0.238854,"units":6579852},{"ticker":"XEL","name":"Xcel Energy","nameEn":"Xcel Energy Inc","securityType":"Common Stock","weight":0.222938,"units":13320926},{"ticker":"CCEP","name":"Coca-Cola Europacific","nameEn":"Coca-Cola Europacific Partners PLC","securityType":"Common Stock","weight":0.21425,"units":8828765},{"ticker":"FANG","name":"Diamondback","nameEn":"Diamondback Energy Inc","securityType":"Common Stock","weight":0.211449,"units":5793288},{"ticker":"BKR","name":"貝克休斯","nameEn":"Baker Hughes Co","securityType":"Common Stock","weight":0.209895,"units":20608045},{"ticker":"PYPL","name":"PayPal","nameEn":"PayPal Holdings Inc","securityType":"Common Stock","weight":0.205589,"units":17237133},{"ticker":"KDP","name":"Keurig Dr Pepper","nameEn":"Keurig Dr Pepper Inc","securityType":"Common Stock","weight":0.205235,"units":29444791},{"ticker":"FER","name":"Ferrovial","nameEn":"Ferrovial NV","securityType":"Common Stock","weight":0.197806,"units":15138768},{"ticker":"EXC","name":"Exelon","nameEn":"Exelon Corp","securityType":"Common Stock","weight":0.197353,"units":21474913},{"ticker":"ADSK","name":"Autodesk","nameEn":"Autodesk Inc","securityType":"Common Stock","weight":0.196904,"units":4316156},{"ticker":"ROP","name":"Roper","nameEn":"Roper Technologies Inc","securityType":"Common Stock","weight":0.194054,"units":2057276},{"ticker":"PAYX","name":"Paychex","nameEn":"Paychex Inc","securityType":"Common Stock","weight":0.17399,"units":7385605},{"ticker":"TTWO","name":"Take-Two","nameEn":"Take-Two Interactive Software Inc","securityType":"Common Stock","weight":0.171187,"units":3884235},{"ticker":"TRI","name":"Thomson Reuters","nameEn":"Thomson Reuters Corp","securityType":"Common Stock","weight":0.170405,"units":7992930.8531},{"ticker":"MDLN","name":"Medline Inc","nameEn":"Medline Inc","securityType":"Common Stock","weight":0.160101,"units":18228177},{"ticker":"ALAB","name":"Astera Labs","nameEn":"Astera Labs Inc","securityType":"Common Stock","weight":0.156621,"units":3625833},{"ticker":"GEHC","name":"GE HealthCare","nameEn":"GE HealthCare Technologies Inc","securityType":"Common Stock","weight":0.15582,"units":9379498},{"ticker":"AXON","name":"Axon","nameEn":"Axon Enterprise Inc","securityType":"Common Stock","weight":0.15525,"units":1689235},{"ticker":"RKLB","name":"Rocket Lab","nameEn":"Rocket Lab Corp","securityType":"Common Stock","weight":0.154382,"units":13111177},{"ticker":"TER","name":"Teradyne","nameEn":"Teradyne Inc","securityType":"Common Stock","weight":0.148879,"units":3238569},{"ticker":"WDAY","name":"Workday","nameEn":"Workday Inc","securityType":"Common Stock","weight":0.140224,"units":4023787},{"ticker":"CPRT","name":"Copart","nameEn":"Copart Inc","securityType":"Common Stock","weight":0.136851,"units":19213934},{"ticker":"MSTR","name":"Strategy","nameEn":"Strategy Inc","securityType":"Common Stock","weight":0.11478,"units":8348586},{"ticker":"NBIS","name":"Nebius","nameEn":"Nebius Group NV","securityType":"Common Stock","weight":0.106853,"units":5381705}];

(function () {
  var stockEl = document.getElementById("calc-stock");
  var wtEl = document.getElementById("calc-weight");
  var mvEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-points");
  var hintEl = document.getElementById("calc-hint");
  function calc() {
    if (!wtEl || !mvEl || !outEl) return;
    var w = parseFloat(wtEl.value);
    var m = parseFloat(mvEl.value);
    if (!isFinite(w) || !isFinite(m)) { outEl.textContent = "—"; return; }
    var pct = w * (m / 100);
    var sign = pct > 0 ? "+" : pct < 0 ? "−" : "";
    outEl.textContent = sign + Math.abs(pct).toFixed(2) + "%";
    if (hintEl) {
      hintEl.textContent = "以 2026 年 12 月 24 日官方 QQQ 權重估算：權重 " + w.toFixed(2) + "% × 升跌 " + m + "%。簡化估算，不等於官方貢獻點數。";
    }
  }
  if (stockEl) {
    stockEl.addEventListener("change", function () {
      if (wtEl) wtEl.value = parseFloat(stockEl.value).toFixed(2);
      calc();
    });
  }
  if (wtEl) wtEl.addEventListener("input", calc);
  if (mvEl) mvEl.addEventListener("input", calc);
  calc();

  var DATA = QQQ101;
  var tbody = document.querySelector("#qqq-table tbody");
  var qEl = document.getElementById("q");
  var secEl = document.getElementById("sec");
  var countEl = document.getElementById("count");
  var sortBtns = Array.prototype.slice.call(document.querySelectorAll("[data-sort]"));
  var sortKey = "weight";
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function sharesText(n) {
    var x = Number(n);
    return Number.isInteger(x) ? x.toLocaleString("en-US") : x.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  }
  function rowHTML(r, idx) {
    var nameHtml = r.name === r.nameEn
      ? '<span class="zh">' + esc(r.name) + '</span>'
      : '<span class="zh">' + esc(r.name) + '</span> <span class="fine">' + esc(r.nameEn) + '</span>';
    var barPct = Math.min(100, Math.max(0, (r.weight / 7.6) * 100)).toFixed(1);
    return '<tr>' +
      '<td class="c-code num">' + (idx + 1) + '</td>' +
      '<td class="c-code num">' + esc(r.ticker) + '</td>' +
      '<td class="c-name cell-wrap">' + nameHtml + '</td>' +
      '<td class="c-sec cell-wrap">' + esc(r.securityType) + '</td>' +
      '<td class="c-post r num">' + sharesText(r.units) + '</td>' +
      '<td class="c-post"><span class="wcell"><span class="num">' + Number(r.weight).toFixed(2) + '%</span><span class="wmini" aria-hidden="true"><i style="width:' + barPct + '%"></i></span></span></td>' +
      '</tr>';
  }
  function filtered() {
    var qRaw = (qEl && qEl.value || "").trim().toLowerCase();
    var sec = secEl && secEl.value || "全部類別";
    var out = DATA.filter(function (r) {
      if (sec !== "全部類別" && r.securityType !== sec) return false;
      if (!qRaw) return true;
      return r.ticker.toLowerCase().indexOf(qRaw) !== -1 ||
        r.name.toLowerCase().indexOf(qRaw) !== -1 ||
        r.nameEn.toLowerCase().indexOf(qRaw) !== -1;
    });
    out.sort(function (a, b) {
      if (sortKey === "ticker") return a.ticker.localeCompare(b.ticker);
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
    if (secEl) secEl.value = "全部類別";
    sortKey = "weight";
    sortBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-sort") === "weight")); });
    render();
  });
  render();
})();
