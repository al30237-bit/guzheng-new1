/**
 * 弦上山水 — 精選曲譜庫（含雙手配置、簡譜對應、歌詞導唱）
 * 
 * D大調 21 弦對照（1 弦最高音 D7，21 弦最低音 D3）：
 *   高音區：1=1''(D7), 2=6'(B6), 3=5'(A6), 4=3'(F#6), 5=2'(E6)
 *   中高音：6=1'(D6),  7=6(B5),  8=5(A5),  9=3(F#5),  10=2(E5)
 *   中音區：11=1(D5),  12=6,(B4),13=5,(A4),14=3,(F#4),15=2,(E4)
 *   低音區：16=1,(D4), 17=6,,(B3),18=5,,(A3),19=3,,(F#3),20=2,,(E3), 21=1,,(D3)
 *   （註：綠色弦為 3, 8, 13, 18 -> 皆為 5 / Sol 音，或部分教材以 1 為基準；
 *     在本系統 main.js 中，roots={D:50}，scale=[0,2,4,7,9] ->
 *     n = 20 - i:
 *       i=20 (21弦): n=0 -> 1 (D3)
 *       i=19 (20弦): n=1 -> 2 (E3)
 *       i=18 (19弦): n=2 -> 3 (F#3)
 *       i=17 (18弦): n=3 -> 5 (A3)  <-- 綠弦!
 *       i=16 (17弦): n=4 -> 6 (B3)
 *       i=15 (16弦): n=5 -> 1 (D4)
 *       i=14 (15弦): n=6 -> 2 (E4)
 *       i=13 (14弦): n=7 -> 3 (F#4)
 *       i=12 (13弦): n=8 -> 5 (A4)  <-- 綠弦!
 *       i=11 (12弦): n=9 -> 6 (B4)
 *       i=10 (11弦): n=10-> 1 (D5)
 *       i=9  (10弦): n=11-> 2 (E5)
 *       i=8  (9弦) : n=12-> 3 (F#5)
 *       i=7  (8弦) : n=13-> 5 (A5)  <-- 綠弦!
 *       i=6  (7弦) : n=14-> 6 (B5)
 *       i=5  (6弦) : n=15-> 1 (D6)
 *   ）
 * 
 * 每一個事件 step 格式：
 *   { r: 右手弦號(或陣列), l: 左手弦號(可選), d: 拍數, lyric: '字', line: 第幾句(0起算) }
 */
