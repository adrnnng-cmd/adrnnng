// Article-only widget for /blog/hk-auction-pos-cas-vcm-guide/.
// Shared TOC highlighting lives in /assets/js/blog.js.
// The header menu is owned by /assets/js/site.js.

(function () {
  var SLOTS = {
    "pos-input": {
      title: "輸入買賣盤時段 · 開市前競價 POS",
      time: "全日 09:00–09:15（香港時間，15 分鐘）",
      orders: "只接受競價盤（AO）及競價限價盤（ALO）。限價盤、增強限價盤、特別限價盤會被拒絕。",
      amend: "可以輸入、修改及取消買賣盤。這是開市前唯一可以改盤或撤單的窗口。",
      limit: "競價限價盤須介乎上日收市價 ±15%（第一階段價格限制）。競價盤沒有指定價格，不受此限。",
      tip: "隔夜若有美股或業績裂口，應在這 15 分鐘內把意向價寫進盤面，並對照參考平衡價格（IEP）及參考平衡成交量（IEV）。開市前時段不覆蓋窩輪、牛熊證、界內證、股本權證及供股權。"
    },
    "pos-nocancel": {
      title: "不可取消時段 · 開市前競價 POS",
      time: "全日 09:15–09:20（香港時間，5 分鐘）",
      orders: "仍可新輸入競價盤（AO）及競價限價盤（ALO），但不能修改或取消已進入系統的買賣盤。",
      amend: "不可改盤、不可取消。",
      limit: "希望在開市前時段成交的新競價限價盤，價格必須介乎 09:15 錄得的最高買入價與最低賣出價。被動盤（買盤低於下限、賣盤高於上限）只要仍在上日收市價 ±15% 之內仍會被接受，但不會在開市前時段對盤，只為 09:30 連續交易預備深度。若 09:15 時只有買盤或只有賣盤（或兩邊都沒有），第二階段限制維持 ±15%。",
      tip: "這五分鐘是「落得、改不得」。不要用競價盤去「賭一個未知開市價」卻假設自己還能撤走。沽空只可以競價限價盤進行，價格不得低於上日收市價，並同時受第二階段限制約束。"
    },
    "pos-random": {
      title: "隨機對盤時段 · 開市前競價 POS",
      time: "全日 09:20 至不遲於 09:22（0–2 分鐘，對盤開始即結束）",
      orders: "規則與不可取消時段相同：可新輸入競價盤及競價限價盤，不可修改或取消。",
      amend: "不可改盤、不可取消。",
      limit: "沿用 09:15 起生效的第二階段價格限制。",
      tip: "對盤會在這兩分鐘內的隨機時間開始，一開始就結束此時段，避免有人在最後一秒操控開市價。所有開市前時段證券按其最終 IEP 對盤；優先次序是買賣盤種類（競價盤先於競價限價盤），然後是價格，再然後是時間。若無法確立最終 IEP，開市前時段不會對盤。"
    },
    "pos-block": {
      title: "暫停時段 · 開市前競價 POS",
      time: "完成對盤後直至 09:30（約 8–10 分鐘）",
      orders: "不可輸入、修改或取消任何買賣盤。",
      amend: "全面暫停：不可輸入、不可改盤、不可取消。",
      limit: "此時段不再接受新盤，亦不再調整價格限制。",
      tip: "未成交的競價盤會被系統取消；未成交的競價限價盤，若輸入價並未偏離按盤價 5 倍或以上，會轉為限價盤，帶入早上連續交易時段。09:30 開市後，請到港股異動頁核對實際開市價與成交。"
    },
    "cts-am": {
      title: "早上連續交易時段 CTS",
      time: "全日 09:30–12:00（香港時間）",
      orders: "連續交易盤種：限價盤、增強限價盤、特別限價盤。不可輸入競價盤或競價限價盤。",
      amend: "一般可以輸入、修改及取消（須符合交易所報價及輸入規則）。",
      limit: "沒有 POS／CAS 的競價價格限制。市場波動調節機制（VCM）在早上開市後首 15 分鐘（09:30–09:45）不監察；09:45 起，若潛在成交價偏離 5 分鐘前最後自動配對成交價超過適用門檻，會觸發 5 分鐘冷靜期。",
      tip: "VCM 不是停牌，冷靜期內該股仍可在固定價格區間內買賣。相關窩輪、牛熊證不會自動同步鎖定同一區間，但發行商在對沖困難時，報價可能變稀或點差擴闊。"
    },
    "cts-lunch": {
      title: "午休 · 連續交易暫停",
      time: "全日 12:00–13:00（香港時間）。半日市沒有下午時段，午休亦不適用。",
      orders: "證券市場早上連續交易已結束，並無自動對盤。",
      amend: "這段不是競價時段，也不是 VCM 監察時段。",
      limit: "不適用。",
      tip: "平安夜、除夕及農曆新年前夕是半日市，早上 12:00 起直接進入收市競價，沒有下午連續交易。"
    },
    "cts-pm": {
      title: "下午連續交易時段 CTS",
      time: "全日 13:00–16:00（香港時間）。半日市沒有此時段。",
      orders: "連續交易盤種：限價盤、增強限價盤、特別限價盤。不可輸入競價盤或競價限價盤。",
      amend: "一般可以輸入、修改及取消（須符合交易所報價及輸入規則）。",
      limit: "VCM 在下午開市後首 15 分鐘（13:00–13:15）不監察；最後 20 分鐘（15:40–16:00）亦不監察（因為一次冷靜期長 5 分鐘，須在下午收市前預留空間）。13:15–15:40 期間適用動態分層門檻。",
      tip: "16:00 並不是收市價的終點。連續交易結束時未完成的買賣盤，符合條件者會自動轉為競價限價盤進入收市競價；價格超出隨後公布之 ±5% 限制的進取盤會被取消。"
    },
    "cas-ref": {
      title: "參考價訂定時段 · 收市競價 CAS",
      time: "全日 16:00–16:01；半日市 12:00–12:01（1 分鐘）",
      orders: "系統會拒絕所有新輸入、修改及取消，亦不可在此時段為收市競價證券報手動交易。",
      amend: "不可輸入、不可改盤、不可取消。",
      limit: "交易所為每隻收市競價證券計算參考價：取連續交易最後一分鐘內、由 15:59:00 起每隔 15 秒共 5 個按盤價的中位數，並據此定出 ±5% 價格限制，向市場發布。",
      tip: "參考價不是收市價，只是隨後 9 分鐘競價的錨。非收市競價證券也會計算參考價作資料發布，但這類證券在收市競價時段不能輸入或成交。"
    },
    "cas-input": {
      title: "輸入買賣盤時段 · 收市競價 CAS",
      time: "全日 16:01–16:06；半日市 12:01–12:06（5 分鐘）",
      orders: "只接受競價盤（AO）及競價限價盤（ALO）。",
      amend: "可以輸入、修改及取消。",
      limit: "競價限價盤須介乎參考價 ±5%。連續交易帶入的買賣盤會被視為競價限價盤；買盤高於上限或賣盤低於下限的進取盤會被系統取消。",
      tip: "這是收市競價裡唯一可以改盤或撤單的五分鐘。沽空只可以競價限價盤進行，價格不得低於參考價（收市競價的 tick rule）。指數收市、基金計值、部分衍生品結算，都會用此時段形成的官方收市價。"
    },
    "cas-nocancel": {
      title: "不可取消時段 · 收市競價 CAS",
      time: "全日 16:06–16:08；半日市 12:06–12:08（2 分鐘）",
      orders: "仍可新輸入競價盤及競價限價盤，但不能修改或取消。",
      amend: "不可改盤、不可取消。",
      limit: "新競價限價盤的價格必須介乎 16:06（半日市為 12:06）時買賣盤紀錄的最高買入價與最低賣出價。",
      tip: "與開市前時段一樣，過了這條線就不能後悔。若要參與收市價但又怕價格跑出預期，應在 16:01–16:06 用競價限價盤設好自己可接受的上下限，而不是在 16:06 之後才用競價盤去追。"
    },
    "cas-random": {
      title: "隨機收市時段 · 收市競價 CAS",
      time: "全日 16:08–16:10；半日市 12:08–12:10（最多 2 分鐘）",
      orders: "規則與不可取消時段相同：可新輸入競價盤及競價限價盤，不可修改或取消。",
      amend: "不可改盤、不可取消。",
      limit: "沿用不可取消時段的價格限制（須介乎 16:06 的最高買入價與最低賣出價）。",
      tip: "系統會在這兩分鐘內隨機選一個時間同時結束所有收市競價證券的競價，不是一隻股一個收市時間。對盤按最終 IEP 進行；若無法確立最終 IEP，參考價會被視為最終 IEP，並成為該證券的收市價。這個隨機窗口，正是為了避免重演 2009 年最後數秒把收市價打歪的情況。"
    }
  };

  var root = document.getElementById("slot-tool");
  if (!root) return;
  var buttons = Array.prototype.slice.call(root.querySelectorAll("[data-slot]"));
  var titleEl = document.getElementById("slot-title");
  var timeEl = document.getElementById("slot-time");
  var ordersEl = document.getElementById("slot-orders");
  var amendEl = document.getElementById("slot-amend");
  var limitEl = document.getElementById("slot-limit");
  var tipEl = document.getElementById("slot-tip");

  function render(id) {
    var slot = SLOTS[id];
    if (!slot) return;
    buttons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-slot") === id));
    });
    if (titleEl) titleEl.textContent = slot.title;
    if (timeEl) timeEl.textContent = slot.time;
    if (ordersEl) ordersEl.textContent = slot.orders;
    if (amendEl) amendEl.textContent = slot.amend;
    if (limitEl) limitEl.textContent = slot.limit;
    if (tipEl) tipEl.textContent = slot.tip;
  }

  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      render(b.getAttribute("data-slot"));
    });
  });
  render("pos-input");
})();
