// Article-only dataset, point-impact calculator, and 50-stock table.
// Shared TOC highlighting lives in /assets/js/blog.js.
  const HSTECH50 = [{"code":"0700","name":"騰訊控股","sector":"資訊科技業","short":"科技","spill":"it","faf":70,"fafChanged":false,"pre":8.13,"post":8.0,"added":false},{"code":"1810","name":"小米集團 - W","sector":"資訊科技業","short":"科技","spill":"it","faf":70,"fafChanged":false,"pre":10.36,"post":8.0,"added":false},{"code":"9999","name":"網易","sector":"資訊科技業","short":"科技","spill":"it","faf":55,"fafChanged":false,"pre":9.6,"post":8.0,"added":false},{"code":"0981","name":"中芯國際","sector":"資訊科技業","short":"科技","spill":"it","faf":85,"fafChanged":true,"pre":6.88,"post":7.12,"added":false},{"code":"0992","name":"聯想集團","sector":"資訊科技業","short":"科技","spill":"it","faf":60,"fafChanged":false,"pre":4.45,"post":3.74,"added":false},{"code":"1347","name":"華虹宏力","sector":"資訊科技業","short":"科技","spill":"it","faf":60,"fafChanged":false,"pre":2.15,"post":1.75,"added":false},{"code":"2382","name":"舜宇光學科技","sector":"資訊科技業","short":"科技","spill":"it","faf":65,"fafChanged":false,"pre":1.49,"post":1.21,"added":false},{"code":"9660","name":"地平線機器人 - W","sector":"資訊科技業","short":"科技","spill":"it","faf":75,"fafChanged":true,"pre":1.41,"post":1.17,"added":false},{"code":"0020","name":"商湯 - W","sector":"資訊科技業","short":"科技","spill":"it","faf":85,"fafChanged":false,"pre":1.32,"post":1.07,"added":false},{"code":"2513","name":"智譜(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":35,"fafChanged":false,"pre":1.17,"post":0.96,"added":false},{"code":"6869","name":"長飛光纖光纜(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":100,"fafChanged":false,"pre":null,"post":0.94,"added":true},{"code":"0522","name":"ASMPT","sector":"資訊科技業","short":"科技","spill":"it","faf":80,"fafChanged":false,"pre":null,"post":0.87,"added":true},{"code":"2018","name":"瑞聲科技","sector":"資訊科技業","short":"科技","spill":"it","faf":65,"fafChanged":false,"pre":null,"post":0.71,"added":true},{"code":"9880","name":"優必選(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":80,"fafChanged":true,"pre":null,"post":0.67,"added":true},{"code":"0100","name":"MINIMAX - W","sector":"資訊科技業","short":"科技","spill":"it","faf":55,"fafChanged":true,"pre":0.73,"post":0.66,"added":false},{"code":"3308","name":"中際旭創(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":60,"fafChanged":false,"pre":null,"post":0.54,"added":true},{"code":"6082","name":"壁仞科技(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":45,"fafChanged":false,"pre":null,"post":0.43,"added":true},{"code":"0285","name":"比亞迪電子","sector":"資訊科技業","short":"科技","spill":"it","faf":35,"fafChanged":false,"pre":0.52,"post":0.42,"added":false},{"code":"2525","name":"禾賽 - W","sector":"資訊科技業","short":"科技","spill":"it","faf":85,"fafChanged":false,"pre":null,"post":0.38,"added":true},{"code":"2577","name":"英諾賽科(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":50,"fafChanged":true,"pre":null,"post":0.34,"added":true},{"code":"9903","name":"天數智芯(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":20,"fafChanged":true,"pre":0.11,"post":0.32,"added":false},{"code":"6809","name":"瀾起科技(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":90,"fafChanged":true,"pre":null,"post":0.3,"added":true},{"code":"3896","name":"金山雲","sector":"資訊科技業","short":"科技","spill":"it","faf":60,"fafChanged":false,"pre":null,"post":0.27,"added":true},{"code":"2475","name":"立訊精密(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":50,"fafChanged":false,"pre":null,"post":0.26,"added":true},{"code":"1729","name":"匯聚科技","sector":"資訊科技業","short":"科技","spill":"it","faf":40,"fafChanged":false,"pre":null,"post":0.25,"added":true},{"code":"9698","name":"萬國數據 - SW","sector":"資訊科技業","short":"科技","spill":"it","faf":20,"fafChanged":false,"pre":null,"post":0.15,"added":true},{"code":"3317","name":"迅策(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":15,"fafChanged":true,"pre":null,"post":0.06,"added":true},{"code":"9678","name":"雲知聲(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":85,"fafChanged":true,"pre":null,"post":0.05,"added":true},{"code":"2706","name":"海致科技集團(H)","sector":"資訊科技業","short":"科技","spill":"it","faf":8,"fafChanged":true,"pre":null,"post":0.03,"added":true},{"code":"9988","name":"阿里巴巴 - W","sector":"非必需性消費","short":"消費","spill":"con","faf":100,"fafChanged":false,"pre":7.43,"post":8.0,"added":false},{"code":"3690","name":"美團 - W","sector":"非必需性消費","short":"消費","spill":"con","faf":90,"fafChanged":false,"pre":8.81,"post":8.0,"added":false},{"code":"1211","name":"比亞迪股份(H)","sector":"非必需性消費","short":"消費","spill":"con","faf":100,"fafChanged":false,"pre":6.99,"post":6.67,"added":false},{"code":"9888","name":"百度集團 - W","sector":"非必需性消費","short":"消費","spill":"con","faf":80,"fafChanged":true,"pre":3.82,"post":4.38,"added":false},{"code":"9618","name":"京東集團 - SW","sector":"非必需性消費","short":"消費","spill":"con","faf":55,"fafChanged":false,"pre":5.26,"post":4.28,"added":false},{"code":"9961","name":"攜程集團 - S","sector":"非必需性消費","short":"消費","spill":"con","faf":50,"fafChanged":false,"pre":4.11,"post":3.35,"added":false},{"code":"1024","name":"快手 - W","sector":"非必需性消費","short":"消費","spill":"con","faf":75,"fafChanged":true,"pre":2.53,"post":2.2,"added":false},{"code":"9868","name":"小鵬集團 - W","sector":"非必需性消費","short":"消費","spill":"con","faf":85,"fafChanged":false,"pre":2.24,"post":1.82,"added":false},{"code":"0300","name":"美的集團(H)","sector":"非必需性消費","short":"消費","spill":"con","faf":95,"fafChanged":false,"pre":2.2,"post":1.79,"added":false},{"code":"2015","name":"理想汽車 - W","sector":"非必需性消費","short":"消費","spill":"con","faf":60,"fafChanged":true,"pre":2.16,"post":1.59,"added":false},{"code":"6690","name":"海爾智家(H)","sector":"非必需性消費","short":"消費","spill":"con","faf":85,"fafChanged":false,"pre":1.84,"post":1.5,"added":false},{"code":"9626","name":"嗶哩嗶哩 - W","sector":"非必需性消費","short":"消費","spill":"con","faf":80,"fafChanged":true,"pre":1.03,"post":0.89,"added":false},{"code":"9863","name":"零跑汽車(H)","sector":"非必需性消費","short":"消費","spill":"con","faf":60,"fafChanged":false,"pre":0.7,"post":0.57,"added":false},{"code":"9866","name":"蔚來 - SW","sector":"非必需性消費","short":"消費","spill":"con","faf":25,"fafChanged":false,"pre":0.49,"post":0.4,"added":false},{"code":"1698","name":"騰訊音樂 - SW","sector":"非必需性消費","short":"消費","spill":"con","faf":3,"fafChanged":true,"pre":0.08,"post":0.1,"added":false},{"code":"3750","name":"寧德時代(H)","sector":"工業","short":"工業","spill":"egy","faf":95,"fafChanged":false,"pre":null,"post":2.17,"added":true},{"code":"1888","name":"建滔積層板","sector":"工業","short":"工業","spill":"egy","faf":40,"fafChanged":true,"pre":null,"post":0.91,"added":true},{"code":"0148","name":"建滔集團","sector":"工業","short":"工業","spill":"egy","faf":70,"fafChanged":false,"pre":null,"post":0.86,"added":true},{"code":"2476","name":"勝宏科技(H)","sector":"工業","short":"工業","spill":"egy","faf":70,"fafChanged":false,"pre":null,"post":0.21,"added":true},{"code":"6618","name":"京東健康","sector":"醫療保健業","short":"醫療","spill":"hlth","faf":35,"fafChanged":false,"pre":1.36,"post":1.1,"added":false},{"code":"0241","name":"阿里健康","sector":"醫療保健業","short":"醫療","spill":"hlth","faf":40,"fafChanged":false,"pre":0.61,"post":0.5,"added":false}];

