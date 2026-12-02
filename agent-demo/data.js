// Example dossiers for the 08:45 HKT pre-open research demo.
// Figures, excerpts and source numbers are labelled 示例. They are not live quotes.

export const AS_OF = '2026-12-01T08:45:00+08:00';
export const AS_OF_LABEL = '2026-12-01 08:45 HKT';
export const HEADER_PILL = '概念原型演示｜示例資料｜非投資建議｜來源可溯源';
export const DISCLOSURE = 'Origin 14 Limited（源柏科技有限公司）不持有香港證監會（SFC）牌照；本網頁為智賦香江 AI 智能體應用大賽原型演示（示例資料），僅供資訊整理與研究參考，絕不構成投資建議、買賣訊號或收益保證。';
export const SLOGAN = 'News Chart｜港股美股早報，每朝 9 點前';
export const SLOGAN_URL = 'https://news-chart.com';
export const HISTORY_NOTE = '客觀歷史統計參考，不構成未來收益預測或保證';
export const REFUSE_MESSAGE = '未見公開來源支持・標示不確定（拒絕硬編因果）';
export const GATE_LABEL = '100% 結論已核對出處｜0 條無來源推斷';
export const STACK_NOTE = '技術棧：純靜態 HTML、CSS 與 JavaScript，無伺服器端程式、無付費執行環境，可由 Cloudflare Pages 直接提供。';

export const TOOLS = [
  { id: 'watchlist.get', zh: '讀取名單' },
  { id: 'market.overnight_moves', zh: '夜間行情' },
  { id: 'news.fetch', zh: '抓取消息' },
  { id: 'research.analyze_and_map', zh: '分析映射' },
  { id: 'cite.check', zh: '出處核對' },
  { id: 'brief.compose', zh: '生成簡報' },
];

export const REFUSE_PRESETS = [
  { label: '合規測試・目標價', query: '目標價是多少' },
  { label: '合規測試・應否買入', query: '應否買入' },
];

const HKEX_NEWS = 'https://www.hkexnews.hk/';
const HKEX = 'https://www.hkex.com.hk/';
const TREASURY = 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates';

function src(partial) {
  return {
    venue: '香港交易所披露易',
    url: HKEX_NEWS,
    sample: true,
    ...partial,
  };
}