export const SONGS = {
  jasmine: {
    id: 'jasmine',
    title: '茉莉花',
    subtitle: '江蘇傳統民歌 · 經典五聲入門必練',
    level: '入門 ★★☆',
    bpm: 78,
    key: 'D',
    rangeHint: [7, 18],
    lyricsLines: [
      '好一朵美麗的茉莉花',
      '好一朵美麗的茉莉花',
      '芬芳美麗滿枝椏',
      '又香又白人人誇',
      '讓我來將你摘下',
      '送給別人家',
      '茉莉花呀茉莉花'
    ],
    steps: [
      // 好一朵美麗的茉莉花 (3 3 5 6 1' 1' 6 5 5 6 5)
      { r: 14, l: 19, d: 1, lyric: '好', line: 0 },
      { r: 14, d: 0.5, lyric: '一', line: 0 },
      { r: 13, d: 0.5, lyric: '朵', line: 0 },
      { r: 12, d: 0.5, lyric: '美', line: 0 },
      { r: 11, l: 16, d: 0.5, lyric: '麗', line: 0 },
      { r: 11, d: 0.5, lyric: '的', line: 0 },
      { r: 12, d: 0.5, lyric: '茉', line: 0 },
      { r: 13, l: 18, d: 1, lyric: '莉', line: 0 },
      { r: 12, d: 0.5, lyric: '花', line: 0 },
      { r: 13, d: 1.5, lyric: '～', line: 0 },

      // 好一朵美麗的茉莉花
      { r: 14, l: 19, d: 1, lyric: '好', line: 1 },
      { r: 14, d: 0.5, lyric: '一', line: 1 },
      { r: 13, d: 0.5, lyric: '朵', line: 1 },
      { r: 12, d: 0.5, lyric: '美', line: 1 },
      { r: 11, l: 16, d: 0.5, lyric: '麗', line: 1 },
      { r: 11, d: 0.5, lyric: '的', line: 1 },
      { r: 12, d: 0.5, lyric: '茉', line: 1 },
      { r: 13, l: 18, d: 1, lyric: '莉', line: 1 },
      { r: 12, d: 0.5, lyric: '花', line: 1 },
      { r: 13, d: 1.5, lyric: '～', line: 1 },

      // 芬芳美麗滿枝椏 (5 5 5 3 5 6 6 5)
      { r: 13, l: 18, d: 1, lyric: '芬', line: 2 },
      { r: 13, d: 1, lyric: '芳', line: 2 },
      { r: 13, d: 1, lyric: '美', line: 2 },
      { r: 14, l: 19, d: 0.5, lyric: '麗', line: 2 },
      { r: 13, d: 0.5, lyric: '滿', line: 2 },
      { r: 12, l: 17, d: 1, lyric: '枝', line: 2 },
      { r: 12, d: 1, lyric: '椏', line: 2 },
      { r: 13, l: 18, d: 2, lyric: '～', line: 2 },

      // 又香又白人人誇 (3 2 3 5 3 2 1 1 2 1)
      { r: 14, l: 16, d: 0.5, lyric: '又', line: 3 },
      { r: 15, d: 0.5, lyric: '香', line: 3 },
      { r: 14, d: 0.5, lyric: '又', line: 3 },
      { r: 13, d: 0.5, lyric: '白', line: 3 },
      { r: 14, l: 19, d: 1, lyric: '人', line: 3 },
      { r: 15, d: 1, lyric: '人', line: 3 },
      { r: 16, l: 21, d: 2, lyric: '誇', line: 3 },

      // 讓我來將你摘下 (3 2 1 3 2 3 5 6 5)
      { r: 14, l: 16, d: 1, lyric: '讓', line: 4 },
      { r: 15, d: 0.5, lyric: '我', line: 4 },
      { r: 16, d: 0.5, lyric: '來', line: 4 },
      { r: 14, d: 0.5, lyric: '將', line: 4 },
      { r: 15, d: 0.5, lyric: '你', line: 4 },
      { r: 14, l: 19, d: 1, lyric: '摘', line: 4 },
      { r: 13, l: 18, d: 2, lyric: '下', line: 4 },

      // 送給別人家 (6 1' 6 5 3 2)
      { r: 12, l: 17, d: 1, lyric: '送', line: 5 },
      { r: 11, l: 16, d: 0.5, lyric: '給', line: 5 },
      { r: 12, d: 0.5, lyric: '別', line: 5 },
      { r: 13, l: 18, d: 1, lyric: '人', line: 5 },
      { r: 15, l: 20, d: 2, lyric: '家', line: 5 },

      // 茉莉花呀茉莉花 (3 5 3 2 1 2 1)
      { r: 14, l: 19, d: 0.5, lyric: '茉', line: 6 },
      { r: 13, d: 0.5, lyric: '莉', line: 6 },
      { r: 14, d: 1, lyric: '花', line: 6 },
      { r: 15, d: 1, lyric: '呀', line: 6 },
      { r: 14, l: 19, d: 0.5, lyric: '茉', line: 6 },
      { r: 15, d: 0.5, lyric: '莉', line: 6 },
      { r: 16, l: 21, d: 2.5, lyric: '花', line: 6 }
    ]
  },

  kangding: {
    id: 'kangding',
    title: '康定情歌',
    subtitle: '四川傳統民歌 · 雙手輕快節奏練習',
    level: '初階 ★★☆',
    bpm: 92,
    key: 'D',
    rangeHint: [8, 20],
    lyricsLines: [
      '跑馬溜溜的山上，一朵溜溜的雲喲',
      '端端溜溜的照在，康定溜溜的城喲',
      '月亮彎彎，康定溜溜的城喲'
    ],
    steps: [
      // 跑馬溜溜的山上 (6 1' 6 5 6 5 3)
      { r: 12, l: 17, d: 0.5, lyric: '跑', line: 0 },
      { r: 11, d: 0.5, lyric: '馬', line: 0 },
      { r: 12, d: 0.5, lyric: '溜', line: 0 },
      { r: 13, d: 0.5, lyric: '溜', line: 0 },
      { r: 12, l: 17, d: 0.5, lyric: '的', line: 0 },
      { r: 13, d: 0.5, lyric: '山', line: 0 },
      { r: 14, l: 19, d: 1, lyric: '上', line: 0 },
      // 一朵溜溜的雲喲 (3 5 6 5 3 2 3)
      { r: 14, l: 19, d: 0.5, lyric: '一', line: 0 },
      { r: 13, d: 0.5, lyric: '朵', line: 0 },
      { r: 12, d: 0.5, lyric: '溜', line: 0 },
      { r: 13, d: 0.5, lyric: '溜', line: 0 },
      { r: 14, l: 19, d: 0.5, lyric: '的', line: 0 },
      { r: 15, d: 0.5, lyric: '雲', line: 0 },
      { r: 14, l: 19, d: 1.5, lyric: '喲', line: 0 },

      // 端端溜溜的照在 (6 1' 6 5 6 5 3)
      { r: 12, l: 17, d: 0.5, lyric: '端', line: 1 },
      { r: 11, d: 0.5, lyric: '端', line: 1 },
      { r: 12, d: 0.5, lyric: '溜', line: 1 },
      { r: 13, d: 0.5, lyric: '溜', line: 1 },
      { r: 12, l: 17, d: 0.5, lyric: '的', line: 1 },
      { r: 13, d: 0.5, lyric: '照', line: 1 },
      { r: 14, l: 19, d: 1, lyric: '在', line: 1 },
      // 康定溜溜的城喲 (2 3 5 3 2 1 6,)
      { r: 15, l: 20, d: 0.5, lyric: '康', line: 1 },
      { r: 14, d: 0.5, lyric: '定', line: 1 },
      { r: 13, d: 0.5, lyric: '溜', line: 1 },
      { r: 14, d: 0.5, lyric: '溜', line: 1 },
      { r: 15, l: 20, d: 0.5, lyric: '的', line: 1 },
      { r: 16, d: 0.5, lyric: '城', line: 1 },
      { r: 17, l: 21, d: 1.5, lyric: '喲', line: 1 },

      // 月亮彎彎 (1' 6 5 3)
      { r: 11, l: 16, d: 1, lyric: '月', line: 2 },
      { r: 12, d: 1, lyric: '亮', line: 2 },
      { r: 13, l: 18, d: 1, lyric: '彎', line: 2 },
      { r: 14, d: 1.5, lyric: '彎', line: 2 },
      // 康定溜溜的城喲 (2 3 5 3 2 1 1)
      { r: 15, l: 20, d: 0.5, lyric: '康', line: 2 },
      { r: 14, d: 0.5, lyric: '定', line: 2 },
      { r: 13, d: 0.5, lyric: '溜', line: 2 },
      { r: 14, d: 0.5, lyric: '溜', line: 2 },
      { r: 15, l: 20, d: 0.5, lyric: '的', line: 2 },
      { r: 16, d: 0.5, lyric: '城', line: 2 },
      { r: 16, l: 21, d: 2, lyric: '喲', line: 2 }
    ]
  },

  jingyesi: {
    id: 'jingyesi',
    title: '靜夜思',
    subtitle: '唐·李白古詩吟唱 · 雙手舒緩分解和弦',
    level: '新手 ★☆☆',
    bpm: 72,
    key: 'D',
    rangeHint: [9, 21],
    lyricsLines: [
      '床前明月光',
      '疑是地上霜',
      '舉頭望明月',
      '低頭思故鄉'
    ],
    steps: [
      // 床前明月光 (5 6 1' 6 5)
      { r: 13, l: 18, d: 1, lyric: '床', line: 0 },
      { r: 12, d: 1, lyric: '前', line: 0 },
      { r: 11, l: 16, d: 1, lyric: '明', line: 0 },
      { r: 12, d: 1, lyric: '月', line: 0 },
      { r: 13, l: 18, d: 2, lyric: '光', line: 0 },
      // 疑是地上霜 (3 5 6 5 3)
      { r: 14, l: 19, d: 1, lyric: '疑', line: 1 },
      { r: 13, d: 1, lyric: '是', line: 1 },
      { r: 12, l: 17, d: 1, lyric: '地', line: 1 },
      { r: 13, d: 1, lyric: '上', line: 1 },
      { r: 14, l: 19, d: 2, lyric: '霜', line: 1 },
      // 舉頭望明月 (6 1' 2' 1' 6)
      { r: 12, l: 17, d: 1, lyric: '舉', line: 2 },
      { r: 11, d: 1, lyric: '頭', line: 2 },
      { r: 10, l: 15, d: 1, lyric: '望', line: 2 },
      { r: 11, d: 1, lyric: '明', line: 2 },
      { r: 12, l: 17, d: 2, lyric: '月', line: 2 },
      // 低頭思故鄉 (5 3 2 3 1)
      { r: 13, l: 18, d: 1, lyric: '低', line: 3 },
      { r: 14, d: 1, lyric: '頭', line: 3 },
      { r: 15, l: 20, d: 1, lyric: '思', line: 3 },
      { r: 14, d: 1, lyric: '故', line: 3 },
      { r: 16, l: 21, d: 2.5, lyric: '鄉', line: 3 }
    ]
  },

  twinkle: {
    id: 'twinkle',
    title: '小星星（古箏雙手版）',
    subtitle: '零基礎雙手八度合奏 · 熟悉 1 2 3 5 6 音位',
    level: '零基礎 ★☆☆',
    bpm: 84,
    key: 'D',
    rangeHint: [11, 21],
    lyricsLines: [
      '一閃一閃亮晶晶',
      '滿天都是小星星',
      '掛在天上放光明',
      '好像許多小眼睛'
    ],
    steps: [
      // 一閃一閃亮晶晶 (1 1 5 5 6 6 5)
      { r: 16, l: 21, d: 1, lyric: '一', line: 0 },
      { r: 16, d: 1, lyric: '閃', line: 0 },
      { r: 13, l: 18, d: 1, lyric: '一', line: 0 },
      { r: 13, d: 1, lyric: '閃', line: 0 },
      { r: 12, l: 17, d: 1, lyric: '亮', line: 0 },
      { r: 12, d: 1, lyric: '晶', line: 0 },
      { r: 13, l: 18, d: 2, lyric: '晶', line: 0 },
      // 滿天都是小星星 (5 3 3 2 2 1 - 五聲改編溫潤版)
      { r: 13, l: 18, d: 1, lyric: '滿', line: 1 },
      { r: 14, d: 1, lyric: '天', line: 1 },
      { r: 14, l: 19, d: 1, lyric: '都', line: 1 },
      { r: 15, d: 1, lyric: '是', line: 1 },
      { r: 15, l: 20, d: 1, lyric: '小', line: 1 },
      { r: 14, d: 1, lyric: '星', line: 1 },
      { r: 16, l: 21, d: 2, lyric: '星', line: 1 },
      // 掛在天上放光明 (5 5 3 3 2 2 1)
      { r: 13, l: 18, d: 1, lyric: '掛', line: 2 },
      { r: 13, d: 1, lyric: '在', line: 2 },
      { r: 14, l: 19, d: 1, lyric: '天', line: 2 },
      { r: 14, d: 1, lyric: '上', line: 2 },
      { r: 15, l: 20, d: 1, lyric: '放', line: 2 },
      { r: 15, d: 1, lyric: '光', line: 2 },
      { r: 13, l: 18, d: 2, lyric: '明', line: 2 },
      // 好像許多小眼睛 (1 1 5 5 6 5 1)
      { r: 16, l: 21, d: 1, lyric: '好', line: 3 },
      { r: 16, d: 1, lyric: '像', line: 3 },
      { r: 13, l: 18, d: 1, lyric: '許', line: 3 },
      { r: 13, d: 1, lyric: '多', line: 3 },
      { r: 12, l: 17, d: 1, lyric: '小', line: 3 },
      { r: 13, d: 1, lyric: '眼', line: 3 },
      { r: 16, l: 21, d: 2, lyric: '睛', line: 3 }
    ]
  },

  caiyun: {
    id: 'caiyun',
    title: '彩雲追月（入門節選）',
    subtitle: '嶺南傳統絲竹名曲 · 悠揚切分與雙手輪撥',
    level: '進階 ★★★',
    bpm: 80,
    key: 'D',
    rangeHint: [8, 20],
    lyricsLines: [
      '站在白沙灘，翹首遙望',
      '情思綿綿，何日你才能回還',
      '波濤滾滾，延綿無邊',
      '我的相思淚已乾'
    ],
    steps: [
      // 2 3 5 6 5 | 3 5 3 2 1
      { r: 15, l: 20, d: 0.75, lyric: '站', line: 0 },
      { r: 14, d: 0.25, lyric: '在', line: 0 },
      { r: 13, l: 18, d: 0.5, lyric: '白', line: 0 },
      { r: 12, d: 0.5, lyric: '沙', line: 0 },
      { r: 13, d: 1, lyric: '灘', line: 0 },
      { r: 14, l: 19, d: 0.5, lyric: '翹', line: 0 },
      { r: 13, d: 0.5, lyric: '首', line: 0 },
      { r: 14, d: 0.5, lyric: '遙', line: 0 },
      { r: 15, l: 20, d: 1.5, lyric: '望', line: 0 },

      // 情思綿綿，何日你才能回還
      { r: 16, l: 21, d: 1, lyric: '情', line: 1 },
      { r: 15, d: 0.5, lyric: '思', line: 1 },
      { r: 14, d: 0.5, lyric: '綿', line: 1 },
      { r: 13, l: 18, d: 1.5, lyric: '綿', line: 1 },
      { r: 12, d: 0.5, lyric: '何', line: 1 },
      { r: 11, l: 16, d: 0.5, lyric: '日', line: 1 },
      { r: 12, d: 0.5, lyric: '你', line: 1 },
      { r: 13, d: 0.5, lyric: '才', line: 1 },
      { r: 14, d: 0.5, lyric: '能', line: 1 },
      { r: 15, l: 20, d: 0.5, lyric: '回', line: 1 },
      { r: 16, l: 21, d: 1.5, lyric: '還', line: 1 },

      // 波濤滾滾，延綿無邊
      { r: 11, l: 16, d: 1, lyric: '波', line: 2 },
      { r: 12, d: 0.5, lyric: '濤', line: 2 },
      { r: 11, d: 0.5, lyric: '滾', line: 2 },
      { r: 13, l: 18, d: 1.5, lyric: '滾', line: 2 },
      { r: 12, d: 0.5, lyric: '延', line: 2 },
      { r: 13, d: 0.5, lyric: '綿', line: 2 },
      { r: 14, l: 19, d: 0.5, lyric: '無', line: 2 },
      { r: 15, d: 1.5, lyric: '邊', line: 2 },

      // 我的相思淚已乾
      { r: 14, l: 19, d: 0.5, lyric: '我', line: 3 },
      { r: 13, d: 0.5, lyric: '的', line: 3 },
      { r: 12, l: 17, d: 0.5, lyric: '相', line: 3 },
      { r: 13, d: 0.5, lyric: '思', line: 3 },
      { r: 14, d: 1, lyric: '淚', line: 3 },
      { r: 15, l: 20, d: 0.5, lyric: '已', line: 3 },
      { r: 16, l: 21, d: 2, lyric: '乾', line: 3 }
    ]
  },

  shanshui: {
    id: 'shanshui',
    title: '高山流水（五聲琶音練習）',
    subtitle: '原創雙手上下行琶音 · 感受古箏空靈意境',
    level: '進階 ★★☆',
    bpm: 88,
    key: 'D',
    rangeHint: [6, 21],
    lyricsLines: [
      '清風拂松林，山泉落玉盤',
      '雙手輕輪撥，餘韻繞青山'
    ],
    steps: [
      { r: 16, l: 21, d: 0.5, lyric: '清', line: 0 },
      { r: 15, d: 0.5, lyric: '風', line: 0 },
      { r: 14, d: 0.5, lyric: '拂', line: 0 },
      { r: 13, l: 18, d: 0.5, lyric: '松', line: 0 },
      { r: 12, d: 1, lyric: '林', line: 0 },
      { r: 11, l: 16, d: 0.5, lyric: '山', line: 0 },
      { r: 10, d: 0.5, lyric: '泉', line: 0 },
      { r: 9, d: 0.5, lyric: '落', line: 0 },
      { r: 8, l: 13, d: 0.5, lyric: '玉', line: 0 },
      { r: 6, l: 11, d: 1.5, lyric: '盤', line: 0 },

      { r: 8, l: 13, d: 0.5, lyric: '雙', line: 1 },
      { r: 9, d: 0.5, lyric: '手', line: 1 },
      { r: 10, d: 0.5, lyric: '輕', line: 1 },
      { r: 11, l: 16, d: 0.5, lyric: '輪', line: 1 },
      { r: 12, d: 1, lyric: '撥', line: 1 },
      { r: 13, l: 18, d: 0.5, lyric: '餘', line: 1 },
      { r: 14, d: 0.5, lyric: '韻', line: 1 },
      { r: 15, d: 0.5, lyric: '繞', line: 1 },
      { r: 16, l: 21, d: 0.5, lyric: '青', line: 1 },
      { r: 11, l: 16, d: 2, lyric: '山', line: 1 }
    ]
  }
};

