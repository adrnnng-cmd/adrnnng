// Article-only widget for /blog/hk-short-selling-ratio-guide/.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  var form = document.getElementById("short-diag");
  if (!form) return;

  var typeEl = document.getElementById("diag-type");
  var ratioEl = document.getElementById("diag-ratio");
  var turnEl = document.getElementById("diag-turnover");
  var sfcEl = document.getElementById("diag-sfc");
  var outEl = document.getElementById("diag-out");
  var verdictEl = document.getElementById("diag-verdict");
  var whyEl = document.getElementById("diag-why");
  var nextEl = document.getElementById("diag-next");
  var hintEl = document.getElementById("diag-hint");
  var presets = form.querySelectorAll("[data-preset]");

  var PRESETS = {
    etf2800: { type: "etf", ratio: "38", turnover: "up", sfc: "flat" },
    warrant: { type: "warrant", ratio: "26", turnover: "up", sfc: "flat" },
    directional: { type: "equity", ratio: "22", turnover: "up", sfc: "up" },
    quiet: { type: "equity", ratio: "4", turnover: "flat", sfc: "na" }
  };

  function band(ratio) {
    if (!isFinite(ratio) || ratio < 0) return null;
    if (ratio < 8) return "low";
    if (ratio < 20) return "mid";
    if (ratio < 35) return "high";
    return "vhigh";
  }

  function bandLabel(b) {
    return ({
      low: "偏低（教育用分段：8% 以下）",
      mid: "中等（教育用分段：8% 至少於 20%）",
      high: "偏高（教育用分段：20% 至少於 35%）",
      vhigh: "很高（教育用分段：35% 或以上）"
    })[b];
  }

  function li(items) {
    return items.map(function (t) { return "<li>" + t + "</li>"; }).join("");
  }

  function setTone(tone) {
    outEl.classList.remove("is-hedge", "is-mix", "is-dir", "is-calm");
    if (tone) outEl.classList.add("is-" + tone);
  }

  function applyPreset(name, pressedBtn) {
    var p = PRESETS[name];
    if (!p) return;
    typeEl.value = p.type;
    ratioEl.value = p.ratio;
    turnEl.value = p.turnover;
    sfcEl.value = p.sfc;
    presets.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b === pressedBtn));
    });
    diagnose();
  }

  function diagnose() {
    var type = typeEl.value;
    var ratio = parseFloat(String(ratioEl.value).replace(/,/g, "").trim());
    var turn = turnEl.value;
    var sfc = sfcEl.value;
    var b = band(ratio);

    if (b == null) {
      setTone("calm");
      verdictEl.textContent = "請輸入一個 0 或以上的每日沽空比率（佔當日成交額的百分比）。";
      whyEl.innerHTML = "";
      nextEl.innerHTML = "";
      hintEl.textContent = "分段只供教育解讀，並非港交所或證監會的官方界線。";
      return;
    }

    var why = [];
    var next = [];
    var verdict = "";
    var tone = "calm";
    var highFlow = (b === "high" || b === "vhigh");
    var sfcUp = sfc === "up";
    var sfcQuiet = sfc === "down" || sfc === "flat" || sfc === "na";

    why.push("你輸入的每日沽空比率是 " + ratio + "%，屬" + bandLabel(b) + "。每日沽空比率量度的是「當日沽空成交 ÷ 當日總成交」的流量，不是未平倉淡倉。");
    if (turn === "up") {
      why.push("當日成交明顯放大時，高比率更可能來自活躍的莊家、對沖或套戥盤，而不單是少數人在淡薄市場裡「砸價」。");
    } else if (turn === "down") {
      why.push("成交明顯縮減時，即使比率看起來不低，實際沽空金額可能不大，解讀時應同時看成交額而不是只看百分比。");
    }

    if (type === "etf") {
      why.push("港股 ETF 的二手市場買賣，經常由證券莊家先沽出或買入單位來提供流動性，再用期貨、籃子股票或申購贖回機制對沖。這類盤在港交所每日沽空成交統計裡會被標示為沽空。");
      why.push("截至 2026 年 12 月 2 日的指定名單，2800 盈富基金、2828 恒生中國企業 ETF、3115 iShares 恒生指數 ETF 等常見產品均標示獲 Tick Rule 豁免；莊家盤不必守「不可低於最佳賣盤」的限制。");
      why.push("ETF 屬集體投資計劃，證監會每周淡倉申報門檻是劃一 3,000 萬港元，不是「0.02% 或 3,000 萬、以較低者為準」。");
      if (highFlow && sfcQuiet) {
        tone = "hedge";
        verdict = "以港股 ETF 而言，偏高的每日沽空比率本身很少等於「市場一面倒睇淡」。若證監會每周合計須申報淡倉同時沒有明顯上升，更常見的解釋是莊家造市、申購贖回或指數套戥的流量。";
      } else if (highFlow && sfcUp) {
        tone = "mix";
        verdict = "ETF 的高沽空比率，首先仍較常反映莊家與對沖盤；不過證監會每周合計須申報淡倉同時上升，不能排除有方向性淡倉正在累積，應把「當日流量」和「周末持倉」分開看。";
      } else if (b === "mid" && sfcUp) {
        tone = "mix";
        verdict = "當日沽空流量只屬中等，但每周須申報淡倉上升，值得繼續追蹤持倉變化，而不是單靠一日比率下結論。";
      } else {
        tone = "calm";
        verdict = "當日沽空流量不算突出。對 ETF 來說，單看一日比率通常資訊有限，更應對照每周合計須申報淡倉和成交是否同時變化。";
      }
      next.push("到港交所《可進行賣空的指定證券名單》核對該 ETF 是否在列，以及「Exempt from Tick Rule」欄是否標示 YES。");
      next.push("對照證監會網站最新一輯「指明股份的合計須申報淡倉」（通常在收齊周二申報後約三個營業日公布）。");
      next.push("了解單位結構、費率與免印花稅安排，可參閱「港股 ETF 與高息 ETF 實戰全解」。");
    } else if (type === "warrant") {
      why.push("投資者買入認沽窩輪或熊證時，發行人為保持 Delta 中性，通常要在正股市場沽空；認購窩輪或牛證的對沖方向則相反。輪商為提供買賣盤而進行的結構性產品對沖沽空，亦屬港交所規則下的特定豁免類別。");
      why.push("因此，騰訊（0700）、阿里巴巴（9988）等窩輪、牛熊證特別活躍的藍籌，每日沽空比率偏高，首先要問「係咪輪證街貨同對沖盤喺動」，而不是直接當成有人大幅睇淡正股。");
      if (highFlow && sfcQuiet) {
        tone = "hedge";
        verdict = "在窩輪或牛熊證活躍的正股上，偏高的每日沽空比率、但每周須申報淡倉沒有同步明顯上升，較常反映發行人對沖或造市流量，而不是淡倉正在快速堆積。";
      } else if (highFlow && sfcUp) {
        tone = "mix";
        verdict = "輪證活躍正股的高沽空比率，本來就經常夾雜發行人對沖；若證監會每周合計須申報淡倉同時明顯上升，則可能是對沖盤與方向性淡倉同時存在，不能只歸因於其中一邊。";
      } else if (sfcUp) {
        tone = "mix";
        verdict = "即使當日比率不算極端，每周須申報淡倉上升仍值得核對：究竟是輪商對沖簿變大，還是有新的方向性淡倉越過申報門檻。";
      } else {
        tone = "calm";
        verdict = "當日沽空流量不算突出。若這是窩輪活躍正股，建議同時看街貨和相關輪證流向，避免只靠單一比率猜測市場情緒。";
      }
      next.push("核對相關認沽窩輪、熊證的街貨與成交，了解發行人可能要對沖的方向。詳見「港股窩輪與牛熊證入門避坑全解」。");
      next.push("對照證監會每周合計須申報淡倉的變化，以及正股是否同時出現於異動榜。");
      next.push("留意該股是否亦為恒指或恒生科技指數成份股，指數套利與期貨對沖同樣可以製造沽空流量。");
    } else {
      why.push("普通股票（包括藍籌）必須名列指定可沽空證券，而且通常要遵守 Tick Rule：持續交易時段不可低於當時最佳賣盤價。名單上的普通股票（EQTY）截至 2026 年 12 月 2 日無一在「Exempt from Tick Rule」欄獲豁免。");
      why.push("若該股其實是窩輪、牛熊證或 ETF 的熱門正股，解讀應改選對應類型，否則容易把對沖盤誤當成散戶式睇淡。");
      if (highFlow && sfcUp && turn === "up") {
        tone = "dir";
        verdict = "在普通個股上，偏高的每日沽空比率、成交同步放大、再加上證監會每周合計須申報淡倉明顯上升，比較接近「有方向性淡倉正在累積」的組合。這仍不是證明，但值得優先核實，而不是先假設只是莊家盤。";
      } else if (highFlow && sfcQuiet) {
        tone = "mix";
        verdict = "當日沽空流量偏高，但每周須申報淡倉沒有明顯上升，較可能是即日平倉、短期對沖或套戥，而不是未平倉淡倉正在擴大。需要再查這隻股有沒有被誤歸類（例如其實輪證活躍）。";
      } else if (sfcUp) {
        tone = "mix";
        verdict = "每周須申報淡倉上升，比單看一日比率更接近「持倉在變」。應連續對照接下來數周的證監會匯總，並確認該股並非主要對沖標的。";
      } else {
        tone = "calm";
        verdict = "當日沽空流量不高，也未見每周須申報淡倉明顯上升。單憑這組數字，並沒有強烈的方向性淡倉訊號。";
      }
      next.push("先確認該股仍在最新《可進行賣空的指定證券名單》之內；不在名單上的證券，一般投資者不能在聯交所沽空。");
      next.push("把證監會每周合計須申報淡倉，與港交所每日沽空成交分開看：一個是達到門檻的持倉快照，一個是當日流量。");
      next.push("結合財經消息與異動榜，判斷升高的沽空是事件驅動，還是與指數、輪證活動同時出現。");
    }

    if (sfc === "na") {
      why.push("若還沒有證監會每周數字（尚未公布，或沒有人達到申報門檻），就只剩下每日流量，解讀空間會更窄。");
    }

    setTone(tone);
    verdictEl.textContent = verdict;
    whyEl.innerHTML = li(why);
    nextEl.innerHTML = li(next);
    hintEl.textContent = "分段與結論只供教育解讀，並非投資建議，亦不是港交所或證監會的官方評級。實際規則與名單會更新，落盤或申報前請再查原文。";
  }

  ["change", "input"].forEach(function (ev) {
    [typeEl, ratioEl, turnEl, sfcEl].forEach(function (el) {
      el.addEventListener(ev, function () {
        presets.forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
        diagnose();
      });
    });
  });

  presets.forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyPreset(btn.getAttribute("data-preset"), btn);
    });
  });

  diagnose();
})();