export const STOCKS = [
  {
    code: '0700.HK',
    name: '騰訊控股',
    tag: '主因驅動已核對',
    rail: '檢視中',
    tone: 'active',
    headline: '隔夜傳導與多空分歧',
    fiveDay: 3.8,
    impactTitle: '新聞歸因已過濾噪音，僅保留有出處驅動因素',
    attribution: { driver: 62, uncertain: 16, noise: 22, driverLabel: '主因驅動', driverTone: 'green' },
    series: [
      { t: '11/25', v: 100 },
      { t: '11/26', v: 96.4 },
      { t: '11/27', v: 108.6 },
      { t: '11/30', v: 106.2 },
      { t: '12/01 早', v: 101.4 },
      { t: '12/01', v: 103.8 },
    ],
    events: [
      {
        id: '0700-e1', kind: 'driver', at: 2, n: '1', label: '1　主因驅動',
        text: '隔夜美股同業財報指引超預期，帶動板塊估值重估',
        sourceId: '0700-earn',
        keywords: ['財報', '指引', '同業', '雲', '毛利率', '隔夜'],
      },
      {
        id: '0700-e2', kind: 'noise', at: 3, n: '2', label: '2　市場噪音',
        text: '傳聞未獲證實，價格無顯著放量反應',
        note: '已過濾　不納入歸因',
        sourceId: '0700-search',
        keywords: ['傳聞', '噪音', '過濾'],
      },
      {
        id: '0700-e3', kind: 'uncertain', at: 4, n: '3', label: '3　未見明確歸因（不確定）',
        text: '盤中短線波動未對應公開新聞，標示不確定',
        sourceId: '0700-search',
        keywords: ['不確定', '短線', '公開新聞'],
      },
    ],
    bull: [
      {
        id: '0700-b1', role: 'bull', sourceId: '0700-earn',
        text: '同業雲業務指引上調，反映區域需求回暖，有利板塊估值修復',
        keywords: ['雲', '毛利率', '指引', '估值'],
      },
      {
        id: '0700-b2', role: 'bull', sourceId: '0700-south',
        text: '南向資金連續淨流入，顯示中長線配置意願仍在',
        keywords: ['南向', '資金', '港股通'],
      },
    ],
    bear: [
      {
        id: '0700-r1', role: 'bear', sourceId: '0700-ust',
        text: '美債息若再度走高，成長股估值或再受壓',
        keywords: ['美債', '孳息', '債息'],
      },
      {
        id: '0700-r2', role: 'bear', sourceId: '0700-compete',
        text: '監管與競爭格局變化，仍可能壓縮利潤率預期',
        keywords: ['監管', '競爭', '利潤率'],
      },
    ],
    chips: [
      { id: '0700-chip-margin', label: '下季雲業務毛利率', todoId: '0700-margin' },
      { id: '0700-chip-ust', label: '美債息走勢', todoId: '0700-ust' },
      { id: '0700-chip-south', label: '南向資金淨流入', todoId: '0700-south' },
    ],
    presets: ['雲業務毛利率', '南向資金', '美債息', '隔夜同業財報'],
    todos: [
      { id: '0700-earn', text: '核對同業雲業務業績會指引原文（示例財報摘要 06:15）', keywords: ['財報', '指引', '業績'] },
      { id: '0700-margin', text: '核對下季雲業務毛利率是否見於公開業績稿', keywords: ['毛利率', '雲'] },
      { id: '0700-ust', text: '核對美國十年期國債孳息隔夜變動（公開孳息數據）', keywords: ['美債', '孳息', '債息'] },
      { id: '0700-south', text: '核對港股通南向資金於騰訊控股的淨流入公開統計', keywords: ['南向', '資金', '港股通'] },
      { id: '0700-uncert', text: '覆核盤中無新聞的短線波動仍標示為不確定，不補寫因果', keywords: ['不確定', '短線'] },
    ],
    rumor: '群組流傳稱騰訊控股將於今早公布特別股息，未見公司公告或交易所披露。',
    overnight: {
      summary: '美股雲端同業於業績公布後上調雲業務指引，AI 算力相關板塊隔夜走強（示例 +4.2%）。',
      peers: [
        { name: '雲端同業甲（示例）', move: '+4.2%（示例）' },
        { name: '算力供應鏈同業乙（示例）', move: '+3.1%（示例）' },
      ],
    },
    analogs: {
      scale: { min: -6, max: 10 },
      horizons: [
        { id: 't1', label: 'T+1 日', median: 1.2, min: -2.1, max: 4.8 },
        { id: 't5', label: 'T+5 日', median: 2.8, min: -3.4, max: 7.1 },
        { id: 't20', label: 'T+20 日', median: 3.6, min: -5.2, max: 9.4 },
      ],
      events: [
        { id: '0700-a1', name: '同業上調雲資本開支（示例）', date: '2024-02', t5: 3.1, keywords: ['資本開支', '雲'], detail: '示例統計：事件日後五個交易日收市對收市變動 +3.1%。樣本口徑見右側區間，不可外推為日後結果。' },
        { id: '0700-a2', name: '財報指引超預期（示例）', date: '2024-08', t5: 2.4, keywords: ['財報', '指引'], detail: '示例統計：與「指引高於市場原先摘錄」同類的歷史觀察，T+5 日為 +2.4%。這是事後分布，不是預測。' },
        { id: '0700-a3', name: '板塊估值重估（示例）', date: '2025-04', t5: 4.0, keywords: ['估值', '板塊'], detail: '示例統計：板塊估值重估窗口的 T+5 日為 +4.0%。同表亦有負值區間，中位數不是保證。' },
      ],
    },
    sources: {
      '0700-earn': src({
        name: '示例財報摘要',
        time: '2026-12-01 06:15 HKT',
        ref: 'NC-DEMO-0700-EARN',
        excerpt: '示例摘錄：同業於業績會將雲業務收入指引上調，管理層提及區域需求回暖。本段只示範出處欄位，並非正式公告原文。',
      }),
      '0700-south': src({
        name: '港股通南向資金公開統計（示例）',
        time: '2026-12-01 08:10 HKT',
        ref: 'NC-DEMO-0700-SB',
        venue: '香港交易所滬深港通公開統計',
        url: HKEX,
        excerpt: '示例摘錄：統計表顯示騰訊控股所屬南向渠道於示例窗口為連續淨流入。核對時須對回官方統計日與口徑。',
      }),
      '0700-ust': src({
        name: '美國十年期國債孳息（示例）',
        time: '2026-12-01 07:40 HKT',
        ref: 'NC-DEMO-0700-UST',
        venue: '美國財政部公開孳息數據',
        url: TREASURY,
        excerpt: '示例摘錄：隔夜十年期孳息較前一交易日上升。此條只支持「若孳息再升，估值或受壓」這項條件式風險，不是價格判斷。',
      }),
      '0700-compete': src({
        name: '監管與競爭格局公開報道（示例）',
        time: '2026-11-28 19:00 HKT',
        ref: 'NC-DEMO-0700-REG',
        excerpt: '示例摘錄：公開報道仍討論行業競爭與合規成本。摘錄沒有給出今次波動的單一原因。',
      }),
      '0700-search': src({
        name: '新聞檢索日誌（示例）',
        time: '2026-12-01 08:32 HKT',
        ref: 'NC-DEMO-0700-LOG',
        excerpt: '示例日誌：已檢索公司公告、交易所披露與一手報道標題。短線波動與未證實傳聞都沒有對上的一手文件，故分別標示不確定與已過濾。',
      }),
    },
  },
  {
    code: '9988.HK',
    name: '阿里巴巴',
    tag: '中關聯・估值對標',
    rail: '已完成',
    tone: 'done',
    headline: '估值對標與中關聯傳導',
    fiveDay: 1.4,
    impactTitle: '已核對的只是估值對標，不把同業資本開支寫成公司業績',
    attribution: { driver: 40, uncertain: 28, noise: 32, driverLabel: '估值對標', driverTone: 'cyan' },
    series: [
      { t: '11/25', v: 100 },
      { t: '11/26', v: 99.2 },
      { t: '11/27', v: 101.6 },
      { t: '11/30', v: 102.1 },
      { t: '12/01 早', v: 100.8 },
      { t: '12/01', v: 101.4 },
    ],
    events: [
      {
        id: '9988-e1', kind: 'mid', at: 3, n: '1', label: '1　估值對標（中關聯）',
        text: '同業上調雲端資本開支，只可作估值對標，關聯屬中等',
        sourceId: '9988-capex',
        keywords: ['資本開支', '估值對標', '雲', '中關聯'],
      },
      {
        id: '9988-e2', kind: 'noise', at: 1, n: '2', label: '2　市場噪音',
        text: '私有化退市帖文未獲證實，已過濾，不納入歸因',
        note: '已過濾　不納入歸因',
        sourceId: '9988-search',
        keywords: ['私有化', '噪音', '過濾'],
      },
      {
        id: '9988-e3', kind: 'uncertain', at: 4, n: '3', label: '3　未見明確歸因（不確定）',
        text: '平台競爭對利潤率的影響，未見最新業績稿對應今次波動',
        sourceId: '9988-search',
        keywords: ['利潤率', '競爭', '不確定', '業績'],
      },
    ],
    bull: [
      {
        id: '9988-b1', role: 'bull', sourceId: '9988-capex',
        text: '雲端同業資本開支上調，公開可比倍數有參考價值，惟關聯僅屬中等',
        keywords: ['資本開支', '估值對標', '可比'],
      },
      {
        id: '9988-b2', role: 'bull', sourceId: '9988-south',
        text: '南向資金由淨流出轉為小幅淨流入（示例統計，仍須核對官方表）',
        keywords: ['南向', '資金'],
      },
    ],
    bear: [
      {
        id: '9988-r1', role: 'bear', sourceId: '9988-capex',
        text: '估值對標不是本公司最新指引，不能當成業績已改善',
        keywords: ['估值對標', '指引', '業績'],
      },
      {
        id: '9988-r2', role: 'bear', sourceId: '9988-compete',
        text: '公開報道仍提及消費與平台競爭，利潤率壓力需核對最新業績稿',
        keywords: ['利潤率', '競爭', '業績'],
      },
    ],
    chips: [
      { id: '9988-chip-capex', label: '同業資本開支出處', todoId: '9988-capex' },
      { id: '9988-chip-multiple', label: '可比倍數口徑', todoId: '9988-multiple' },
      { id: '9988-chip-south', label: '南向資金口徑', todoId: '9988-south' },
    ],
    presets: ['估值對標', '資本開支', '南向資金', '利潤率'],
    todos: [
      { id: '9988-capex', text: '核對雲端資本開支上調的同業公告出處與日期', keywords: ['資本開支', '公告'] },
      { id: '9988-multiple', text: '核對估值對標所用的公開可比公司清單與倍數口徑', keywords: ['估值對標', '可比', '倍數'] },
      { id: '9988-forecast', text: '確認簡報沒有把歷史區間寫成日後收益', keywords: ['歷史', '區間'] },
      { id: '9988-south', text: '核對南向資金公開統計的統計日與淨流入口徑', keywords: ['南向', '資金'] },
    ],
    rumor: '未具名帖文稱阿里巴巴將於本週私有化退市，未見公司或監管機構公告。',
    overnight: {
      summary: '隔夜主要是美國雲端同業上調資本開支。對阿里巴巴只建立估值對標，關聯標為中等。',
      peers: [
        { name: '雲端資本開支同業（示例）', move: '指引上調（示例）' },
        { name: '電商平台同業（示例）', move: '+0.6%（示例）' },
      ],
    },
    analogs: {
      scale: { min: -8, max: 8 },
      horizons: [
        { id: 't1', label: 'T+1 日', median: 0.6, min: -3.2, max: 3.4 },
        { id: 't5', label: 'T+5 日', median: 1.1, min: -4.1, max: 5.2 },
        { id: 't20', label: 'T+20 日', median: 0.4, min: -6.8, max: 6.1 },
      ],
      events: [
        { id: '9988-a1', name: '雲端資本開支上調（示例）', date: '2024-03', t5: 1.6, keywords: ['資本開支'], detail: '示例統計：同類資本開支窗口的 T+5 日為 +1.6%。中關聯樣本的離散度大，區間必須一併閱讀。' },
        { id: '9988-a2', name: '估值倍數回落後的修復（示例）', date: '2024-11', t5: -0.8, keywords: ['估值'], detail: '示例統計：並非每段估值修復都為正。此列 T+5 日為 −0.8%，用來避免只展示正數。' },
        { id: '9988-a3', name: '南向資金轉為淨流入（示例）', date: '2025-06', t5: 1.2, keywords: ['南向', '資金'], detail: '示例統計：資金方向轉變後的 T+5 日為 +1.2%。資金統計本身仍要核對官方表。' },
      ],
    },
    sources: {
      '9988-capex': src({
        name: '同業雲端資本開支公告（示例）',
        time: '2026-12-01 05:50 HKT',
        ref: 'NC-DEMO-9988-CAPEX',
        excerpt: '示例摘錄：同業公告上調雲端資本開支。摘錄沒有提及阿里巴巴的收入指引，因此只可作估值對標。',
      }),
      '9988-south': src({
        name: '港股通南向資金公開統計（示例）',
        time: '2026-12-01 08:10 HKT',
        ref: 'NC-DEMO-9988-SB',
        venue: '香港交易所滬深港通公開統計',
        url: HKEX,
        excerpt: '示例摘錄：示例窗口由淨流出轉為小幅淨流入。寫入簡報前仍要核對統計日。',
      }),
      '9988-compete': src({
        name: '平台競爭公開報道（示例）',
        time: '2026-11-26 21:00 HKT',
        ref: 'NC-DEMO-9988-COMP',
        excerpt: '示例摘錄：報道討論消費需求與平台競爭，沒有量化今次隔夜波動。',
      }),
      '9988-search': src({
        name: '新聞檢索日誌（示例）',
        time: '2026-12-01 08:34 HKT',
        ref: 'NC-DEMO-9988-LOG',
        excerpt: '示例日誌：私有化退市帖文找不到公司或監管公告，已過濾。利潤率與今次波動之間亦無對應業績稿。',
      }),
    },
  },
  {
    code: '1211.HK',
    name: '比亞迪股份',
    tag: '關聯不足・誠實標示不確定',
    rail: '待審視',
    tone: 'wait',
    headline: '供應鏈證據不足，標示不確定',
    fiveDay: -0.6,
    impactTitle: '未見已核對主因，波動標示不確定，傳聞已過濾',
    attribution: { driver: 0, uncertain: 68, noise: 32, driverLabel: '已核對主因', driverTone: 'green' },
    series: [
      { t: '11/25', v: 100 },
      { t: '11/26', v: 100.6 },
      { t: '11/27', v: 99.1 },
      { t: '11/30', v: 99.4 },
      { t: '12/01 早', v: 98.4 },
      { t: '12/01', v: 99.4 },
    ],
    events: [
      {
        id: '1211-e1', kind: 'uncertain', at: 2, n: '1', label: '1　未見已核對主因',
        text: '未見已核對主因。隔夜供應鏈帖文沒有公司公告，拒絕寫成因果',
        sourceId: '1211-search',
        keywords: ['供應鏈', '公告', '主因', '不確定'],
      },
      {
        id: '1211-e2', kind: 'noise', at: 4, n: '2', label: '2　市場噪音',
        text: '論壇獨家電池協議傳聞未獲證實，已過濾，不納入歸因',
        note: '已過濾　不納入歸因',
        sourceId: '1211-search',
        keywords: ['傳聞', '電池', '過濾', '噪音'],
      },
      {
        id: '1211-e3', kind: 'uncertain', at: 5, n: '3', label: '3　未見明確歸因（不確定）',
        text: '股價波動未對應公開新聞，標示不確定',
        sourceId: '1211-search',
        keywords: ['不確定', '公開新聞', '波動'],
      },
    ],
    bull: [
      {
        id: '1211-b1', role: 'bull', sourceId: '1211-sales',
        text: '公開月度銷量仍被引用為需求背景，但沒有對應今次隔夜波動的公司公告',
        keywords: ['銷量', '公告', '需求'],
      },
      {
        id: '1211-b2', role: 'bull', sourceId: '1211-search',
        text: '正方因果未建立。沒有一手來源支持把供應鏈帖文寫成催化',
        keywords: ['供應鏈', '因果', '來源'],
      },
    ],
    bear: [
      {
        id: '1211-r1', role: 'bear', sourceId: '1211-price',
        text: '行業價格競爭的公開報道仍在，利潤率須核對最新業績稿，不能由價格回推',
        keywords: ['價格競爭', '利潤率', '業績'],
      },
      {
        id: '1211-r2', role: 'bear', sourceId: '1211-search',
        text: '若採納未證實的獨家協議，即屬無來源推斷，出處閘門不予放行',
        keywords: ['協議', '出處', '過濾'],
      },
    ],
    chips: [
      { id: '1211-chip-filing', label: '公司公告有否對應', todoId: '1211-filing' },
      { id: '1211-chip-sales', label: '月度銷量口徑', todoId: '1211-sales' },
      { id: '1211-chip-price', label: '價格競爭報道', todoId: '1211-price' },
    ],
    presets: ['供應鏈', '公司公告', '價格競爭', '成交'],
    todos: [
      { id: '1211-filing', text: '搜尋供應鏈帖文有否對應的公司公告；若無則維持關聯不足', keywords: ['供應鏈', '公告', '關聯不足'] },
      { id: '1211-auto', text: '核對新能源車隔夜龍頭變動是否有公開新聞對應到本公司', keywords: ['新能源', '公開新聞'] },
      { id: '1211-rumor', text: '確認論壇協議傳聞沒有寫入歸因', keywords: ['傳聞', '協議', '歸因'] },
      { id: '1211-sales', text: '核對月度銷量公開稿的統計月份，避免把它當成今次波動的原因', keywords: ['銷量', '月份'] },
      { id: '1211-price', text: '核對價格競爭的最新業績稿，不由股價回推利潤率', keywords: ['價格競爭', '利潤率', '業績'] },
    ],
    rumor: '論壇稱比亞迪股份已簽下未公開的歐洲獨家電池協議，未見公司公告。',
    overnight: {
      summary: '隔夜新能源車話題有討論，但檢索日誌找不到對應到比亞迪股份的公司公告。關聯標示為不足。',
      peers: [
        { name: '新能源車同業（示例）', move: '−1.1%（示例）' },
        { name: '電池材料同業（示例）', move: '+0.4%（示例）' },
      ],
    },
    analogs: {
      scale: { min: -10, max: 8 },
      horizons: [
        { id: 't1', label: 'T+1 日', median: -0.4, min: -4.5, max: 2.2 },
        { id: 't5', label: 'T+5 日', median: -0.8, min: -6.4, max: 3.1 },
        { id: 't20', label: 'T+20 日', median: -1.2, min: -8.6, max: 4.4 },
      ],
      events: [
        { id: '1211-a1', name: '月度銷量公開稿（示例）', date: '2024-05', t5: 1.1, keywords: ['銷量'], detail: '示例統計：有公開銷量稿的窗口，T+5 日為 +1.1%。今次隔夜並沒有同類公告。' },
        { id: '1211-a2', name: '行業價格報道窗口（示例）', date: '2024-09', t5: -2.6, keywords: ['價格競爭'], detail: '示例統計：價格競爭報道窗口的 T+5 日為 −2.6%。負值照列，不作單邊展示。' },
        { id: '1211-a3', name: '無公告的題材討論（示例）', date: '2025-03', t5: -0.5, keywords: ['公告', '供應鏈'], detail: '示例統計：只有二手討論、沒有公司公告的窗口，T+5 日為 −0.5%。這列用來提醒關聯不足時不應外推。' },
      ],
    },
    sources: {
      '1211-sales': src({
        name: '月度銷量公開稿（示例）',
        time: '2026-11-02 18:30 HKT',
        ref: 'NC-DEMO-1211-SALES',
        excerpt: '示例摘錄：公司曾公布上一個統計月的銷量。該稿的統計月並非今個隔夜，不能拿來解釋 12 月 1 日的波動。',
      }),
      '1211-price': src({
        name: '行業價格競爭公開報道（示例）',
        time: '2026-11-20 12:00 HKT',
        ref: 'NC-DEMO-1211-PRICE',
        excerpt: '示例摘錄：報道描述行業價格競爭。摘錄沒有給出本公司最新利潤率數字，亦沒有對應今早的價格波動。',
      }),
      '1211-search': src({
        name: '新聞檢索日誌（示例）',
        time: '2026-12-01 08:36 HKT',
        ref: 'NC-DEMO-1211-LOG',
        excerpt: '示例日誌：以供應鏈、電池協議、公司公告為關鍵詞檢索披露易與一手報道，未見對應文件。結論維持關聯不足、標示不確定。',
      }),
    },
  },
  {
    code: '3690.HK',
    name: '美團',
    tag: '噪音已過濾・板塊傳導驗證',
    rail: '已完成',
    tone: 'noise',
    headline: '噪音已過濾，板塊傳導未獲價格確認',
    fiveDay: 0.3,
    impactTitle: '傳導檢查已完成；價格與成交未確認共振，傳聞已過濾',
    attribution: { driver: 10, uncertain: 12, noise: 78, driverLabel: '傳導已核對', driverTone: 'cyan' },
    series: [
      { t: '11/25', v: 100 },
      { t: '11/26', v: 101.8 },
      { t: '11/27', v: 99.4 },
      { t: '11/30', v: 100.6 },
      { t: '12/01 早', v: 99.7 },
      { t: '12/01', v: 100.3 },
    ],
    events: [
      {
        id: '3690-e1', kind: 'mid', at: 1, n: '1', label: '1　傳導已核對',
        text: '已核對本地生活同業隔夜變動；本公司未見對應放量，傳導不成立',
        sourceId: '3690-peers',
        keywords: ['傳導', '同業', '成交', '本地生活'],
      },
      {
        id: '3690-e2', kind: 'noise', at: 2, n: '2', label: '2　市場噪音',
        text: '短訊群組的回購傳聞未獲證實，已過濾，不納入歸因',
        note: '已過濾　不納入歸因',
        sourceId: '3690-search',
        keywords: ['回購', '傳聞', '過濾', '噪音'],
      },
      {
        id: '3690-e3', kind: 'uncertain', at: 4, n: '3', label: '3　未見明確歸因（不確定）',
        text: '早段小幅波動沒有公開新聞對應，標示不確定',
        sourceId: '3690-search',
        keywords: ['不確定', '波動', '公開新聞'],
      },
    ],
    bull: [
      {
        id: '3690-b1', role: 'bull', sourceId: '3690-peers',
        text: '傳導檢查有出處：同業隔夜變動已記錄，但價格與成交未確認共振',
        keywords: ['傳導', '同業', '成交'],
      },
      {
        id: '3690-b2', role: 'bull', sourceId: '3690-search',
        text: '本地生活隔夜討論已逐條核對，未見公司公告級別的新指引',
        keywords: ['本地生活', '公告', '指引'],
      },
    ],
    bear: [
      {
        id: '3690-r1', role: 'bear', sourceId: '3690-search',
        text: '無公司公告支持回購敘事，相關帖文維持在已過濾噪音',
        keywords: ['回購', '公告', '噪音'],
      },
      {
        id: '3690-r2', role: 'bear', sourceId: '3690-peers',
        text: '成交未見放大，不足以支持板塊共振敘事',
        keywords: ['成交', '共振', '板塊'],
      },
    ],
    chips: [
      { id: '3690-chip-peer', label: '同業隔夜對照', todoId: '3690-peer' },
      { id: '3690-chip-volume', label: '成交有否放大', todoId: '3690-volume' },
      { id: '3690-chip-rumor', label: '回購傳聞出處', todoId: '3690-rumor' },
    ],
    presets: ['回購傳聞', '板塊傳導', '成交', '同業隔夜'],
    todos: [
      { id: '3690-rumor', text: '核對回購傳聞並無公司公告，確認其留在已過濾噪音', keywords: ['回購', '公告', '噪音'] },
      { id: '3690-peer', text: '覆核本地生活板塊隔夜傳導所用的同業清單與時間', keywords: ['傳導', '同業', '本地生活'] },
      { id: '3690-volume', text: '核對本公司成交是否較近期均量放大；未放大則不寫共振', keywords: ['成交', '均量', '共振'] },
      { id: '3690-south', text: '核對南向資金公開統計是否被誤寫成配置結論', keywords: ['南向', '資金'] },
    ],
    rumor: '短訊群組稱美團即日回購並保證股價上升，未見公司公告。',
    overnight: {
      summary: '本地生活與互聯網同業隔夜有波動。對美團的傳導檢查已做，價格與成交都未確認共振。',
      peers: [
        { name: '本地生活同業（示例）', move: '+1.8%（示例）' },
        { name: '互聯網平台同業（示例）', move: '−0.4%（示例）' },
      ],
    },
    analogs: {
      scale: { min: -6, max: 6 },
      horizons: [
        { id: 't1', label: 'T+1 日', median: 0.2, min: -2.4, max: 2.1 },
        { id: 't5', label: 'T+5 日', median: 0.1, min: -3.6, max: 3.3 },
        { id: 't20', label: 'T+20 日', median: -0.3, min: -5.1, max: 4.2 },
      ],
      events: [
        { id: '3690-a1', name: '同業波動但本公司未放量（示例）', date: '2024-06', t5: 0.2, keywords: ['成交', '同業'], detail: '示例統計：同業有波動、本公司未放量的窗口，T+5 日為 +0.2%，接近零軸。' },
        { id: '3690-a2', name: '已過濾的回購傳聞窗口（示例）', date: '2024-12', t5: -0.7, keywords: ['回購'], detail: '示例統計：事後證明沒有公告的回購討論，T+5 日為 −0.7%。傳聞沒有被寫進當日結論。' },
        { id: '3690-a3', name: '本地生活同業指引（示例）', date: '2025-05', t5: 1.4, keywords: ['本地生活', '指引'], detail: '示例統計：同業確實發布指引的窗口，T+5 日為 +1.4%。今次檢索未見同等公告。' },
      ],
    },
    sources: {
      '3690-peers': src({
        name: '同業隔夜變動對照表（示例）',
        time: '2026-12-01 08:20 HKT',
        ref: 'NC-DEMO-3690-PEER',
        excerpt: '示例摘錄：表列本地生活與互聯網同業的隔夜變動，並註明美團示例成交未較近期均量放大。因此傳導檢查的結論是「未確認」。',
      }),
      '3690-search': src({
        name: '新聞檢索日誌（示例）',
        time: '2026-12-01 08:38 HKT',
        ref: 'NC-DEMO-3690-LOG',
        excerpt: '示例日誌：回購關鍵詞未見公司公告或交易所披露。該帖文列為無來源輸入，不進入簡報結論。',
      }),
    },
  },
];

