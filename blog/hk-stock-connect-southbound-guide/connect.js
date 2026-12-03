// Article-only calculator for /blog/hk-stock-connect-southbound-guide/.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  var capEl = document.getElementById("cap-input");
  var typeEl = document.getElementById("type-input");
  var velEl = document.getElementById("vel-input");
  var verdictEl = document.getElementById("calc-verdict");
  var hintEl = document.getElementById("calc-hint");

  function num(el, fallback) {
    var v = parseFloat(el && el.value ? el.value : "");
    return isFinite(v) ? v : fallback;
  }

  function check() {
    var cap = num(capEl, NaN);
    var typ = typeEl ? typeEl.value : "general";
    var vel = num(velEl, NaN);
    if (!isFinite(cap) || cap < 0 || !isFinite(vel) || vel < 0) {
      verdictEl.textContent = "請輸入有效的市值與換手速率";
      hintEl.textContent = "市值以十億港元為單位，換手速率以百分比為單位，兩者都不能是負數。";
      return;
    }
    var hkTxt = (Math.round(cap * 10) / 10).toString();
    var velTxt = vel.toFixed(2) + "%";
    var velPass = vel >= 0.05;
    var velLine = velPass
      ? "單月換手速率 " + velTxt + "，已達 0.05% 單月門檻；入指數仍須 12 個月中至少 10 個月、最近 6 個月中至少 5 個月達標。"
      : "單月換手速率 " + velTxt + "，未達到 0.05%。若該月成交額仍處於累計前 90%，或可通過補充測試；否則不利留在綜合指數。";

    if (typ === "secondary") {
      verdictEl.textContent = "純第二上市，通常不能入通";
      hintEl.textContent = "以 12 個月平均月末市值約 " + hkTxt + " 億港元計算，第二上市本身並不是港股通的納入途徑。一般要先轉成香港主要上市或雙重主要上市，並進入恒生綜合指數（或屬 A+H 的 H 股）。2023 年 3 月 13 日起的國際公司擴容，也只包括在香港作主要上市的公司。" + velLine;
      return;
    }

    if (typ === "wvr") {
      if (cap < 200) {
        verdictEl.textContent = "未達同股不同權首次納入的 200 億關";
        hintEl.textContent = "12 個月平均月末市值約 " + hkTxt + " 億港元，低於首次納入同股不同權股份所需的 200 億港元日均市值（最近 183 日內的港股交易日）。另外還須上市滿 6 個月加 20 個港股交易日、同期總成交不少於 60 億港元，以及符合一般指數／市值條件。這 200 億是南向首次納入的額外門檻，不是普通 50 億入通測試。" + velLine;
        return;
      }
      verdictEl.textContent = "市值已達 200 億，仍須滿足其餘首次納入條件";
      hintEl.textContent = "12 個月平均月末市值約 " + hkTxt + " 億港元，已達到同股不同權首次納入的 200 億港元水平，但仍須同時滿足：上市滿 6 個月加 20 個港股交易日、最近 183 日總成交不少於 60 億港元、發行人與受益人未受相關公開制裁，以及已是（或即將成為）綜合指數合資格成分（小型指數還要過 50 億關）。檢查器未核對上市日數與成交額。" + velLine;
      return;
    }

    var foreignNote = typ === "foreign"
      ? "外國公司還須在香港作主要上市，並屬「一股一票」結構，才會進入恒生綜合指數選股池；這項擴容由 2023 年 3 月 13 日起生效。"
      : "若尚未成為綜合指數成分，也不是有對應 A 股的 H 股，單憑市值仍不能入通。";

    if (cap >= 50) {
      verdictEl.textContent = typ === "foreign" ? "已達 50 億關，須為香港主要上市" : "已達 50 億港元納入門檻";
      hintEl.textContent = "12 個月平均月末市值約 " + hkTxt + " 億港元，已達小型指數成分的 50 億港元納入門檻。若屬大型或中型指數成分，一般無須再過這道關。" + foreignNote + velLine;
    } else if (cap >= 40) {
      verdictEl.textContent = "未達新納入門檻，可能處於緩衝區";
      hintEl.textContent = "12 個月平均月末市值約 " + hkTxt + " 億港元，介乎 40 億至 50 億。新票未達 50 億港元納入門檻；若已經是港股通標的、屬小型指數成分、且沒有對應 A 股，通常不會即時變成只准賣出。" + foreignNote + velLine;
    } else {
      verdictEl.textContent = "低於 40 億，或會變成只准賣出";
      hintEl.textContent = "12 個月平均月末市值約 " + hkTxt + " 億港元，低於 40 億港元。若屬已入通的小型指數成分、且沒有對應 A 股，定期檢討後會被列為只准賣出（仍在聯交所上市的前提下）。有對應 A 股的 H 股按 A+H 通道處理，不一定因市值跌穿 40 億而只准賣出。" + foreignNote + velLine;
    }
  }

  ["input", "change"].forEach(function (ev) {
    if (capEl) capEl.addEventListener(ev, check);
    if (typeEl) typeEl.addEventListener(ev, check);
    if (velEl) velEl.addEventListener(ev, check);
  });
  check();
})();
