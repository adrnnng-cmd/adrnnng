// Article-only dataset, calculator, and holdings table.
// Shared TOC highlighting lives in /assets/js/blog.js.
(function () {
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  var DATA = [{"ticker":"NVDA","name":"輝達","nameEn":"NVIDIA Corporation","sector":"IC 設計","spill":"ic","exchange":"NasdaqGS","sox_weight":11.35,"soxx_weight":6.76},{"ticker":"AVGO","name":"博通","nameEn":"Broadcom Inc.","sector":"IC 設計","spill":"ic","exchange":"NasdaqGS","sox_weight":8.67,"soxx_weight":8.57},{"ticker":"MU","name":"美光","nameEn":"Micron Technology","sector":"記憶體","spill":"mem","exchange":"NasdaqGS","sox_weight":8.13,"soxx_weight":7.05},{"ticker":"INTC","name":"英特爾","nameEn":"Intel Corp","sector":"整合元件製造（IDM）","spill":"idm","exchange":"NasdaqGS","sox_weight":4.91,"soxx_weight":6.47},{"ticker":"AMD","name":"AMD（超微）","nameEn":"Advanced Micro Devices","sector":"IC 設計","spill":"ic","exchange":"NasdaqGS","sox_weight":4.75,"soxx_weight":8.89},{"ticker":"MRVL","name":"美滿電子","nameEn":"Marvell Technology","sector":"IC 設計","spill":"ic","exchange":"NasdaqGS","sox_weight":4.57,"soxx_weight":3.35},{"ticker":"AMAT","name":"應用材料","nameEn":"Applied Materials","sector":"半導體設備","spill":"eqp","exchange":"NasdaqGS","sox_weight":4.08,"soxx_weight":3.54},{"ticker":"KLAC","name":"KLA","nameEn":"KLA Corporation","sector":"半導體設備","spill":"eqp","exchange":"NasdaqGS","sox_weight":4.06,"soxx_weight":4.07},{"ticker":"TSM","name":"台積電","nameEn":"Taiwan Semiconductor ADS","sector":"晶圓代工","spill":"fdy","exchange":"NYSE","sox_weight":4.02,"soxx_weight":3.29},{"ticker":"ADI","name":"亞德諾","nameEn":"Analog Devices","sector":"類比與功率","spill":"anlg","exchange":"NasdaqGS","sox_weight":4.01,"soxx_weight":4.74},{"ticker":"TXN","name":"德州儀器","nameEn":"Texas Instruments","sector":"類比與功率","spill":"anlg","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":5.33},{"ticker":"QCOM","name":"高通","nameEn":"Qualcomm","sector":"IC 設計","spill":"ic","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":4.9},{"ticker":"LRCX","name":"泛林集團","nameEn":"Lam Research","sector":"半導體設備","spill":"eqp","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":3.21},{"ticker":"NXPI","name":"恩智浦","nameEn":"NXP Semiconductors","sector":"類比與功率","spill":"anlg","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":4.23},{"ticker":"ASML","name":"ASML","nameEn":"ASML Holding NY Registry","sector":"半導體設備","spill":"eqp","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":1.45},{"ticker":"ARM","name":"Arm","nameEn":"Arm Holdings ADS","sector":"IC 設計","spill":"ic","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":0.4},{"ticker":"MPWR","name":"芯源系統","nameEn":"Monolithic Power Systems","sector":"類比與功率","spill":"anlg","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":4.22},{"ticker":"MCHP","name":"微芯科技","nameEn":"Microchip Technology","sector":"類比與功率","spill":"anlg","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":2.23},{"ticker":"TER","name":"泰瑞達","nameEn":"Teradyne","sector":"半導體設備","spill":"eqp","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":2.48},{"ticker":"ON","name":"安森美","nameEn":"ON Semiconductor","sector":"類比與功率","spill":"anlg","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":1.79},{"ticker":"ALAB","name":"Astera Labs","nameEn":"Astera Labs, Inc.","sector":"光通訊／連接","spill":"opt","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":2.11},{"ticker":"ENTG","name":"英特格","nameEn":"Entegris Inc","sector":"半導體材料","spill":"mat","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":1.5},{"ticker":"CRDO","name":"Credo","nameEn":"Credo Technology Group","sector":"光通訊／連接","spill":"opt","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":1.38},{"ticker":"GFS","name":"格羅方德","nameEn":"GlobalFoundries","sector":"晶圓代工","spill":"fdy","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":null},{"ticker":"MTSI","name":"MACOM","nameEn":"MACOM Technology Solutions","sector":"光通訊／連接","spill":"opt","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":1.08},{"ticker":"TSEM","name":"高塔半導體","nameEn":"Tower Semiconductor","sector":"晶圓代工","spill":"fdy","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":0.95},{"ticker":"COHR","name":"相干公司","nameEn":"Coherent Corp.","sector":"光通訊／連接","spill":"opt","exchange":"NYSE","sox_weight":null,"soxx_weight":null},{"ticker":"LSCC","name":"萊迪思","nameEn":"Lattice Semiconductor","sector":"IC 設計","spill":"ic","exchange":"NasdaqGS","sox_weight":null,"soxx_weight":null},{"ticker":"SITM","name":"SiTime","nameEn":"SiTime Corporation","sector":"類比與功率","spill":"anlg","exchange":"NasdaqGM","sox_weight":null,"soxx_weight":null},{"ticker":"Q","name":"Qnity Electronics","nameEn":"Qnity Electronics, Inc.","sector":"半導體材料","spill":"mat","exchange":"NYSE","sox_weight":null,"soxx_weight":null}];
  var tbody = document.getElementById("sox-tbody");
  var qEl = document.getElementById("q");
  var secEl = document.getElementById("sec");
  var countEl = document.getElementById("count");
  var sortBtns = Array.prototype.slice.call(document.querySelectorAll(".filters [data-sort]"));
  var sortKey = "sox";
  var SOX_BAR = 12;
  var SOXX_BAR = 9;
  function fmtWeight(w) {
    if (w == null || w === "") return "—";
    return Number(w).toFixed(2) + "%";
  }
  function bar(w, max) {
    if (w == null || w === "") return "";
    var pct = Math.max(0, Math.min(100, (Number(w) / max) * 100));
    return '<span class="wmini" aria-hidden="true"><i style="width:' + pct.toFixed(1) + '%"></i></span>';
  }
  function exLabel(ex) {
    if (ex === "NasdaqGS" || ex === "NasdaqGM") return "Nasdaq";
    return ex;
  }
  function rowHTML(r, i) {
    var nameHtml = (r.nameEn && r.nameEn !== r.name)
      ? '<span class="zh">' + esc(r.name) + '</span> <span class="fine">' + esc(r.nameEn) + '</span>'
      : '<span class="zh">' + esc(r.name) + '</span>';
    return "<tr>" +
      '<td class="num">' + (i + 1) + "</td>" +
      '<td class="c-code num">' + esc(r.ticker) + "</td>" +
      '<td class="c-name cell-wrap">' + nameHtml + "</td>" +
      '<td class="c-sec cell-wrap"><span class="spill spill-' + esc(r.spill) + '">' + esc(r.sector) + "</span></td>" +
      '<td class="c-ex">' + esc(exLabel(r.exchange)) + "</td>" +
      '<td class="c-post"><span class="wcell"><span class="num">' + fmtWeight(r.sox_weight) + "</span>" + bar(r.sox_weight, SOX_BAR) + "</span></td>" +
      '<td class="c-post"><span class="wcell"><span class="num">' + fmtWeight(r.soxx_weight) + "</span>" + bar(r.soxx_weight, SOXX_BAR) + "</span></td>" +
      "</tr>";
  }
  function wval(v) { return v == null ? -1 : Number(v); }
  function filtered() {
    var sec = secEl ? secEl.value : "全部產業";
    var qRaw = qEl ? qEl.value.trim().toLowerCase() : "";
    var out = DATA.filter(function (r) {
      if (sec !== "全部產業" && r.sector !== sec) return false;
      if (!qRaw) return true;
      return r.ticker.toLowerCase().indexOf(qRaw) !== -1 ||
        r.name.toLowerCase().indexOf(qRaw) !== -1 ||
        String(r.nameEn || "").toLowerCase().indexOf(qRaw) !== -1;
    });
    out.sort(function (a, b) {
      if (sortKey === "ticker") return a.ticker.localeCompare(b.ticker);
      if (sortKey === "soxx") return wval(b.soxx_weight) - wval(a.soxx_weight) || a.ticker.localeCompare(b.ticker);
      return wval(b.sox_weight) - wval(a.sox_weight) || wval(b.soxx_weight) - wval(a.soxx_weight) || a.ticker.localeCompare(b.ticker);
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
    if (secEl) secEl.value = "全部產業";
    sortKey = "sox";
    sortBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-sort") === "sox")); });
    render();
  });
  render();

  var nameEl = document.getElementById("calc-name");
  var moveEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-out");
  function calc() {
    if (!nameEl || !moveEl || !outEl) return;
    var w = parseFloat(nameEl.value);
    var move = parseFloat(moveEl.value);
    if (!isFinite(w) || !isFinite(move)) {
      outEl.textContent = "請輸入有效數字。";
      return;
    }
    var impact = w * move / 100;
    var label = nameEl.options[nameEl.selectedIndex].text.split("（")[0].trim();
    var dir = move >= 0 ? "升" : "跌";
    var absMove = Math.abs(move);
    var absImpact = Math.abs(impact);
    var sign = impact >= 0 ? "+" : "\u2212";
    outEl.textContent = sign + absImpact.toFixed(4) + "%";
    var hint = document.getElementById("calc-hint");
    if (hint) hint.textContent = label + " 權重 " + w.toFixed(2) + "%，若" + dir + " " + absMove + "%，費半大約" + (impact >= 0 ? "升" : "跌") + " " + absImpact.toFixed(4) + "%。權重來自 Nasdaq 官方事實說明書，截至 2026 年 9 月 30 日。";
  }
  if (nameEl) nameEl.addEventListener("change", calc);
  if (moveEl) moveEl.addEventListener("input", calc);
  calc();

})();