/**
 * 解析使用者自訂練習文字：
 * 支援格式：
 *   弦號,拍數              例如 16,1
 *   右手弦+左手弦,拍數,歌詞 例如 14+19,1,好
 */
export function parseCustomSong(text) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (!lines.length) return null;

  const steps = [];
  const lyricsArr = [];

  for (const line of lines) {
    const parts = line.split(',').map(s => s.trim());
    if (parts.length < 2) return null;

    const strTokens = parts[0].split('+').map(Number);
    if (
      strTokens.length < 1 ||
      strTokens.length > 2 ||
      strTokens.some(n => !Number.isInteger(n) || n < 1 || n > 21)
    ) {
      return null;
    }

    const dur = Number(parts[1]);
    if (!(dur >= 0.25 && dur <= 8)) return null;

    const lyric = parts[2] || '';
    if (lyric) lyricsArr.push(lyric);

    steps.push({
      r: strTokens[0],
      l: strTokens[1] || undefined,
      d: dur,
      lyric,
      line: 0
    });
  }

  return {
    id: 'custom',
    title: '自訂練習曲',
    subtitle: `共 ${steps.length} 個音符`,
    level: '自訂',
    bpm: 80,
    key: 'D',
    rangeHint: [1, 21],
    lyricsLines: lyricsArr.length ? [lyricsArr.join('')] : ['自訂練習進行中…'],
    steps
  };
}
