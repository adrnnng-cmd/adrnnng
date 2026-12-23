// Short copy for the assumptions strip. Methodology holds the full definitions.
// Wording matches the engine: equity fills at the next open; clock state fills
// at the clock bar's open from the last completed bar; flips fill at the next
// open; flatten exits at that bar's close; point cost is once per closed trade.

const LINE = '只按歷史數據模擬成交 (historical fills only)，屬假設結果，並非實時訊號或買賣指令 (not a live order)。';

const FILL = '收市出訊號，下一根開市價成交 (next open)。';

const num = (value, fallback) => (value != null && Number.isFinite(Number(value)) ? Number(value) : fallback);

/**
 * @param {{ mode?: 'equity'|'hsi-daily'|'matrix', commission?: number, slippage?: number, costPoints?: number,
 *   allowShort?: boolean, shortBorrow?: number, adjusted?: boolean, risk?: string }} ctx
 */
export function deskAssumptions(ctx = {}) {
  const mode = ctx.mode || 'equity';

  if (mode === 'matrix') {
    return {
      line: LINE,
      fill: '定時入場以該時鐘 K 線開市價成交，方向取自上一根已完成 K 線。轉向訊號於下一根開市價成交。',
      cost: `每宗已平倉交易扣來回 ${num(ctx.costPoints, 0)} 點 (round trip)。預設：1m 離場 8 點，其他 6 點。0 即只計價格變動。`,
      session: '香港日市 09:15–12:00、13:00–16:30，收市前以該根收市價平倉，不持倉過夜。',
      data: '預先計算的 ATR SuperTrend 成績包（倍數 2.5、EMA 平滑 2）。本頁不會重播分鐘 K 線。',
    };
  }

  if (mode === 'hsi-daily') {
    return {
      line: LINE,
      fill: FILL,
      cost: '以一張指數單位的點數計算，不扣基點佣金或點數成本。',
      session: '不適用於日線、週線及月線。',
      data: '恒指期貨日線；週線及月線由日線合成。',
    };
  }

  const shorts = ctx.allowShort
    ? `容許沽空，借貨費每年 ${num(ctx.shortBorrow, 0)}%。`
    : '只做好倉。';
  return {
    line: LINE,
    fill: `${FILL}每次用盡全部資金，不設槓桿。${ctx.risk || ''}`,
    cost: `每邊佣金 ${num(ctx.commission, 5)} 基點、滑價 ${num(ctx.slippage, 5)} 基點 (bps)。${shorts}`,
    session: '不適用於日線、週線及月線。',
    data: `日線 OHLCV，已調整拆股${ctx.adjusted ? '及股息（總回報）' : '，不計股息'}；週線及月線由日線合成。`,
  };
}