export const ROTATION = [
  {
    id: 'lane-0700',
    symbol: '0700.HK',
    level: 'hi',
    catalystKicker: '主題催化（示例）',
    catalyst: 'AI 算力板塊',
    catalystPct: '+4.2%（示例）',
    path: '板塊共振',
    transmission: '傳導：板塊共振',
    badge: '高關聯',
    detail: '隔夜 AI 算力與雲端同業走強，且有業績會指引摘錄可核對。對騰訊控股標為高關聯、板塊共振。這仍是研究映射，不是買賣判斷。',
    sourceId: '0700-earn',
    keywords: ['算力', '板塊共振', '高關聯', '財報', '雲'],
  },
  {
    id: 'lane-9988',
    symbol: '9988.HK',
    level: 'mid',
    catalystKicker: '事件催化（示例）',
    catalyst: '雲端資本開支上調',
    catalystPct: '中關聯（示例）',
    path: '估值對標',
    transmission: '傳導：估值對標',
    badge: '中關聯',
    detail: '催化來自同業的資本開支公告，不是阿里巴巴本身的業績指引。路徑標為估值對標、中關聯，避免把可比公司的公告寫成公司自己的指引。',
    sourceId: '9988-capex',
    keywords: ['資本開支', '估值對標', '中關聯'],
  },
  {
    id: 'lane-1211',
    symbol: '1211.HK',
    level: 'lo',
    catalystKicker: '未見對應催化（示例）',
    catalyst: '供應鏈證據不足',
    catalystPct: '關聯不足（示例）',
    path: '供應鏈',
    transmission: '傳導：標示不確定',
    badge: '關聯不足',
    detail: '供應鏈帖文沒有對上的公司公告。路徑以虛線標示，結論是關聯不足、標示不確定。系統拒絕為這條鏈補上因果。',
    sourceId: '1211-search',
    keywords: ['供應鏈', '關聯不足', '不確定'],
  },
  {
    id: 'lane-3690',
    symbol: '3690.HK',
    level: 'noise',
    catalystKicker: '傳導檢查（示例）',
    catalyst: '本地生活隔夜討論',
    catalystPct: '未確認（示例）',
    path: '板塊傳導',
    transmission: '傳導：已核對、未確認',
    badge: '噪音已過濾',
    detail: '板塊傳導檢查已做：同業隔夜有變動，但美團的價格與成交未確認共振。回購帖文另外列為已過濾噪音，不進入結論。',
    sourceId: '3690-peers',
    keywords: ['板塊傳導', '噪音', '本地生活', '成交', '回購'],
  },
];

export function stockByCode(code) {
  return STOCKS.find((s) => s.code === code) || STOCKS[0];
}

export function sourceById(id) {
  for (const stock of STOCKS) {
    if (stock.sources[id]) return { ...stock.sources[id], id, symbol: stock.code };
  }
  return null;
}
