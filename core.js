(function (root) {
  "use strict";

  // 每次点错按钮给正计时增加 / 从倒计时扣除的秒数
  const ERROR_PENALTY_SECONDS = { easy: 0, normal: 2, hard: 5 };
  const DIFFICULTY_LABEL = { easy: "简单", normal: "标准", hard: "挑战" };
  const THEMES = ["aurora", "neon", "eyecare"];
  // C 大调五声音阶，跨两个八度，用于连击/进度音效
  const PENTATONIC_FREQUENCIES = [
    523.25, 587.33, 659.25, 783.99, 880.0,
    1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0
  ];

  const MATH_OPS = ["add", "sub", "mul", "div", "mixed"];
  const MATH_OP_LABELS = {
    add: "加法",
    sub: "减法",
    mul: "乘法",
    div: "除法",
    mixed: "混合运算"
  };
  const MATH_MAX_NUMBERS = [10, 20, 50, 100, 200];
  const ENGLISH_STYLES = ["match", "en2zh", "zh2en", "img2en"];
  const CHINESE_STYLES = ["match", "hanzi2pinyin", "pinyin2hanzi"];

  // 考级词汇（KET / PET）：词条允许连字符与撇号，首字符必须是字母
  const EXAM_WORD_PATTERN = /^[a-z][a-z'-]{0,19}$/i;
  // 每单元词数：5×5 满格正好覆盖一个单元
  const EXAM_UNIT_SIZE = 25;
  const EXAM_LIST_IDS = ["ket", "pet"];
  // 掌握阶段 -> 下次复习间隔（天）；阶段 1 当天即可复习，阶段 5 为保持性复习
  const VOCAB_STAGE_INTERVAL_DAYS = { 1: 0, 2: 1, 3: 3, 4: 7, 5: 15 };
  const DAY_MS = 86400000;

  function normalizeEnglishStyle(value) {
    return ENGLISH_STYLES.includes(value) ? value : "match";
  }

  function isIconVisual(value) {
    return typeof value === "string"
      && value.length > 0
      && value.length <= 24
      && /\p{Extended_Pictographic}/u.test(value)
      && !/[\p{L}\p{N}㐀-鿿]/u.test(value);
  }

  function normalizeChineseStyle(value) {
    return CHINESE_STYLES.includes(value) ? value : "match";
  }

  const TONE_MARK_TABLE = {
    1: { a: "ā", o: "ō", e: "ē", i: "ī", u: "ū", "ü": "ǖ" },
    2: { a: "á", o: "ó", e: "é", i: "í", u: "ú", "ü": "ǘ" },
    3: { a: "ǎ", o: "ǒ", e: "ě", i: "ǐ", u: "ǔ", "ü": "ǚ" },
    4: { a: "à", o: "ò", e: "è", i: "ì", u: "ù", "ü": "ǜ" }
  };
  // 普通话音节拼写，参照 GF 0025—2021 第 4 节。
  const PINYIN_SYLLABLES = new Set(`
    a ai an ang ao e ei en eng er ê o ou m n ng
    ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
    pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu
    ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
    fa fan fang fei fen feng fo fou fu
    da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo
    ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo
    na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nuo nü nüe
    la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lü lüe
    ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo
    ka kai kan kang kao ke ken keng kong kou ku kua kuai kuan kuang kui kun kuo
    ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo
    ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
    qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
    xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun
    zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo
    cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo
    sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo
    ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo
    za zai zan zang zao ze zei zen zeng zi zong zou zu zuan zui zun zuo
    ca cai can cang cao ce cen ceng ci cong cou cu cuan cui cun cuo
    sa sai san sang sao se sen seng si song sou su suan sui sun suo
    ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun
    wa wai wan wang wei wen weng wo wu
  `.trim().split(/\s+/));
  const CONTEXT_REQUIRED = new Set("行转龟钥长重乐好还都觉着得了数只朝");

  function applyToneMark(syllable, tone) {
    const marks = TONE_MARK_TABLE[tone];
    if (!marks) return "";
    let index = -1;
    if (syllable.includes("a")) index = syllable.indexOf("a");
    else if (syllable.includes("o")) index = syllable.indexOf("o");
    else if (syllable.includes("e")) index = syllable.indexOf("e");
    else if (syllable.includes("iu")) index = syllable.indexOf("iu") + 1;
    else if (syllable.includes("ui")) index = syllable.indexOf("ui") + 1;
    else if (syllable.includes("ü")) index = syllable.indexOf("ü");
    else if (syllable.includes("i")) index = syllable.indexOf("i");
    else if (syllable.includes("u")) index = syllable.indexOf("u");
    else if (syllable === "ê" || /^[mn]g?$/.test(syllable)) {
      return (syllable[0] + ["", "\u0304", "\u0301", "\u030c", "\u0300"][tone] + syllable.slice(1)).normalize("NFC");
    } else return "";
    const marked = marks[syllable[index]];
    if (!marked) return "";
    return syllable.slice(0, index) + marked + syllable.slice(index + 1);
  }

  // 数字声调 -> 标准带调拼音；多音节用空格分隔
  function formatTonePinyin(raw) {
    let text = String(raw ?? "").trim().toLowerCase().normalize("NFC");
    if (!text) return "";
    text = text.replace(/u:/g, "ü").replace(/v/g, "ü");
    const syllables = text.split(/\s+/).filter(Boolean);
    if (!syllables.length) return "";
    const result = [];
    for (const original of syllables) {
      const digitMatch = original.match(/([1-5])$/);
      const tone = digitMatch ? Number(digitMatch[1]) : 0;
      const syllable = digitMatch ? original.slice(0, -1) : original;
      const base = syllable.normalize("NFD").replace(/[\u0300\u0301\u0304\u030c]/g, "").normalize("NFC");
      if (!PINYIN_SYLLABLES.has(base)) return "";
      if (base !== syllable) {
        if (digitMatch || ![1, 2, 3, 4].some(mark => applyToneMark(base, mark) === syllable)) return "";
        result.push(syllable);
        continue;
      }
      if (tone >= 1 && tone <= 4) {
        const marked = applyToneMark(syllable, tone);
        if (!marked) return "";
        result.push(marked);
      } else {
        result.push(syllable);
      }
    }
    return result.join(" ");
  }
  const MATH_PRESETS = [
    {
      id: "grade12",
      label: "1–2 年级",
      config: { ops: ["add", "sub"], maxNumber: 20, allowParentheses: false, allowDecimal: false }
    },
    {
      id: "grade23",
      label: "2–3 年级",
      config: { ops: ["add", "sub", "mul"], maxNumber: 100, allowParentheses: false, allowDecimal: false }
    },
    {
      id: "grade34",
      label: "3–4 年级",
      config: { ops: ["add", "sub", "mul", "div", "mixed"], maxNumber: 100, allowParentheses: false, allowDecimal: false }
    },
    {
      id: "grade46",
      label: "4–6 年级",
      config: { ops: ["add", "sub", "mul", "div", "mixed"], maxNumber: 200, allowParentheses: true, allowDecimal: true }
    }
  ];

  function normalizeMathConfig(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    const mode = source.mode === "custom" ? "custom" : "default";
    const ops = Array.isArray(source.ops)
      ? [...new Set(source.ops.filter(op => MATH_OPS.includes(op)))]
      : [];
    if (!ops.length) ops.push("add", "sub");
    const maxNumber = MATH_MAX_NUMBERS.includes(Number(source.maxNumber)) ? Number(source.maxNumber) : 100;
    return {
      mode,
      ops,
      maxNumber,
      allowParentheses: source.allowParentheses === true,
      allowDecimal: source.allowDecimal === true
    };
  }

  // 考级词汇自定义配置：unitTo 为 0 表示到最后一个单元
  function normalizeEnglishConfig(raw, unitCount = 0) {
    const source = raw && typeof raw === "object" ? raw : {};
    const mode = source.mode === "exam" ? "exam" : "default";
    const list = source.list === "pet" ? "pet" : "ket";
    const maxUnit = Number.isFinite(unitCount) && unitCount >= 1 ? Math.floor(unitCount) : 0;
    const parseUnit = (value, fallback) => {
      const num = Math.floor(Number(value));
      return Number.isFinite(num) && num >= 1 ? num : fallback;
    };
    let unitFrom = parseUnit(source.unitFrom, 1);
    let unitTo = Math.floor(Number(source.unitTo));
    if (!Number.isFinite(unitTo) || unitTo < 0) unitTo = 0;
    if (maxUnit > 0) {
      unitFrom = Math.min(unitFrom, maxUnit);
      if (unitTo !== 0) unitTo = Math.min(Math.max(unitTo, unitFrom), maxUnit);
    } else if (unitTo !== 0 && unitTo < unitFrom) {
      unitTo = unitFrom;
    }
    const review = source.review === undefined ? true : source.review === true;
    return { mode, list, unitFrom, unitTo, review };
  }

  // 按固定大小切分单元，单元编号从 1 开始
  function splitExamUnits(entries, unitSize = EXAM_UNIT_SIZE) {
    const size = Math.max(1, Math.floor(Number(unitSize)) || EXAM_UNIT_SIZE);
    const list = Array.isArray(entries) ? entries : [];
    const units = [];
    for (let index = 0; index < list.length; index += size) {
      units.push(list.slice(index, index + size));
    }
    return units;
  }

  // 合并考级词表：选 PET 时先 KET 后 PET 新增词，单元编号连续
  function mergeExamLevelTables(levels, listId = "ket") {
    const tables = (Array.isArray(levels) ? levels : []).filter(
      table => table && typeof table === "object" && Array.isArray(table.words)
    );
    const byId = new Map(tables.map(table => [String(table.id), table]));
    const ordered = listId === "pet" ? ["ket", "pet"] : [listId];
    const merged = [];
    ordered.forEach(id => {
      const table = byId.get(id);
      if (!table) return;
      table.words.forEach(entry => merged.push(entry));
    });
    return merged;
  }

  // 取出单元区间内的词表；unitTo 为 0 表示到最后一个单元
  function getExamScope(levels, options = {}) {
    const unitSize = Math.max(1, Math.floor(Number(options.unitSize)) || EXAM_UNIT_SIZE);
    const merged = mergeExamLevelTables(levels, options.list).map(normalizeEnglishEntry).filter(Boolean);
    const unitCount = Math.max(1, Math.ceil(merged.length / unitSize));
    const config = normalizeEnglishConfig(options, unitCount);
    const start = (config.unitFrom - 1) * unitSize;
    const end = config.unitTo === 0 ? merged.length : config.unitTo * unitSize;
    return {
      list: config.list,
      unitCount,
      unitFrom: config.unitFrom,
      unitTo: config.unitTo === 0 ? unitCount : config.unitTo,
      entries: merged.slice(start, end),
      allEntries: merged
    };
  }

  // 计算考级词汇掌握率（0-1）及是否已掌握任意完整单元（含 KET 末尾独立单元）
  function computeExamMastery(levels, progress, unitSize = EXAM_UNIT_SIZE) {
    const vocab = normalizeVocabProgress(progress);
    const tables = new Map(
      (Array.isArray(levels) ? levels : [])
        .filter(table => table && typeof table === "object" && Array.isArray(table.words))
        .map(table => [String(table.id), table.words])
    );
    const ketWords = tables.get("ket") || [];
    const petWords = tables.get("pet") || [];
    const allWords = [...ketWords, ...petWords];
    const isMastered = entry => {
      const record = vocab.words[entry.word];
      return Boolean(record && record.s >= 5);
    };
    const rate = words => (words.length ? words.filter(isMastered).length / words.length : 0);
    const hasCompletedUnit = words => splitExamUnits(words, unitSize).some(
      unit => unit.length > 0 && unit.every(isMastered)
    );
    return {
      ket: rate(ketWords),
      pet: rate(allWords),
      hasMasteredUnit: hasCompletedUnit(ketWords) || hasCompletedUnit(allWords)
    };
  }

  // 词汇进度：s 阶段(0-5)、c/w 累计答对/答错、t 最近一次作答时间
  function normalizeVocabProgress(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    const words = {};
    const srcWords = source.words && typeof source.words === "object" ? source.words : {};
    Object.keys(srcWords).forEach(key => {
      const word = String(key).trim().toLowerCase();
      if (!EXAM_WORD_PATTERN.test(word)) return;
      const entry = srcWords[key] && typeof srcWords[key] === "object" ? srcWords[key] : {};
      const stage = Math.max(0, Math.min(5, Math.floor(Number(entry.s) || 0)));
      const correct = Math.max(0, Math.floor(Number(entry.c) || 0));
      const wrong = Math.max(0, Math.floor(Number(entry.w) || 0));
      const time = Number(entry.t);
      words[word] = {
        s: stage,
        c: correct,
        w: wrong,
        t: Number.isFinite(time) && time > 0 ? Math.floor(time) : 0
      };
    });
    return { version: 1, words };
  }

  // 计算某条记录的到期时间戳；未学（s=0）不算到期
  function vocabWordDueAt(record) {
    if (!record) return Infinity;
    const intervalDays = VOCAB_STAGE_INTERVAL_DAYS[record.s];
    if (typeof intervalDays !== "number") return Infinity;
    const last = Number.isFinite(record.t) ? record.t : 0;
    return last + intervalDays * DAY_MS;
  }

  // 记录一个词的作答结果：
  // - promote：到期/新词，答对阶段 +1（最高 5），答错回到 1
  // - fill：未到期填充词，答对不升阶，答错回到 1
  // - record：仅记录出现过（如找相同词），不改变阶段
  function applyVocabResult(progress, word, { correct = false, effect = "promote" } = {}, now = Date.now()) {
    const base = normalizeVocabProgress(progress);
    const key = String(word ?? "").trim().toLowerCase();
    if (!EXAM_WORD_PATTERN.test(key)) return base;
    const existing = base.words[key] || { s: 0, c: 0, w: 0, t: 0 };
    let stage = existing.s;
    if (effect !== "record") {
      if (!correct) {
        stage = 1;
      } else if (effect === "promote" && stage < 5) {
        stage += 1;
      }
    }
    return {
      version: 1,
      words: {
        ...base.words,
        [key]: {
          s: stage,
          c: existing.c + (correct ? 1 : 0),
          w: existing.w + (correct ? 0 : 1),
          t: Number.isFinite(now) && now > 0 ? Math.floor(now) : existing.t
        }
      }
    };
  }

  // 考级模式智能选词：优先到期复习词，再按单元顺序取新词（有上限），不足时用未到期词填充
  // 返回带 role（due/new/fill）的词条数组；范围内有效词不足时允许重复铺满格子
  function selectExamWords(scope, progress, options = {}) {
    const {
      count = 25,
      review = true,
      rng = Math.random,
      now = Date.now(),
      requireTranslation = false,
      requireVisual = false
    } = options;
    const vocab = normalizeVocabProgress(progress);
    const total = Math.max(1, Math.floor(Number(count)) || 1);

    const seenWord = new Set();
    const candidates = [];
    (Array.isArray(scope) ? scope : []).forEach(raw => {
      const entry = normalizeEnglishEntry(raw);
      if (!entry || seenWord.has(entry.word)) return;
      if (requireTranslation && !entry.zh) return;
      if (requireVisual && !englishVisualKey(entry)) return;
      seenWord.add(entry.word);
      candidates.push(entry);
    });

    const recordOf = word => vocab.words[word];
    const seenCount = entry => {
      const record = recordOf(entry.word);
      return record ? record.c + record.w : 0;
    };

    const due = [];
    const fresh = [];
    const learning = [];
    candidates.forEach(entry => {
      const record = recordOf(entry.word);
      if (!record || record.s < 1) {
        fresh.push(entry);
      } else if (vocabWordDueAt(record) <= now) {
        due.push(entry);
      } else {
        learning.push(entry);
      }
    });
    // 到期词按最久未复习优先（最近作答时间最早）
    due.sort((a, b) => (recordOf(a.word).t || 0) - (recordOf(b.word).t || 0));

    const usedZh = new Set();
    const usedVisual = new Set();
    const taken = new Set();
    const picked = [];
    const take = (pool, limit) => {
      let added = 0;
      for (const entry of pool) {
        if (picked.length >= total) break;
        if (limit !== null && added >= limit) break;
        if (taken.has(entry.word)) continue;
        if (requireTranslation && usedZh.has(entry.zh)) continue;
        const visualKey = englishVisualKey(entry);
        if (requireVisual && usedVisual.has(visualKey)) continue;
        taken.add(entry.word);
        if (requireTranslation) usedZh.add(entry.zh);
        if (requireVisual) usedVisual.add(visualKey);
        picked.push(entry);
        added += 1;
      }
    };

    if (review) {
      const newCap = Math.ceil(total * 0.4);
      take(due, null);
      take(fresh, newCap);
      take(learning, null);
      // 到期/复习词不足以铺满时放宽新词上限，避免用重复填充
      if (picked.length < total) take(fresh, null);
    } else {
      // 关闭智能复习：按出现次数最少轮换（次数相同按单元顺序）
      const rotation = candidates.slice().sort((a, b) => seenCount(a) - seenCount(b));
      take(rotation, null);
    }

    // 范围内有效词不足一格数量时允许重复，保证格子数量完整
    let repeatIndex = 0;
    while (picked.length > 0 && picked.length < total) {
      picked.push(picked[repeatIndex % picked.length]);
      repeatIndex += 1;
    }

    return shuffle(picked, rng).map(entry => {
      let role = "fill";
      if (due.includes(entry)) role = "due";
      else if (fresh.includes(entry)) role = "new";
      return { ...entry, role };
    });
  }

  function normalizeTheme(saved) {
    const source = saved && typeof saved === "object" ? saved : {};
    if (THEMES.includes(source.theme)) return source.theme;
    return source.eyeCare === true ? "eyecare" : "aurora";
  }

  function noteFrequencyForProgress(index, total) {
    if (!Number.isFinite(index) || !Number.isFinite(total) || total <= 1) {
      return PENTATONIC_FREQUENCIES[0];
    }
    const ratio = Math.min(1, Math.max(0, index / (total - 1)));
    const step = Math.round(ratio * (PENTATONIC_FREQUENCIES.length - 1));
    return PENTATONIC_FREQUENCIES[step];
  }

  function clampCountdownSeconds(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return 60;
    return Math.min(300, Math.max(10, Math.round(num)));
  }

  function flattenWordBank(entry) {
    if (!entry) return [];
    const values = Array.isArray(entry) ? entry : Object.values(entry).flat();
    return values.map(value => String(value).trim()).filter(Boolean);
  }

  function mergeWordPool(builtinEntry, customWords = []) {
    const builtin = flattenWordBank(builtinEntry);
    const custom = Array.isArray(customWords) ? customWords : [];
    return [...new Set([...builtin, ...custom])];
  }

  function parseCustomWords(text, language) {
    const pattern = language === "english" ? /^[a-z]{1,20}$/i : /^[㐀-鿿]{1,4}$/u;
    const seen = new Set();
    const words = [];
    String(text || "").split(/[\s,，、;；]+/).forEach(raw => {
      const item = raw.trim();
      if (!item) return;
      const normalized = language === "english" ? item.toLowerCase() : item;
      if (!pattern.test(normalized) || seen.has(normalized)) return;
      seen.add(normalized);
      words.push(normalized);
    });
    return words;
  }

  function normalizeEnglishEntry(item) {
    let word = "";
    let zh = "";
    let icon = "";
    let svgKey = "";
    let image = "";
    if (typeof item === "string") {
      word = item.trim().toLowerCase();
    } else if (item && typeof item === "object") {
      word = String(item.word ?? "").trim().toLowerCase();
      zh = String(item.zh ?? "").trim();
      icon = String(item.icon ?? "").trim();
      svgKey = String(item.svgKey ?? "").trim();
      image = String(item.image ?? "").trim();
    } else {
      return null;
    }
    if (!EXAM_WORD_PATTERN.test(word)) return null;
    if (zh && !/^(?=.*[㐀-鿿])[㐀-鿿A-Za-z0-9]{1,6}$/u.test(zh)) return null;
    if (icon && !isIconVisual(icon)) return null;
    if (svgKey && !/^[a-z0-9_-]{1,40}$/.test(svgKey)) return null;
    if (image && image.length > 200) return null;
    const entry = { word, zh };
    if (icon) entry.icon = icon;
    if (svgKey) entry.svgKey = svgKey;
    if (image) entry.image = image;
    return entry;
  }

  function englishVisualKey(entry) {
    if (!entry) return "";
    if (entry.image) return `image:${entry.image}`;
    if (entry.svgKey) return `svg:${entry.svgKey}`;
    if (entry.icon) return `icon:${entry.icon}`;
    return "";
  }

  function flattenEnglishEntrySource(entry) {
    if (!entry) return [];
    const values = Array.isArray(entry) ? entry : Object.values(entry).flat();
    return values.map(normalizeEnglishEntry).filter(Boolean);
  }

  // 解析家长自定义英文：兼容纯单词、word=中文、word 中文，以及 word=中文|emoji / word emoji
  function parseCustomEnglishEntries(text) {
    const map = new Map();
    String(text || "").split(/[\n,，、;；]+/).forEach(chunk => {
      const entry = chunk.trim();
      if (!entry) return;
      const match = entry.match(/^([a-z][a-z'-]{0,19})\s*(?:[=:：]\s*|\s+)?(.*)$/i);
      if (!match) return;
      const word = match[1].toLowerCase();
      const rest = match[2].trim();
      let zh = "";
      let icon = "";
      if (rest) {
        if (rest.includes("|")) {
          const [left, ...iconParts] = rest.split("|");
          const zhText = left.trim();
          const iconText = iconParts.join("|").trim();
          if (zhText) {
            if (!/^(?=.*[㐀-鿿])[㐀-鿿A-Za-z0-9]{1,6}$/u.test(zhText)) return;
            zh = zhText;
          }
          if (iconText) {
            if (!isIconVisual(iconText)) return;
            icon = iconText;
          }
        } else if (/^(?=.*[㐀-鿿])[㐀-鿿A-Za-z0-9]{1,6}$/u.test(rest)) {
          zh = rest;
        } else if (isIconVisual(rest)) {
          icon = rest;
        } else {
          return;
        }
      }
      const existing = map.get(word) || { word, zh: "", icon: "" };
      const merged = {
        word,
        zh: zh || existing.zh || "",
        icon: icon || existing.icon || ""
      };
      const normalized = { word: merged.word, zh: merged.zh };
      if (merged.icon) normalized.icon = merged.icon;
      map.set(word, normalized);
    });
    return [...map.values()];
  }

  function mergeEnglishEntries(builtinEntry, customEntries = [], options = {}) {
    const requireTranslation = options.requireTranslation === true;
    const requireVisual = options.requireVisual === true;
    const byWord = new Map();
    flattenEnglishEntrySource(builtinEntry).forEach(entry => {
      if (!byWord.has(entry.word)) byWord.set(entry.word, entry);
    });
    (Array.isArray(customEntries) ? customEntries : []).forEach(raw => {
      const entry = normalizeEnglishEntry(raw);
      if (!entry) return;
      // 自定义词条按单词整体覆盖内置词条（不写翻译/图标即从相应模式中排除）
      byWord.set(entry.word, entry);
    });

    let entries = [...byWord.values()];
    if (requireTranslation) {
      const seenZh = new Set();
      entries = entries.filter(entry => {
        if (!entry.zh || seenZh.has(entry.zh)) return false;
        seenZh.add(entry.zh);
        return true;
      });
    }
    if (requireVisual) {
      const seenVisual = new Set();
      entries = entries.filter(entry => {
        const key = englishVisualKey(entry);
        if (!key || seenVisual.has(key)) return false;
        seenVisual.add(key);
        return true;
      });
    }
    return entries;
  }

  function normalizeChineseEntry(item) {
    let text = "";
    let pinyin = "";
    if (typeof item === "string") {
      text = item.trim();
    } else if (item && typeof item === "object") {
      text = String(item.text ?? "").trim();
      pinyin = String(item.pinyin ?? "").trim();
    } else {
      return null;
    }
    if (!/^[㐀-鿿]{1,4}$/u.test(text)) return null;
    if (pinyin) {
      pinyin = formatTonePinyin(pinyin);
      if (!pinyin || pinyin.split(" ").length !== text.length) return null;
    }
    return { text, pinyin };
  }

  function flattenChineseEntrySource(entry) {
    if (!entry) return [];
    const values = Array.isArray(entry) ? entry : Object.values(entry).flat();
    return values.map(normalizeChineseEntry).filter(Boolean);
  }

  // 解析家长自定义汉字：兼容纯汉字，以及 狮=shī / 绿=lv4 / 大熊猫 da4 xiong2 mao1
  function parseCustomChineseEntries(text) {
    const map = new Map();
    const addEntry = (hanzi, pinyin) => {
      const entry = normalizeChineseEntry({ text: hanzi, pinyin });
      if (entry && (!map.has(hanzi) || entry.pinyin)) map.set(hanzi, entry);
    };
    String(text || "").split(/[\n,，、;；]+/).forEach(chunk => {
      const entry = chunk.trim();
      if (!entry) return;
      const match = entry.match(/^([㐀-鿿]{1,4})\s*(?:[=:：]\s*|\s+)?(.*)$/u);
      if (!match) return;
      const hanzi = match[1];
      const rest = match[2].trim();
      if (!rest) {
        addEntry(hanzi, "");
        return;
      }
      // 兼容旧写法：空格分隔的多个无拼音汉字
      if (/^[㐀-鿿\s]+$/u.test(rest)) {
        [hanzi, ...rest.split(/\s+/).filter(Boolean)].forEach(part => {
          if (/^[㐀-鿿]{1,4}$/u.test(part)) addEntry(part, "");
        });
        return;
      }
      addEntry(hanzi, rest);
    });
    return [...map.values()];
  }

  function mergeChineseEntries(builtinEntry, customEntries = [], options = {}) {
    const requirePinyin = options.requirePinyin === true;
    const byText = new Map();
    flattenChineseEntrySource(builtinEntry).forEach(entry => {
      if (!byText.has(entry.text)) byText.set(entry.text, entry);
    });
    (Array.isArray(customEntries) ? customEntries : []).forEach(raw => {
      const entry = normalizeChineseEntry(raw);
      if (!entry) return;
      // 自定义项按汉字整体覆盖内置项：不写拼音即从拼音模式中排除
      byText.set(entry.text, entry);
    });

    const entries = [...byText.values()];
    return requirePinyin ? entries.filter(isChinesePinyinQuestion) : entries;
  }

  function isChinesePinyinQuestion(entry) {
    return Boolean(entry.pinyin) && !CONTEXT_REQUIRED.has(entry.text);
  }

  function shuffle(array, rng = Math.random) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function randomSample(array, count, rng = Math.random) {
    const copy = [...array];
    const result = [];
    while (result.length < count) {
      if (!copy.length) {
        // 样本不足时允许重复，保证格子数量完整
        if (!array.length) break;
        result.push(array[Math.floor(rng() * array.length)]);
        continue;
      }
      const index = Math.floor(rng() * copy.length);
      result.push(copy.splice(index, 1)[0]);
    }
    return result;
  }

  function randomInt(min, max, rng = Math.random) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  function pickRandom(items, rng = Math.random) {
    return items[Math.floor(rng() * items.length)];
  }

  function generateSequence({
    mode,
    size,
    difficulty = "normal",
    letterCase = "upper",
    englishPool = [],
    chinesePool = [],
    rng = Math.random
  }) {
    const total = size * size;
    if (mode === "math") {
      // 目标顺序随机，避免玩家不计算、直接按 1→N 顺序点击
      return shuffle(Array.from({ length: total }, (_, i) => i + 1), rng);
    }
    if (mode === "number") {
      const ascending = Array.from({ length: total }, (_, i) => i + 1);
      // 挑战难度改为从大到小点击
      return difficulty === "hard" ? ascending.reverse() : ascending;
    }
    if (mode === "english") {
      if (difficulty === "easy") {
        const letters = Array.from({ length: total }, (_, i) => String.fromCharCode(65 + i));
        return letters.map(letter => (letterCase === "upper" ? letter : letter.toLowerCase()));
      }
      const words = randomSample(englishPool, total, rng);
      return words.map(word => (letterCase === "upper" ? word.toUpperCase() : word.toLowerCase()));
    }
    return randomSample(chinesePool, total, rng);
  }

  // 根据家长自定义规则为某个目标数字生成算式
  function customMathExpressionFor(value, config, rng = Math.random) {
    const { maxNumber, ops } = config;
    if (!Number.isInteger(value) || value < 1 || value > maxNumber) return null;

    const addition = () => {
      if (value < 2) return null;
      const a = randomInt(1, value - 1, rng);
      return `${a} + ${value - a}`;
    };

    const subtraction = () => {
      const maxB = maxNumber - value;
      if (maxB < 1) return null;
      const cap = Math.max(1, Math.min(maxB, Math.max(5, Math.floor(maxNumber / 2))));
      const b = randomInt(1, cap, rng);
      return `${value + b} - ${b}`;
    };

    const multiplication = () => {
      const factorMax = maxNumber >= 100 ? 12 : 9;
      const pairs = [];
      for (let a = 2; a <= factorMax; a++) {
        const b = value / a;
        if (Number.isInteger(b) && b >= 2 && b <= factorMax) pairs.push([a, b]);
      }
      if (!pairs.length) return null;
      const [a, b] = pickRandom(pairs, rng);
      return `${a} × ${b}`;
    };

    const division = () => {
      const maxDivisor = Math.min(9, Math.floor(maxNumber / value));
      if (maxDivisor < 2) return null;
      const b = randomInt(2, maxDivisor, rng);
      return `${value * b} ÷ ${b}`;
    };

    const productPlus = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        for (let b = 2; b <= 9; b++) {
          const product = a * b;
          const c = value - product;
          if (c >= 1 && c <= 9 && product <= maxNumber) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × ${b} + ${c}`;
    };

    const productMinus = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        for (let b = 2; b <= 9; b++) {
          const product = a * b;
          const c = product - value;
          if (c >= 1 && c <= 9 && product <= maxNumber) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × ${b} - ${c}`;
    };

    const addSubChain = () => {
      const options = [];
      const cap = Math.min(9, maxNumber - 1);
      for (let b = 1; b <= cap; b++) {
        for (let c = 1; c <= cap; c++) {
          const a = value - b + c;
          if (a >= 1 && a <= maxNumber && a + b <= maxNumber) {
            options.push([a, b, c]);
          }
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} + ${b} - ${c}`;
    };

    const productGroup = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        if (value % a !== 0) continue;
        const sum = value / a;
        if (sum > maxNumber) continue;
        for (let b = 1; b < sum; b++) {
          const c = sum - b;
          if (b <= maxNumber && c <= maxNumber) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × （${b} + ${c}）`;
    };

    const sumDivided = () => {
      const options = [];
      for (let c = 2; c <= 9; c++) {
        const sum = value * c;
        if (sum > maxNumber) continue;
        for (let a = 1; a < sum; a++) {
          const b = sum - a;
          if (a <= maxNumber && b <= maxNumber) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `（${a} + ${b}）÷ ${c}`;
    };

    const decimalAdd = () => {
      if (value < 2) return null;
      const d = randomInt(1, 9, rng);
      const aInt = randomInt(0, value - 2, rng);
      const bInt = value - 1 - aInt;
      return `${aInt}.${d} + ${bInt}.${10 - d}`;
    };

    const decimalSub = () => {
      if (value >= maxNumber) return null;
      const maxBInt = Math.min(9, maxNumber - value - 1);
      const bInt = randomInt(0, maxBInt, rng);
      const d = randomInt(1, 9, rng);
      return `${value + bInt}.${d} - ${bInt}.${d}`;
    };

    const candidates = [];
    if (ops.includes("add")) candidates.push(addition);
    if (ops.includes("sub")) candidates.push(subtraction);
    if (ops.includes("mul")) candidates.push(multiplication);
    if (ops.includes("div")) candidates.push(division);
    if (ops.includes("mixed")) {
      candidates.push(productPlus, productMinus, addSubChain);
      if (config.allowParentheses === true) {
        candidates.push(productGroup, sumDivided);
      }
    }
    if (config.allowDecimal === true) {
      if (ops.includes("add")) candidates.push(decimalAdd);
      if (ops.includes("sub")) candidates.push(decimalSub);
    }

    for (const builder of shuffle(candidates, rng)) {
      const expression = builder();
      if (expression) return expression;
    }
    return null;
  }

  // 为某个目标数字生成一道结果等于它的算式
  function mathExpressionFor(value, difficulty = "normal", rng = Math.random, mathConfig = null) {
    if (mathConfig && mathConfig.mode === "custom") {
      return customMathExpressionFor(value, normalizeMathConfig(mathConfig), rng);
    }
    const addition = () => {
      if (value < 2) return null;
      let a;
      if (difficulty === "easy") {
        if (value <= 10) a = randomInt(1, value - 1, rng);
        else if (value <= 20) a = randomInt(10, value - 1, rng);
        else a = 20;
      } else if (difficulty === "normal") {
        const minA = Math.max(1, value - 20);
        a = randomInt(minA, Math.min(20, value - 1), rng);
      } else {
        a = randomInt(1, Math.min(40, value - 1), rng);
      }
      return `${a} + ${value - a}`;
    };

    const subtraction = () => {
      const maxOffset = difficulty === "easy" ? 5 : difficulty === "hard" ? 25 : 12;
      const b = randomInt(1, maxOffset, rng);
      return `${value + b} - ${b}`;
    };

    const multiplication = () => {
      const pairs = [];
      for (let a = 2; a <= 9; a++) {
        const b = value / a;
        if (Number.isInteger(b) && b >= 2 && b <= 9) pairs.push([a, b]);
      }
      if (!pairs.length) return null;
      const [a, b] = pickRandom(pairs, rng);
      return `${a} × ${b}`;
    };

    const division = () => {
      const b = randomInt(2, 4, rng);
      return `${value * b} ÷ ${b}`;
    };

    const productPlus = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        for (let b = 2; b <= 9; b++) {
          const c = value - a * b;
          if (c >= 1 && c <= 9) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × ${b} + ${c}`;
    };

    const productMinus = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        for (let b = 2; b <= 9; b++) {
          const c = a * b - value;
          if (c >= 1 && c <= 9) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × ${b} - ${c}`;
    };

    const productGroup = () => {
      const options = [];
      for (let a = 2; a <= 5; a++) {
        if (value % a !== 0) continue;
        const sum = value / a;
        for (let b = 1; b < sum; b++) {
          const c = sum - b;
          if (b <= 9 && c >= 1 && c <= 9) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × （${b} + ${c}）`;
    };

    const sumDivided = () => {
      const options = [];
      for (let c = 2; c <= 4; c++) {
        const sum = value * c;
        for (let a = 1; a < sum; a++) {
          const b = sum - a;
          if (a <= 30 && b >= 1 && b <= 30) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `（${a} + ${b}）÷ ${c}`;
    };

    const candidates = difficulty === "easy"
      ? [addition, subtraction]
      : difficulty === "normal"
        ? [addition, subtraction, multiplication]
        : [addition, subtraction, multiplication, division, productPlus, productMinus, productGroup, sumDivided];

    for (const builder of shuffle(candidates, rng)) {
      const expression = builder();
      if (expression) return expression;
    }
    return String(value);
  }

  function buildTargetLabels(sequence, mode, difficulty = "normal", rng = Math.random, mathConfig = null) {
    if (mode !== "math") {
      return sequence.map(value => String(value));
    }
    return sequence.map(value => {
      const expression = mathExpressionFor(value, difficulty, rng, mathConfig);
      return expression === null ? null : `${expression} = ?`;
    });
  }

  function generateMathRound({ size, difficulty, mathConfig, rng = Math.random }) {
    const config = normalizeMathConfig(mathConfig);
    if (config.mode !== "custom") {
      const sequence = generateSequence({ mode: "math", size, difficulty, rng });
      return { sequence, targetLabels: buildTargetLabels(sequence, "math", difficulty, rng) };
    }

    // 优先选较小的整数答案，必要时在设置范围内补足。
    const questions = [];
    for (let value = 1; value <= config.maxNumber && questions.length < size * size; value++) {
      const expression = customMathExpressionFor(value, config, rng);
      if (expression !== null) questions.push({ value, label: `${expression} = ?` });
    }
    const shuffled = shuffle(questions, rng);
    return {
      sequence: shuffled.map(question => question.value),
      targetLabels: shuffled.map(question => question.label)
    };
  }

  function generateEnglishRound({
    size,
    difficulty = "normal",
    letterCase = "upper",
    englishStyle = "match",
    entries = [],
    pickedEntries = null,
    rng = Math.random
  } = {}) {
    const style = normalizeEnglishStyle(englishStyle);
    const total = size * size;
    const normalized = (Array.isArray(entries) ? entries : [])
      .map(normalizeEnglishEntry)
      .filter(Boolean);
    const applyCase = word => (letterCase === "upper" ? word.toUpperCase() : word.toLowerCase());
    // 考级模式：调用方已按掌握度选好词，直接使用，不再随机抽样
    const preset = Array.isArray(pickedEntries) && pickedEntries.length
      ? pickedEntries.map(normalizeEnglishEntry).filter(Boolean)
      : null;

    if (style === "match") {
      if (preset) {
        const sequence = preset.map(entry => applyCase(entry.word));
        return { sequence, targetLabels: sequence.map(value => String(value)) };
      }
      const sequence = generateSequence({
        mode: "english",
        size,
        difficulty,
        letterCase,
        englishPool: normalized.map(entry => entry.word),
        rng
      });
      return { sequence, targetLabels: sequence.map(value => String(value)) };
    }

    if (style === "img2en") {
      let visualPool;
      if (preset) {
        visualPool = preset.filter(entry => englishVisualKey(entry));
      } else {
        visualPool = [];
        const seenVisual = new Set();
        normalized.forEach(entry => {
          const key = englishVisualKey(entry);
          if (!key || seenVisual.has(key)) return;
          seenVisual.add(key);
          visualPool.push(entry);
        });
      }
      const picked = preset ? visualPool : randomSample(visualPool, total, rng);
      const showHint = difficulty === "easy";
      const targetItems = picked.map(entry => ({
        type: "image",
        image: entry.image || "",
        svgKey: entry.svgKey || "",
        icon: entry.icon || "",
        hint: showHint ? entry.zh || "" : ""
      }));
      return {
        sequence: picked.map(entry => applyCase(entry.word)),
        targetLabels: targetItems.map(() => ""),
        targetItems
      };
    }

    let translated;
    if (preset) {
      // 考级选词已保证释义唯一；重复仅出现在范围过小补齐时
      translated = preset.filter(entry => entry.zh);
    } else {
      translated = [];
      const seenZh = new Set();
      normalized.forEach(entry => {
        if (!entry.zh || seenZh.has(entry.zh)) return;
        seenZh.add(entry.zh);
        translated.push(entry);
      });
    }
    const picked = preset ? translated : randomSample(translated, total, rng);

    if (style === "en2zh") {
      return {
        sequence: picked.map(entry => entry.zh),
        targetLabels: picked.map(entry => applyCase(entry.word))
      };
    }
    return {
      sequence: picked.map(entry => applyCase(entry.word)),
      targetLabels: picked.map(entry => entry.zh)
    };
  }

  function generateChineseRound({
    size, chineseStyle = "match", entries = [], rotation = 0, preferredTexts = [], rng = Math.random
  } = {}) {
    const style = normalizeChineseStyle(chineseStyle);
    const total = size * size;
    const entriesByText = mergeChineseEntries(entries, [], { requirePinyin: style !== "match" });
    let pool = entriesByText;
    if (style !== "match") {
      const byPinyin = new Map();
      for (const entry of entriesByText) {
        if (!byPinyin.has(entry.pinyin)) byPinyin.set(entry.pinyin, []);
        byPinyin.get(entry.pinyin).push(entry);
      }
      const turn = Number.isSafeInteger(rotation) && rotation >= 0 ? rotation : 0;
      pool = [...byPinyin.values()].map(group => group[turn % group.length]);
    }

    const shuffled = shuffle(pool, rng);
    const preferredIndex = shuffled.findIndex(entry => preferredTexts.includes(entry.text));
    if (preferredIndex > 0) {
      shuffled.unshift(...shuffled.splice(preferredIndex, 1));
    }
    const picked = shuffle(shuffled.slice(0, total), rng);
    return {
      sequence: picked.map(entry => style === "hanzi2pinyin" ? entry.pinyin : entry.text),
      targetLabels: picked.map(entry => style === "pinyin2hanzi" ? entry.pinyin : entry.text)
    };
  }

  // 预生成发音音频路径：文件名 = encodeURIComponent(key)，生成脚本（scripts/gen-audio/）
  // 与运行时共用同一编码规则，无需维护 manifest。key 非法时返回 null，调用方回退系统 TTS。
  const SPEECH_AUDIO_PATTERNS = {
    en: /^[a-z'-]+$/,
    zh: /^[\u4e00-\u9fff]{1,8}$/,
    letter: /^[a-z]$/
  };

  function speechAudioUrl(kind, key) {
    const value = typeof key === "string" ? key.trim().toLowerCase() : "";
    if (!SPEECH_AUDIO_PATTERNS[kind] || !value) return null;
    if (!SPEECH_AUDIO_PATTERNS[kind].test(value)) return null;
    // encodeURIComponent 不会编码撇号，与命名规范保持一致补编码为 %27
    const encoded = encodeURIComponent(value).replace(/'/g, "%27");
    return `audio/${kind}/${encoded}.mp3`;
  }

  function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    const min = String(Math.floor(safe / 60)).padStart(2, "0");
    const sec = String(safe % 60).padStart(2, "0");
    return `${min}:${sec}`;
  }

  // 精确到 0.1 秒的格式化（用于结算页与最佳成绩），兼容整数秒旧数据
  function formatTimePrecise(seconds) {
    const num = Number(seconds);
    const safe = Number.isFinite(num) && num > 0 ? Math.round(num * 10) / 10 : 0;
    const totalTenths = Math.round(safe * 10);
    const min = String(Math.floor(totalTenths / 600)).padStart(2, "0");
    const sec = String(Math.floor((totalTenths % 600) / 10)).padStart(2, "0");
    const tenth = totalTenths % 10;
    return `${min}:${sec}.${tenth}`;
  }

  // 格式化最近成绩时间：优先按 playedAt 显示到分钟（24 小时制），兼容旧 date 字段
  function formatScoreDate(entry) {
    if (!entry || typeof entry !== "object") return "时间未知";
    const ts = Number(entry.playedAt);
    if (Number.isFinite(ts) && ts > 0) {
      const date = new Date(ts);
      if (!Number.isNaN(date.getTime())) {
        const y = date.getFullYear();
        const m = date.getMonth() + 1;
        const d = date.getDate();
        const hh = String(date.getHours()).padStart(2, "0");
        const mm = String(date.getMinutes()).padStart(2, "0");
        return `${y}/${m}/${d} ${hh}:${mm}`;
      }
    }
    if (typeof entry.date === "string" && entry.date.trim()) {
      return entry.date.trim();
    }
    return "时间未知";
  }

  function elapsedMilliseconds({ startTime, pausedTotalMs = 0, paused = false, pausedAt = null, penaltyMs = 0 }, now = Date.now()) {
    if (startTime === null || startTime === undefined) return 0;
    const pausedMs = pausedTotalMs + (paused && pausedAt !== null ? now - pausedAt : 0);
    return Math.max(0, now - startTime - pausedMs + penaltyMs);
  }

  function calculateStars({
    time,
    errors,
    size,
    questionCount = size * size,
    difficulty = "normal",
    mode = "number",
    englishStyle = "match",
    chineseStyle = "match"
  }) {
    const difficultyMultiplier = difficulty === "easy" ? 1.2 : difficulty === "hard" ? 0.85 : 1;
    const translatedEnglish = mode === "english" && normalizeEnglishStyle(englishStyle) !== "match";
    const translatedChinese = mode === "chinese" && normalizeChineseStyle(chineseStyle) !== "match";
    // 数学、双色/Stroop 多一步心算或认知抑制，翻译/拼音/记忆多一步联想，时间阈值相应放宽
    const modeMultiplier = mode === "math"
      ? 1.5
      : (mode === "dualcolor" || mode === "stroop")
        ? 1.4
        : (translatedEnglish || translatedChinese)
          ? 1.3
          : mode === "memory"
            ? 1.2
            : 1;
    // 5×5 视觉搜索面积非线性增大，适当放宽时间阈值与单次触屏误触容错
    const sizeMultiplier = size >= 5 ? 1.15 : 1;
    const multiplier = difficultyMultiplier * modeMultiplier * sizeMultiplier;
    const firstErrorThreshold = size >= 5 ? 1 : 0;
    const severeErrorThreshold = size >= 5 ? 4 : 3;
    let score = 3;
    if (time > questionCount * 3 * multiplier) score -= 1;
    if (time > questionCount * 5 * multiplier) score -= 1;
    if (errors > firstErrorThreshold) score -= 1;
    if (errors > severeErrorThreshold) score -= 1;
    score = Math.max(1, score);
    return "★".repeat(score) + "☆".repeat(3 - score);
  }

  function scoreKeyFor({
    mode,
    size,
    timerMode,
    difficulty,
    countdownSeconds,
    mathConfig,
    englishStyle,
    chineseStyle,
    englishConfig
  }) {
    let bucket = mode === "math" && mathConfig && mathConfig.mode === "custom"
      ? "custom"
      : difficulty;
    // 考级词汇模式成绩独立分桶：难度段替换为 词表_难度
    if (mode === "english" && englishConfig && englishConfig.mode === "exam") {
      bucket = `${englishConfig.list === "pet" ? "pet" : "ket"}_${difficulty}`;
    }
    const englishStyleValue = normalizeEnglishStyle(englishStyle);
    const chineseStyleValue = normalizeChineseStyle(chineseStyle);
    let modePart = mode;
    if (mode === "english" && englishStyleValue !== "match") {
      modePart = `english_${englishStyleValue}`;
    } else if (mode === "chinese" && chineseStyleValue !== "match") {
      modePart = `chinese_${chineseStyleValue}`;
    }
    if (timerMode === "countdown") {
      return `${modePart}_${size}_countdown_${clampCountdownSeconds(countdownSeconds)}_${bucket}`;
    }
    return `${modePart}_${size}_${timerMode}_${bucket}`;
  }

  const GROWTH_LEVELS = [
    { level: 1, title: "专注萌芽", icon: "🌱", minPoints: 0 },
    { level: 2, title: "观察新星", icon: "⭐", minPoints: 60 },
    { level: 3, title: "速视小将", icon: "⚡", minPoints: 160 },
    { level: 4, title: "闪电解谜手", icon: "🧩", minPoints: 320 },
    { level: 5, title: "节奏大师", icon: "🎵", minPoints: 550 },
    { level: 6, title: "专注达人", icon: "🎯", minPoints: 850 },
    { level: 7, title: "星际领航员", icon: "🚀", minPoints: 1250 },
    { level: 8, title: "舒尔特大师", icon: "🏆", minPoints: 1750 },
    { level: 9, title: "传奇守护者", icon: "👑", minPoints: 2350 }
  ];

  const GROWTH_EXTRA_LEVEL_STEP = 600;
  const DAILY_GOAL_ROUNDS = 3;
  const DAILY_GOAL_BONUS_POINTS = 25;
  const VALID_GROWTH_MODES = ["number", "math", "english", "chinese"];

  const GROWTH_BADGES = [
    { id: "first_win", name: "初次启程", icon: "🚩", desc: "完成第 1 局练习" },
    { id: "zero_error", name: "零失误小能手", icon: "💎", desc: "单局 0 错误通关" },
    { id: "ten_three_stars", name: "三星达人", icon: "🌟", desc: "累计获得 10 次三星" },
    { id: "full_combo", name: "全连大师", icon: "🔥", desc: "4×4 或 5×5 全连 0 错误通关" },
    { id: "all_modes", name: "全能探索家", icon: "🧭", desc: "数字、数学、英文、汉字各通关 1 次" },
    { id: "grid_5x5", name: "大网格挑战者", icon: "🏔️", desc: "通关 5×5 网格" },
    { id: "rounds_20", name: "坚持小达人", icon: "📚", desc: "累计通关 20 局练习" },
    { id: "rounds_50", name: "专注百炼", icon: "🏅", desc: "累计通关 50 局练习" },
    { id: "math_10", name: "心算小能手", icon: "🧮", desc: "数学模式累计通关 10 局" },
    { id: "english_10", name: "英语小达人", icon: "🔤", desc: "英文模式累计通关 10 局" },
    { id: "chinese_10", name: "识字小博士", icon: "✍️", desc: "汉字模式累计通关 10 局" },
    { id: "streak_3", name: "三日坚持", icon: "📅", desc: "连续 3 天完成练习" },
    { id: "streak_7", name: "七日之星", icon: "🏅", desc: "连续 7 天完成练习" },
    { id: "streak_14", name: "两周之星", icon: "🌠", desc: "连续 14 天完成练习" },
    { id: "unit_master", name: "单元全满贯", icon: "🎖️", desc: "任意考级单元全部词条已掌握" },
    { id: "ket_mastery_half", name: "KET 入门", icon: "🎓", desc: "KET 词表掌握率达到 50%" },
    { id: "ket_mastery_full", name: "KET 词汇达人", icon: "🏅", desc: "KET 词表掌握率达到 90%" },
    { id: "pet_mastery_full", name: "PET 词汇达人", icon: "🏆", desc: "KET+PET 合并词表掌握率达到 90%" }
  ];

  function formatLocalDateKey(input = new Date()) {
    if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
      return input;
    }
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime())) {
      return formatLocalDateKey(new Date());
    }
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function parseDateKeyToUtcMs(key) {
    if (typeof key !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const ms = Date.UTC(year, month - 1, day);
    const check = new Date(ms);
    if (
      check.getUTCFullYear() !== year
      || check.getUTCMonth() + 1 !== month
      || check.getUTCDate() !== day
    ) {
      return null;
    }
    return ms;
  }

  function dayDiffBetweenDateKeys(prevKey, nextKey) {
    const prevMs = parseDateKeyToUtcMs(prevKey);
    const nextMs = parseDateKeyToUtcMs(nextKey);
    if (prevMs === null || nextMs === null) return null;
    return Math.round((nextMs - prevMs) / 86400000);
  }

  function normalizeGrowthProfile(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const validBadgeIds = new Set(GROWTH_BADGES.map(badge => badge.id));
    const toNonNegativeInt = (value) => {
      const num = Number(value);
      return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
    };
    const modesPlayed = Array.isArray(src.modesPlayed)
      ? Array.from(new Set(src.modesPlayed.filter(mode => VALID_GROWTH_MODES.includes(mode))))
      : [];
    const badges = Array.isArray(src.badges)
      ? Array.from(new Set(src.badges.filter(id => validBadgeIds.has(id))))
      : [];
    const lastPlayDate = parseDateKeyToUtcMs(src.lastPlayDate) !== null ? src.lastPlayDate : null;
    const streakDays = lastPlayDate ? toNonNegativeInt(src.streakDays) : 0;
    const bestStreakDays = Math.max(streakDays, toNonNegativeInt(src.bestStreakDays));
    const dailyDate = parseDateKeyToUtcMs(src.dailyDate) !== null ? src.dailyDate : null;
    const rawModeCounts = src.modeCounts && typeof src.modeCounts === "object" ? src.modeCounts : {};
    const modeCounts = Object.fromEntries(
      VALID_GROWTH_MODES.map(mode => [mode, toNonNegativeInt(rawModeCounts[mode])])
    );
    return {
      version: 1,
      totalPoints: toNonNegativeInt(src.totalPoints),
      totalStars: toNonNegativeInt(src.totalStars),
      totalRounds: toNonNegativeInt(src.totalRounds),
      completedRounds: toNonNegativeInt(src.completedRounds),
      perfectRounds: toNonNegativeInt(src.perfectRounds),
      threeStarRounds: toNonNegativeInt(src.threeStarRounds),
      modesPlayed,
      modeCounts,
      streakDays,
      bestStreakDays,
      lastPlayDate,
      dailyDate,
      dailyCompleted: dailyDate ? toNonNegativeInt(src.dailyCompleted) : 0,
      dailyGoalAwarded: dailyDate ? src.dailyGoalAwarded === true : false,
      badges
    };
  }

  function getDailyGoalProgress(profile, todayKey = formatLocalDateKey()) {
    const normalized = normalizeGrowthProfile(profile);
    const safeToday = formatLocalDateKey(todayKey);
    const completed = normalized.dailyDate === safeToday ? normalized.dailyCompleted : 0;
    return {
      completed,
      target: DAILY_GOAL_ROUNDS,
      achieved: completed >= DAILY_GOAL_ROUNDS
    };
  }

  function calculateRoundPoints({
    size = 4,
    stars = 0,
    errors = 0,
    timeout = false,
    isNewBest = false,
    isDailyFirst = false,
    isDailyGoalReached = false,
    newMastered = 0,
    difficulty = "normal",
    maxCombo = 0,
    modifierBonus = 0
  } = {}) {
    const items = [];
    if (timeout) {
      items.push({ key: "encourage", label: "坚持鼓励", points: 5 });
      return { total: 5, items };
    }
    const safeSize = Number(size) || 4;
    const basePoints = safeSize <= 3 ? 10 : safeSize === 4 ? 20 : 35;
    items.push({ key: "base", label: "完成", points: basePoints });

    const safeStars = Math.max(0, Math.min(3, Math.floor(Number(stars) || 0)));
    const starPoints = safeStars === 3 ? 20 : safeStars === 2 ? 12 : safeStars === 1 ? 5 : 0;
    if (starPoints > 0) {
      items.push({ key: "stars", label: `${safeStars} 星`, points: starPoints });
    }
    if (difficulty === "hard") {
      items.push({ key: "difficulty", label: "挑战加成", points: 10 });
    }
    if (Number(errors) === 0) {
      items.push({ key: "perfect", label: "零失误", points: 10 });
    }
    const safeCombo = Math.max(0, Math.floor(Number(maxCombo) || 0));
    if (safeCombo >= 16) {
      items.push({ key: "combo", label: `高连击 ×${safeCombo}`, points: 10 });
    } else if (safeCombo >= 8) {
      items.push({ key: "combo", label: `高连击 ×${safeCombo}`, points: 5 });
    }
    const safeModRate = Number.isFinite(Number(modifierBonus)) && Number(modifierBonus) > 0
      ? Number(modifierBonus)
      : 0;
    if (safeModRate > 0) {
      const modPoints = Math.max(5, Math.round(basePoints * safeModRate));
      items.push({ key: "modifier", label: "词条挑战", points: modPoints });
    }
    if (isNewBest) {
      items.push({ key: "record", label: "新纪录", points: 15 });
    }
    if (isDailyFirst) {
      items.push({ key: "daily", label: "每日首局", points: 15 });
    }
    if (isDailyGoalReached) {
      items.push({ key: "daily_goal", label: `今日目标 ${DAILY_GOAL_ROUNDS} 局`, points: DAILY_GOAL_BONUS_POINTS });
    }
    const masteredCount = Math.max(0, Math.floor(Number(newMastered) || 0));
    if (masteredCount > 0) {
      items.push({ key: "mastered", label: `新掌握 ×${masteredCount}`, points: masteredCount * 3 });
    }
    const total = items.reduce((sum, item) => sum + item.points, 0);
    return { total, items };
  }

  function getLevelInfo(totalPoints = 0) {
    const safePoints = Number.isFinite(Number(totalPoints)) && Number(totalPoints) > 0
      ? Math.floor(Number(totalPoints))
      : 0;
    const lastDefined = GROWTH_LEVELS[GROWTH_LEVELS.length - 1];
    if (safePoints >= lastDefined.minPoints) {
      const extraLevels = Math.floor((safePoints - lastDefined.minPoints) / GROWTH_EXTRA_LEVEL_STEP);
      const currentLevelMin = lastDefined.minPoints + extraLevels * GROWTH_EXTRA_LEVEL_STEP;
      const nextLevelMin = currentLevelMin + GROWTH_EXTRA_LEVEL_STEP;
      const pointsIntoLevel = safePoints - currentLevelMin;
      return {
        level: lastDefined.level + extraLevels,
        title: lastDefined.title,
        icon: lastDefined.icon,
        totalPoints: safePoints,
        currentLevelMin,
        nextLevelMin,
        pointsIntoLevel,
        pointsForNextLevel: GROWTH_EXTRA_LEVEL_STEP,
        pointsToNext: nextLevelMin - safePoints,
        progress: pointsIntoLevel / GROWTH_EXTRA_LEVEL_STEP
      };
    }

    let current = GROWTH_LEVELS[0];
    let next = GROWTH_LEVELS[1];
    for (let index = 0; index < GROWTH_LEVELS.length - 1; index++) {
      if (safePoints >= GROWTH_LEVELS[index].minPoints && safePoints < GROWTH_LEVELS[index + 1].minPoints) {
        current = GROWTH_LEVELS[index];
        next = GROWTH_LEVELS[index + 1];
        break;
      }
    }
    const span = next.minPoints - current.minPoints;
    const pointsIntoLevel = safePoints - current.minPoints;
    return {
      level: current.level,
      title: current.title,
      icon: current.icon,
      totalPoints: safePoints,
      currentLevelMin: current.minPoints,
      nextLevelMin: next.minPoints,
      pointsIntoLevel,
      pointsForNextLevel: span,
      pointsToNext: next.minPoints - safePoints,
      progress: span > 0 ? pointsIntoLevel / span : 1
    };
  }

  function updateStreak(profile, todayKey = formatLocalDateKey()) {
    const normalized = normalizeGrowthProfile(profile);
    const safeToday = formatLocalDateKey(todayKey);
    if (!normalized.lastPlayDate) {
      return { streakDays: 1, lastPlayDate: safeToday, isDailyFirst: true };
    }
    const diff = dayDiffBetweenDateKeys(normalized.lastPlayDate, safeToday);
    if (diff === 0) {
      return {
        streakDays: Math.max(1, normalized.streakDays),
        lastPlayDate: safeToday,
        isDailyFirst: false
      };
    }
    if (diff === 1) {
      return {
        streakDays: Math.max(1, normalized.streakDays) + 1,
        lastPlayDate: safeToday,
        isDailyFirst: true
      };
    }
    if (diff !== null && diff > 1) {
      return { streakDays: 1, lastPlayDate: safeToday, isDailyFirst: true };
    }
    return {
      streakDays: normalized.streakDays,
      lastPlayDate: normalized.lastPlayDate,
      isDailyFirst: false
    };
  }

  function applyRoundToGrowthProfile(profile, round = {}, todayKey = formatLocalDateKey()) {
    const base = normalizeGrowthProfile(profile);
    const timeout = Boolean(round.timeout);
    const size = Number(round.size) || 4;
    const errors = Math.max(0, Math.floor(Number(round.errors) || 0));
    const stars = timeout ? 0 : Math.max(0, Math.min(3, Math.floor(Number(round.stars) || 0)));
    const isNewBest = !timeout && Boolean(round.isNewBest);
    const maxCombo = Math.max(0, Math.floor(Number(round.maxCombo) || 0));
    const mode = round.mode;

    const levelBefore = getLevelInfo(base.totalPoints);
    const safeToday = formatLocalDateKey(todayKey);
    const streakUpdate = timeout
      ? { streakDays: base.streakDays, lastPlayDate: base.lastPlayDate, isDailyFirst: false }
      : updateStreak(base, safeToday);

    const prevDailyCompleted = base.dailyDate === safeToday ? base.dailyCompleted : 0;
    const prevDailyAwarded = base.dailyDate === safeToday ? base.dailyGoalAwarded : false;
    const nextDailyCompleted = timeout ? prevDailyCompleted : prevDailyCompleted + 1;
    const isDailyGoalReached = !timeout && !prevDailyAwarded && nextDailyCompleted >= DAILY_GOAL_ROUNDS;
    const nextDailyAwarded = prevDailyAwarded || isDailyGoalReached;

    const reward = calculateRoundPoints({
      size,
      stars,
      errors,
      timeout,
      isNewBest,
      isDailyFirst: streakUpdate.isDailyFirst,
      isDailyGoalReached,
      newMastered: round.newMastered,
      difficulty: round.difficulty,
      maxCombo,
      modifierBonus: round.modifierBonus
    });

    const modesPlayed = base.modesPlayed.slice();
    const modeCounts = { ...base.modeCounts };
    if (!timeout && VALID_GROWTH_MODES.includes(mode)) {
      if (!modesPlayed.includes(mode)) modesPlayed.push(mode);
      modeCounts[mode] = (modeCounts[mode] || 0) + 1;
    }

    const nextProfile = {
      version: 1,
      totalPoints: base.totalPoints + reward.total,
      totalStars: base.totalStars + stars,
      totalRounds: base.totalRounds + 1,
      completedRounds: base.completedRounds + (timeout ? 0 : 1),
      perfectRounds: base.perfectRounds + (!timeout && errors === 0 ? 1 : 0),
      threeStarRounds: base.threeStarRounds + (!timeout && stars >= 3 ? 1 : 0),
      modesPlayed,
      modeCounts,
      streakDays: streakUpdate.streakDays,
      bestStreakDays: Math.max(base.bestStreakDays, streakUpdate.streakDays),
      lastPlayDate: streakUpdate.lastPlayDate,
      dailyDate: timeout ? base.dailyDate : safeToday,
      dailyCompleted: nextDailyCompleted,
      dailyGoalAwarded: nextDailyAwarded,
      badges: base.badges.slice()
    };

    const existingBadges = new Set(nextProfile.badges);
    const unlockedNow = [];
    // 考级词汇掌握率（0-1），由调用方按词表与词汇进度计算
    const examMastery = round.examMasteryRates && typeof round.examMasteryRates === "object"
      ? round.examMasteryRates
      : {};
    const masteryRate = key => {
      const num = Number(examMastery[key]);
      return Number.isFinite(num) && num > 0 ? num : 0;
    };
    const conditions = {
      first_win: nextProfile.completedRounds >= 1,
      zero_error: nextProfile.perfectRounds >= 1,
      ten_three_stars: nextProfile.threeStarRounds >= 10,
      full_combo: !timeout && errors === 0 && size >= 4 && maxCombo >= size * size,
      all_modes: VALID_GROWTH_MODES.every(item => nextProfile.modesPlayed.includes(item)),
      grid_5x5: !timeout && size >= 5,
      rounds_20: nextProfile.completedRounds >= 20,
      rounds_50: nextProfile.completedRounds >= 50,
      math_10: (nextProfile.modeCounts.math || 0) >= 10,
      english_10: (nextProfile.modeCounts.english || 0) >= 10,
      chinese_10: (nextProfile.modeCounts.chinese || 0) >= 10,
      streak_3: nextProfile.streakDays >= 3,
      streak_7: nextProfile.streakDays >= 7,
      streak_14: nextProfile.streakDays >= 14,
      unit_master: Boolean(examMastery.hasMasteredUnit),
      ket_mastery_half: masteryRate("ket") >= 0.5,
      ket_mastery_full: masteryRate("ket") >= 0.9,
      pet_mastery_full: masteryRate("pet") >= 0.9
    };

    GROWTH_BADGES.forEach(badge => {
      if (!existingBadges.has(badge.id) && conditions[badge.id]) {
        nextProfile.badges.push(badge.id);
        existingBadges.add(badge.id);
        unlockedNow.push(badge);
      }
    });

    const levelAfter = getLevelInfo(nextProfile.totalPoints);
    return {
      profile: nextProfile,
      reward,
      levelBefore,
      levelAfter,
      leveledUp: levelAfter.level > levelBefore.level,
      newBadges: unlockedNow
    };
  }

  // ---------- 社交传播与可玩性三阶段核心算法 ----------

  const DAILY_EPOCH_DATE = "2026-01-01";
  const SPEED_COMBO_WINDOW_MS = 1200;

  const STROOP_COLORS = [
    { id: "red", name: "红", hex: "#c93b2b", darkHex: "#f07167" },
    { id: "blue", name: "蓝", hex: "#2858b8", darkHex: "#6da4ff" },
    { id: "green", name: "绿", hex: "#247a4b", darkHex: "#5fd192" },
    { id: "amber", name: "黄", hex: "#b87a08", darkHex: "#f2c14e" },
    { id: "purple", name: "紫", hex: "#7436a6", darkHex: "#c38cff" }
  ];

  const MODIFIER_DEFS = [
    { id: "swap", label: "移形换位", desc: "每点对 5 格，剩余两格随机互换", bonus: 0.25 },
    { id: "flashlight", label: "微光手电", desc: "盘面暗化，仅指针附近照亮", bonus: 0.25 },
    { id: "suddenDeath", label: "一命模式", desc: "点错 1 次立即结束本局", bonus: 0.35 }
  ];

  const CHALLENGE_MODE_TO_CODE = {
    number: "n",
    math: "m",
    dualcolor: "dc",
    stroop: "st",
    memory: "mem"
  };
  const CHALLENGE_CODE_TO_MODE = Object.fromEntries(
    Object.entries(CHALLENGE_MODE_TO_CODE).map(([key, value]) => [value, key])
  );

  // FNV-1a 32-bit 哈希，将字符串或数字转为无符号 32 位种子
  function hashSeed(input) {
    if (typeof input === "number" && Number.isFinite(input)) {
      return (Math.floor(Math.abs(input)) >>> 0) || 1;
    }
    const text = String(input ?? "");
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0) || 1;
  }

  // Mulberry32 确定性伪随机数生成器，保证跨设备同种子盘面一致
  function createSeededRng(seed) {
    let state = hashSeed(seed);
    return function nextRandom() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 今日全球同盘信息：相同日期全网同种子、同期号
  function getDailyChallengeInfo(dateKey = formatLocalDateKey()) {
    const safeDate = formatLocalDateKey(dateKey);
    const diff = dayDiffBetweenDateKeys(DAILY_EPOCH_DATE, safeDate);
    const issue = Math.max(1, (diff !== null ? diff : 0) + 1);
    const seed = hashSeed(`schulte-daily-${safeDate}`);
    return {
      dateKey: safeDate,
      issue,
      seed,
      mode: "number",
      size: 5,
      cellMode: "classic",
      difficulty: "normal"
    };
  }

  // 编码异步挑战 URL Hash（#c=v1...）
  function encodeChallengeHash(payload = {}) {
    const modeCode = CHALLENGE_MODE_TO_CODE[payload.mode] || "n";
    const size = [3, 4, 5].includes(Number(payload.size)) ? Number(payload.size) : 5;
    const cellCode = payload.cellMode === "classic" ? "c" : "f";
    const diffCode = payload.difficulty === "easy" ? "e" : payload.difficulty === "hard" ? "h" : "n";
    const seed = hashSeed(payload.seed || Date.now());
    const timeTenths = Math.max(1, Math.min(9999, Math.round((Number(payload.time) || 0) * 10)));
    const errors = Math.max(0, Math.min(999, Math.floor(Number(payload.errors) || 0)));
    const steps = Array.isArray(payload.stepMs)
      ? payload.stepMs.slice(0, 25).map(ms => {
        // 每步以 50ms 为单位量化并转为 base36，单步上限 64.75s
        const units = Math.max(1, Math.min(1295, Math.round((Number(ms) || 100) / 50)));
        return units.toString(36);
      }).join("-")
      : "";
    const dailyTag = typeof payload.dailyDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(payload.dailyDate)
      ? `.${payload.dailyDate.replace(/-/g, "")}`
      : "";
    return `#c=v1.${modeCode}.${size}.${cellCode}.${diffCode}.${seed.toString(36)}.${timeTenths}.${errors}.${steps}${dailyTag}`;
  }

  // 解码 URL Hash（兼容 #d=YYYY-MM-DD 与 #c=v1...），非法返回 null
  function decodeChallengeHash(rawHash) {
    const hash = String(rawHash || "").trim().replace(/^#/, "");
    if (!hash) return null;
    if (hash.startsWith("d=")) {
      const dateStr = hash.slice(2, 12);
      if (parseDateKeyToUtcMs(dateStr) === null) return null;
      const daily = getDailyChallengeInfo(dateStr);
      return {
        type: "daily",
        ...daily,
        challengerTime: null,
        challengerErrors: null,
        challengerStepMs: []
      };
    }
    if (!hash.startsWith("c=")) return null;
    const parts = hash.slice(2).split(".");
    if (parts.length < 9 || parts[0] !== "v1") return null;
    const mode = CHALLENGE_CODE_TO_MODE[parts[1]];
    const size = Number(parts[2]);
    if (!mode || ![3, 4, 5].includes(size)) return null;
    const cellMode = parts[3] === "c" ? "classic" : parts[3] === "f" ? "fade" : null;
    const difficulty = parts[4] === "e" ? "easy" : parts[4] === "h" ? "hard" : parts[4] === "n" ? "normal" : null;
    if (!cellMode || !difficulty) return null;
    const seed = parseInt(parts[5], 36);
    const timeTenths = Number(parts[6]);
    const errors = Number(parts[7]);
    if (!Number.isFinite(seed) || seed <= 0 || !Number.isFinite(timeTenths) || timeTenths <= 0) return null;
    if (!Number.isFinite(errors) || errors < 0) return null;
    const stepMs = parts[8]
      ? parts[8].split("-").filter(Boolean).map(tok => {
        const units = parseInt(tok, 36);
        return Number.isFinite(units) && units > 0 ? units * 50 : 500;
      })
      : [];
    let dailyDate = null;
    if (parts[9] && /^\d{8}$/.test(parts[9])) {
      const formatted = `${parts[9].slice(0, 4)}-${parts[9].slice(4, 6)}-${parts[9].slice(6, 8)}`;
      if (parseDateKeyToUtcMs(formatted) !== null) dailyDate = formatted;
    }
    return {
      type: "challenge",
      mode,
      size,
      cellMode,
      difficulty,
      seed,
      challengerTime: Math.round(timeTenths) / 10,
      challengerErrors: Math.floor(errors),
      challengerStepMs: stepMs,
      dailyDate,
      issue: dailyDate ? getDailyChallengeInfo(dailyDate).issue : null
    };
  }

  // 计算幽灵对手在给定经过毫秒时的实时进度
  function ghostProgressAt(stepMs, elapsedMs) {
    const steps = Array.isArray(stepMs) ? stepMs.filter(v => Number.isFinite(Number(v)) && Number(v) > 0) : [];
    const total = steps.length;
    if (!total) return { completed: 0, total: 0, progress: 0, finished: false, totalMs: 0 };
    const safeElapsed = Math.max(0, Number(elapsedMs) || 0);
    let acc = 0;
    for (let i = 0; i < total; i++) {
      const dur = Number(steps[i]);
      if (safeElapsed < acc + dur) {
        const fraction = (safeElapsed - acc) / dur;
        return {
          completed: i,
          total,
          progress: Math.min(1, (i + fraction) / total),
          finished: false,
          totalMs: steps.reduce((sum, v) => sum + Number(v), 0)
        };
      }
      acc += dur;
    }
    return { completed: total, total, progress: 1, finished: true, totalMs: acc };
  }

  // 专注力段位评级（按网格大小与模式折算国际常模）
  function evaluateFocusRank(timeSeconds, size = 5, mode = "number") {
    const safeTime = Math.max(0.1, Number(timeSeconds) || 0.1);
    const sizeScale = size <= 3 ? 0.34 : size === 4 ? 0.64 : 1;
    const modeScale = (mode === "math" || mode === "dualcolor" || mode === "stroop")
      ? 1.45
      : (mode === "english" || mode === "chinese")
        ? 1.25
        : mode === "memory"
          ? 1.2
          : 1;
    const normalized = safeTime / (sizeScale * modeScale);
    if (normalized <= 15) return { code: "S+", title: "宇航员级", tagline: "瞬时全域视野，眼手零延迟" };
    if (normalized <= 20) return { code: "S", title: "飞行员级", tagline: "节奏极稳，极少视觉回扫" };
    if (normalized <= 26) return { code: "A", title: "赛车手级", tagline: "专注迅捷，接近顶尖水准" };
    if (normalized <= 36) return { code: "B", title: "专注达人", tagline: "思路清晰，再提速就破阵" };
    return { code: "C", title: "稳健行者", tagline: "稳扎稳打，热身之后更快" };
  }

  // 步时与视野象限诊断 + Wordle 式性能方块图
  function analyzeStepTimings(stepMs = [], coords = [], size = 5) {
    const cleanSteps = (Array.isArray(stepMs) ? stepMs : []).map(v => Math.max(10, Math.round(Number(v) || 0)));
    if (!cleanSteps.length) {
      return {
        totalMs: 0,
        avgMs: 0,
        medianMs: 0,
        slowest: [],
        quadrants: [],
        weakestQuadrant: null,
        emojiRows: []
      };
    }
    const totalMs = cleanSteps.reduce((sum, v) => sum + v, 0);
    const avgMs = Math.round(totalMs / cleanSteps.length);
    const sorted = cleanSteps.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const medianMs = sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);

    const slowest = cleanSteps
      .map((ms, index) => ({
        stepIndex: index,
        ms,
        share: totalMs > 0 ? Math.round((ms / totalMs) * 100) : 0,
        row: coords[index]?.row ?? null,
        col: coords[index]?.col ?? null,
        label: coords[index]?.label ?? String(index + 1)
      }))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 3);

    const quadBuckets = {
      tl: { id: "tl", label: "左上区", sum: 0, count: 0 },
      tr: { id: "tr", label: "右上区", sum: 0, count: 0 },
      bl: { id: "bl", label: "左下区", sum: 0, count: 0 },
      br: { id: "br", label: "右下区", sum: 0, count: 0 }
    };
    const half = size / 2;
    cleanSteps.forEach((ms, index) => {
      const pt = coords[index];
      if (!pt || !Number.isFinite(pt.row) || !Number.isFinite(pt.col)) return;
      const top = pt.row + 0.5 <= half;
      const left = pt.col + 0.5 <= half;
      const key = `${top ? "t" : "b"}${left ? "l" : "r"}`;
      quadBuckets[key].sum += ms;
      quadBuckets[key].count += 1;
    });
    const quadrants = Object.values(quadBuckets)
      .filter(q => q.count > 0)
      .map(q => ({ id: q.id, label: q.label, avgMs: Math.round(q.sum / q.count), count: q.count }));

    let weakestQuadrant = null;
    if (quadrants.length >= 2) {
      const worst = quadrants.slice().sort((a, b) => b.avgMs - a.avgMs)[0];
      if (worst.avgMs >= avgMs * 1.15 && worst.avgMs - avgMs >= 100) {
        weakestQuadrant = {
          ...worst,
          deltaSec: Math.round((worst.avgMs - avgMs) / 100) / 10
        };
      }
    }

    const rowWidth = Math.max(3, Math.min(5, Math.floor(Number(size) || 5)));
    const blocks = cleanSteps.map(ms => {
      if (ms <= medianMs * 1.15) return "🟩";
      if (ms <= medianMs * 1.7) return "🟨";
      return "🟥";
    });
    const emojiRows = [];
    for (let i = 0; i < blocks.length; i += rowWidth) {
      emojiRows.push(blocks.slice(i, i + rowWidth).join(""));
    }

    return { totalMs, avgMs, medianMs, slowest, quadrants, weakestQuadrant, emojiRows };
  }

  // 生成 Wordle 风格可复制战绩文本
  function buildShareText({
    dailyInfo = null,
    modeLabel = "数字",
    size = 5,
    cellMode = "classic",
    time = 0,
    errors = 0,
    rank = null,
    stepAnalysis = null,
    challengeUrl = ""
  } = {}) {
    const header = dailyInfo
      ? `舒尔特日报 #${dailyInfo.issue} · ${size}×${size} ${cellMode === "classic" ? "经典" : "消隐"}`
      : `舒尔特方格 · ${modeLabel} ${size}×${size}${cellMode === "classic" ? " 经典" : ""}`;
    const rankPart = rank ? `｜${rank.title}` : "";
    const lines = [
      header,
      `⏱ ${formatTimePrecise(time)}｜错误 ${errors}${rankPart}`
    ];
    if (stepAnalysis && Array.isArray(stepAnalysis.emojiRows) && stepAnalysis.emojiRows.length) {
      lines.push(...stepAnalysis.emojiRows);
      if (stepAnalysis.slowest && stepAnalysis.slowest[0]) {
        const worst = stepAnalysis.slowest[0];
        lines.push(`最慢一格：「${worst.label}」${(worst.ms / 1000).toFixed(1)}s`);
      }
    }
    if (challengeUrl) {
      lines.push(`挑战同一盘 👉 ${challengeUrl}`);
    }
    return lines.join("\n");
  }

  // 阶段二：双人 PK 盘面生成（镜像同盘 / 亲子让子 / 抢点同盘）
  function generateDuelBoards({ sizeA = 4, sizeB = 4, seed = Date.now(), mode = "mirror" } = {}) {
    const safeA = [3, 4, 5].includes(Number(sizeA)) ? Number(sizeA) : 4;
    const safeB = mode === "tug" ? safeA : ([3, 4, 5].includes(Number(sizeB)) ? Number(sizeB) : 4);
    const baseSeed = hashSeed(seed);
    const makeBoard = (size, rng) => {
      const seq = Array.from({ length: size * size }, (_, i) => i + 1);
      return { size, sequence: seq, cells: shuffle(seq, rng) };
    };
    const boardA = makeBoard(safeA, createSeededRng(baseSeed));
    const boardB = safeA === safeB
      ? { size: safeB, sequence: boardA.sequence.slice(), cells: boardA.cells.slice() }
      : makeBoard(safeB, createSeededRng(hashSeed(`${baseSeed}-b`)));
    return { mode: mode === "tug" ? "tug" : "mirror", seed: baseSeed, boardA, boardB };
  }

  // 阶段二：无尽街机波次配置
  function arcadeWaveConfig(wave = 1) {
    const w = Math.max(1, Math.floor(Number(wave) || 1));
    if (w === 1) return { wave: 1, label: "第 1 波 · 热身", mode: "number", size: 3, cellMode: "fade", timeBonus: 10, baseScore: 100 };
    if (w === 2) return { wave: 2, label: "第 2 波 · 提速", mode: "number", size: 4, cellMode: "fade", timeBonus: 14, baseScore: 180 };
    if (w === 3) return { wave: 3, label: "第 3 波 · 常亮", mode: "number", size: 4, cellMode: "classic", timeBonus: 16, baseScore: 260 };
    if (w === 4) return { wave: 4, label: "第 4 波 · 满格", mode: "number", size: 5, cellMode: "fade", timeBonus: 20, baseScore: 360 };
    if (w === 5) return { wave: 5, label: "第 5 波 · 双色", mode: "dualcolor", size: 4, cellMode: "fade", timeBonus: 18, baseScore: 450 };
    return {
      wave: w,
      label: `第 ${w} 波 · 巅峰`,
      mode: w % 2 === 0 ? "number" : "dualcolor",
      size: 5,
      cellMode: "classic",
      timeBonus: 22,
      baseScore: 520 + (w - 6) * 80
    };
  }

  // 阶段二：黑猩猩瞬时记忆预览时长（毫秒）
  function memoryPreviewMs(size = 4, difficulty = "normal") {
    const base = size <= 3 ? 3000 : size === 4 ? 4500 : 6500;
    const factor = difficulty === "easy" ? 1.3 : difficulty === "hard" ? 0.75 : 1;
    return Math.round(base * factor);
  }

  // 阶段三：双色红黑交替舒尔特（红升序 + 黑降序交替）
  function generateDualColorRound({ size = 4, rng = Math.random } = {}) {
    const safeSize = [3, 4, 5].includes(Number(size)) ? Number(size) : 4;
    const total = safeSize * safeSize;
    const redCount = Math.ceil(total / 2);
    const blackCount = Math.floor(total / 2);
    const tokens = [];
    for (let i = 0; i < redCount; i++) {
      const redNum = i + 1;
      tokens.push({
        id: `r${redNum}`,
        color: "red",
        number: redNum,
        display: String(redNum),
        targetLabel: `红 ${redNum}`
      });
      if (i < blackCount) {
        const blackNum = blackCount - i;
        tokens.push({
          id: `b${blackNum}`,
          color: "black",
          number: blackNum,
          display: String(blackNum),
          targetLabel: `黑 ${blackNum}`
        });
      }
    }
    return {
      sequence: tokens.map(token => token.id),
      targetLabels: tokens.map(token => token.targetLabel),
      targetItems: tokens.map(token => ({
        type: "dualcolor",
        color: token.color,
        number: token.number,
        label: token.targetLabel
      })),
      cells: shuffle(tokens, rng),
      tokens
    };
  }

  // 阶段三：Stroop 色词干扰（k 色 × k 字 = 严格 k² 唯一格）
  function generateStroopRound({ size = 4, rng = Math.random } = {}) {
    const k = Math.max(3, Math.min(5, Math.floor(Number(size) || 4)));
    const palette = STROOP_COLORS.slice(0, k);
    const allTokens = [];
    palette.forEach(ink => {
      palette.forEach(word => {
        allTokens.push({
          id: `${ink.id}_${word.id}`,
          inkId: ink.id,
          inkName: ink.name,
          wordText: word.name,
          congruent: ink.id === word.id,
          targetLabel: `${ink.name}色的「${word.name}」`
        });
      });
    });
    const order = shuffle(allTokens, rng);
    const cells = shuffle(allTokens, rng);
    return {
      sequence: order.map(token => token.id),
      targetLabels: order.map(token => token.targetLabel),
      targetItems: order.map(token => ({
        type: "stroop",
        inkId: token.inkId,
        inkName: token.inkName,
        wordText: token.wordText,
        label: token.targetLabel
      })),
      cells,
      tokens: order
    };
  }

  function normalizeModifiers(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    return {
      swap: src.swap === true,
      flashlight: src.flashlight === true,
      suddenDeath: src.suddenDeath === true
    };
  }

  function modifierBonusRate(modifiers) {
    const norm = normalizeModifiers(modifiers);
    return MODIFIER_DEFS.reduce((sum, def) => sum + (norm[def.id] ? def.bonus : 0), 0);
  }

  const api = {
    ERROR_PENALTY_SECONDS,
    DIFFICULTY_LABEL,
    THEMES,
    MATH_OPS,
    MATH_OP_LABELS,
    MATH_MAX_NUMBERS,
    MATH_PRESETS,
    ENGLISH_STYLES,
    CHINESE_STYLES,
    EXAM_UNIT_SIZE,
    EXAM_WORD_PATTERN,
    EXAM_LIST_IDS,
    VOCAB_STAGE_INTERVAL_DAYS,
    GROWTH_LEVELS,
    GROWTH_BADGES,
    DAILY_GOAL_ROUNDS,
    DAILY_GOAL_BONUS_POINTS,
    DAILY_EPOCH_DATE,
    SPEED_COMBO_WINDOW_MS,
    STROOP_COLORS,
    MODIFIER_DEFS,
    clampCountdownSeconds,
    normalizeTheme,
    normalizeMathConfig,
    normalizeEnglishConfig,
    splitExamUnits,
    mergeExamLevelTables,
    getExamScope,
    computeExamMastery,
    normalizeVocabProgress,
    applyVocabResult,
    vocabWordDueAt,
    selectExamWords,
    normalizeEnglishStyle,
    normalizeChineseStyle,
    englishVisualKey,
    formatTonePinyin,
    noteFrequencyForProgress,
    flattenWordBank,
    mergeWordPool,
    parseCustomWords,
    parseCustomEnglishEntries,
    parseCustomChineseEntries,
    mergeEnglishEntries,
    mergeChineseEntries,
    shuffle,
    randomSample,
    generateSequence,
    generateMathRound,
    generateEnglishRound,
    generateChineseRound,
    mathExpressionFor,
    buildTargetLabels,
    speechAudioUrl,
    formatTime,
    formatTimePrecise,
    formatScoreDate,
    elapsedMilliseconds,
    calculateStars,
    scoreKeyFor,
    formatLocalDateKey,
    normalizeGrowthProfile,
    getDailyGoalProgress,
    calculateRoundPoints,
    getLevelInfo,
    updateStreak,
    applyRoundToGrowthProfile,
    hashSeed,
    createSeededRng,
    getDailyChallengeInfo,
    encodeChallengeHash,
    decodeChallengeHash,
    ghostProgressAt,
    evaluateFocusRank,
    analyzeStepTimings,
    buildShareText,
    generateDuelBoards,
    arcadeWaveConfig,
    memoryPreviewMs,
    generateDualColorRound,
    generateStroopRound,
    normalizeModifiers,
    modifierBonusRate
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.SchulteCore = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