(function () {
  var CLOSE = 3671.79;
  var stockEl = document.getElementById("calc-stock");
  var wtEl = document.getElementById("calc-weight");
  var mvEl = document.getElementById("calc-move");
  var outEl = document.getElementById("calc-points");
  var hintEl = document.getElementById("calc-hint");

  function calc() {
    if (!wtEl || !mvEl || !outEl) return;
    var w = parseFloat(wtEl.value);
    var m = parseFloat(mvEl.value);
    if (!isFinite(w) || !isFinite(m)) {
      outEl.textContent = "—";
      return;
    }
    var pts = CLOSE * (w / 100) * (m / 100);
    var sign = pts > 0 ? "+" : pts < 0 ? "−" : "";
    outEl.textContent = sign + Math.abs(pts).toFixed(2) + " 點";
    if (hintEl) {
      hintEl.textContent = "以 2026 年 11 月 30 日收市 3,671.79 點估算：權重 " + w.toFixed(2) + "% × 升跌 " + m + "%。簡化估算，不等於官方貢獻點數。";
    }
  }
  if (stockEl) {
    stockEl.addEventListener("change", function () {
      var opt = stockEl.options[stockEl.selectedIndex];
      if (wtEl) wtEl.value = parseFloat(opt.getAttribute("data-weight")).toFixed(2);
      calc();
    });
  }
  if (wtEl) wtEl.addEventListener("input", calc);
  if (mvEl) mvEl.addEventListener("input", calc);
  calc();

  var DATA = HSTECH50;
  var tbody = document.getElementById("hstech-body");
  var countEl = document.getElementById("count");
  var qEl = document.getElementById("q");
  var secEl = document.getElementById("sector");
  var fafEl = document.getElementById("only-faf");
  var newEl = document.getElementById("only-new");
  var sortBtns = Array.prototype.slice.call(document.querySelectorAll(".seg [data-sort]"));
  var sortKey = "post";

  function deltaOf(r) {
    if (r.added) return r.post;
    if (r.pre == null) return r.post;
    return Math.round((r.post - r.pre) * 100) / 100;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }
  function rowHTML(r) {
    var preS = r.pre == null ? "—" : r.pre.toFixed(2);
    var bar = (r.post / 8) * 100;
    var fafMark = r.fafChanged ? (r.faf + ' <span class="pill-faf">FAF</span>') : String(r.faf);
    var newBadge = r.added ? '<span class="pill-new">新納入</span>' : "";
    var dhtml;
    if (r.added) {
      dhtml = '<span class="dpill new">新納入</span>';
    } else {
      var d = Math.round((r.post - r.pre) * 100) / 100;
      var cls = d > 0 ? "up" : d < 0 ? "down" : "flat";
      var sign = d > 0 ? "+" : "";
      dhtml = '<span class="dpill ' + cls + '">' + sign + d.toFixed(2) + "%</span>";
    }
    return (
      '<tr data-code="' + r.code + '" data-name="' + esc(r.name) + '" data-sector="' + esc(r.sector) +
      '" data-faf="' + r.faf + '" data-changed="' + (r.fafChanged ? "1" : "0") +
      '" data-added="' + (r.added ? "1" : "0") + '" data-pre="' + (r.pre == null ? "" : r.pre.toFixed(2)) +
      '" data-post="' + r.post.toFixed(2) + '">' +
      '<td class="c-code num">' + r.code + "</td>" +
      '<td class="c-name">' + esc(r.name) + newBadge + "</td>" +
      '<td class="c-sec"><span class="spill spill-' + r.spill + '" title="' + esc(r.sector) + '">' + esc(r.short) + "</span></td>" +
      '<td class="c-faf r">' + fafMark + "</td>" +
      '<td class="c-pre r num">' + preS + "</td>" +
      '<td class="c-post"><span class="wcell"><span class="num">' + r.post.toFixed(2) +
      '</span><span class="wmini" aria-hidden="true"><i style="width:' + bar.toFixed(2) + '%"></i></span></span></td>' +
      '<td class="c-delta r">' + dhtml + "</td></tr>"
    );
  }
  function filtered() {
    var q = (qEl && qEl.value ? qEl.value : "").trim().toLowerCase().replace(/^0+/, "");
    var qRaw = (qEl && qEl.value ? qEl.value : "").trim().toLowerCase();
    var sec = secEl ? secEl.value : "全部行業";
    var onlyFaf = fafEl && fafEl.checked;
    var onlyNew = newEl && newEl.checked;
    var out = DATA.filter(function (r) {
      if (onlyFaf && !r.fafChanged) return false;
      if (onlyNew && !r.added) return false;
      if (sec && sec !== "全部行業" && r.sector !== sec) return false;
      if (!qRaw) return true;
      return (
        r.code.indexOf(qRaw) !== -1 ||
        r.code.indexOf(q) !== -1 ||
        r.code.replace(/^0+/, "").indexOf(q) !== -1 ||
        r.name.toLowerCase().indexOf(qRaw) !== -1 ||
        r.sector.toLowerCase().indexOf(qRaw) !== -1 ||
        r.short.toLowerCase().indexOf(qRaw) !== -1
      );
    });
    out.sort(function (a, b) {
      if (sortKey === "code") return a.code.localeCompare(b.code);
      if (sortKey === "faf") return b.faf - a.faf || b.post - a.post;
      if (sortKey === "pre") return (b.pre || 0) - (a.pre || 0) || a.code.localeCompare(b.code);
      if (sortKey === "delta") return deltaOf(b) - deltaOf(a) || b.post - a.post;
      return b.post - a.post || a.code.localeCompare(b.code);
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
  if (fafEl) fafEl.addEventListener("change", render);
  if (newEl) newEl.addEventListener("change", render);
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
    if (fafEl) fafEl.checked = false;
    if (newEl) newEl.checked = false;
    sortKey = "post";
    sortBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-sort") === "post")); });
    render();
  });
  render();
})();

  
