/**
 * 界面线性 SVG 图标库（离线可用）。
 * 统一 24×24 viewBox、1.8px 描边、currentColor 跟随主题文字色。
 * 覆盖成长等级、成就徽章与通用界面图标。
 */
(function (root) {
  "use strict";

  const open =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true" focusable="false">';
  const icon = (body) => `${open}${body}</svg>`;

  const STAR_PATH = "M12 3.2l2.6 5.4 5.9.8-4.3 4.2 1 5.9L12 16.7l-5.2 2.8 1-5.9-4.3-4.2 5.9-.8L12 3.2Z";

  const LEVEL_ICONS = {
    // 专注萌芽
    level_1: icon(
      '<path d="M12 20v-7.5"/>' +
      '<path d="M12 14.5c-3.2 0-5.4-1.9-5.8-5 3.3-.4 5.6 1.5 5.8 5Z"/>' +
      '<path d="M12 12.2c.3-3.6 2.6-5.5 5.9-5-.4 3.2-2.7 5-5.9 5Z"/>' +
      '<path d="M8.5 20h7"/>'
    ),
    // 观察新星
    level_2: icon(`<path d="${STAR_PATH}"/>`),
    // 速视小将
    level_3: icon('<path d="M13.2 2.8 5.8 13h5.1l-1 8.2L17.8 11h-5.2l.6-8.2Z"/>'),
    // 闪电解谜手
    level_4: icon(
      '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/>' +
      '<rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/>' +
      '<rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/>' +
      '<path d="M16.75 13.5v6.5M13.5 16.75H20"/>'
    ),
    // 节奏大师
    level_5: icon(
      '<path d="M9 17V6.2l9-2V15"/>' +
      '<circle cx="6.8" cy="17.2" r="2.2"/>' +
      '<circle cx="15.8" cy="15.2" r="2.2"/>'
    ),
    // 专注达人
    level_6: icon(
      '<circle cx="12" cy="12" r="8.2"/>' +
      '<circle cx="12" cy="12" r="4.6"/>' +
      '<circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/>'
    ),
    // 星际领航员
    level_7: icon(
      '<path d="M20.5 3.5 3.8 10.8l6.2 2.7 2.7 6.2 7.8-16.2Z"/>' +
      '<path d="M10 13.5 20.5 3.5"/>'
    ),
    // 舒尔特大师
    level_8: icon(
      '<path d="M7.5 4.5h9v5.2a4.5 4.5 0 0 1-9 0V4.5Z"/>' +
      '<path d="M7.5 6.5H4.8V8a3 3 0 0 0 3 3M16.5 6.5h2.7V8a3 3 0 0 1-3 3"/>' +
      '<path d="M12 14.2v3.3M8.5 20h7M9.5 17.5h5"/>'
    ),
    // 传奇守护者
    level_9: icon(
      '<path d="M4.5 17.5 3.5 7.5l5 3.8L12 5l3.5 6.3 5-3.8-1 10Z"/>' +
      '<path d="M5.5 20h13"/>'
    )
  };

  const BADGE_ICONS = {
    // 初次启程
    first_win: icon('<path d="M6.5 20.5V4"/><path d="M6.5 5h10.8l-2.4 3.8 2.4 3.8H6.5"/>'),
    // 零失误小能手
    zero_error: icon(
      '<path d="M12 3.5 4.5 9.2l2.9 9.3h9.2l2.9-9.3L12 3.5Z"/>' +
      '<path d="M4.8 9.2h14.4M9.5 9.2 12 18.5l2.5-9.3L12 3.5 9.5 9.2Z"/>'
    ),
    // 三星达人
    ten_three_stars: icon(
      '<path d="M12 3.2l2.3 4.8 5 .7-3.7 3.5 1 5L12 14.8l-4.6 2.4 1-5-3.7-3.5 5-.7L12 3.2Z"/>' +
      '<path d="M5 17.2v3M3.5 18.7h3M19 17.2v3M17.5 18.7h3"/>'
    ),
    // 全连大师
    full_combo: icon(
      '<path d="M12 20.5c3.4 0 5.8-2.3 5.8-5.5 0-2.4-1.4-4.2-3-5.6-.6 1.4-1.4 2.2-2.3 2.6.2-2.9-.8-5.4-3-7-1 3.3-3.3 5.5-3.3 9.6 0 3.5 2.4 5.9 5.8 5.9Z"/>' +
      '<path d="M12 19.8c-1.4 0-2.4-1-2.4-2.3 0-1.1.7-1.8 1.4-2.6.5.8 1.1 1.2 1.6 1.8.4.6.7 1.1.7 1.8 0 .8-.5 1.3-1.3 1.3Z"/>'
    ),
    // 全能探索家
    all_modes: icon(
      '<circle cx="12" cy="12" r="8.2"/>' +
      '<path d="M15.6 8.4 13.7 13.7 8.4 15.6l1.9-5.3 5.3-1.9Z"/>'
    ),
    // 大网格挑战者
    grid_5x5: icon(
      '<path d="M3.5 18.5 9.5 9l3.8 5.6 2.3-3.3 4.9 7.2H3.5Z"/>' +
      '<circle cx="17.5" cy="6.5" r="2"/>'
    ),
    // 坚持小达人
    rounds_20: icon(
      '<path d="M5 5.5h11a3 3 0 0 1 3 3v10H8a3 3 0 0 0-3 3v-16Z"/>' +
      '<path d="M8 9.5h7M8 13h5"/>'
    ),
    // 专注百炼
    rounds_50: icon(
      '<path d="M12 3.5 19.5 7v5.5c0 4.2-3.2 7.2-7.5 8.5-4.3-1.3-7.5-4.3-7.5-8.5V7L12 3.5Z"/>' +
      '<path d="M9 12.2 11 14.2 15.2 10"/>'
    ),
    // 心算小能手
    math_10: icon(
      '<rect x="4.5" y="4.5" width="15" height="15" rx="2.5"/>' +
      '<path d="M8 9.5h3M9.5 8v3M13.5 9.5h3M8.2 14.8l2.6 2.6M10.8 14.8l-2.6 2.6M13.5 15.3h3M13.5 17.3h3"/>'
    ),
    // 英语小达人
    english_10: icon(
      '<path d="M4.5 18 8.5 6l4 12M5.8 14.2h5.4"/>' +
      '<path d="M14.5 11.2a2.5 2.5 0 0 1 4.5 1.5V18M19 14.8h-2.5a1.6 1.6 0 1 0 0 3.2H19"/>'
    ),
    // 识字小博士
    chinese_10: icon(
      '<path d="M4.5 7.5h15M12 4v3.5M7 11.5h10l-2 7.5H9l-2-7.5Z"/>' +
      '<path d="M12 11.5v7.5"/>'
    ),
    // 三日坚持
    streak_3: icon(
      '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/>' +
      '<path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>' +
      '<path d="M8.5 14h1.4M11.3 14h1.4M14.1 14h1.4"/>'
    ),
    // 七日之星
    streak_7: icon(
      '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/>' +
      '<path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>' +
      '<path d="M12 12.2l1.1 2.2 2.4.3-1.8 1.7.4 2.4-2.1-1.1-2.1 1.1.4-2.4-1.8-1.7 2.4-.3 1.1-2.2Z"/>'
    ),
    // 两周之星
    streak_14: icon(
      '<path d="M12 3.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7L12 3.5Z"/>' +
      '<path d="M4 20h16"/>'
    ),
    // 单元全满贯
    unit_master: icon(
      '<circle cx="12" cy="12" r="8"/>' +
      '<path d="M8.5 12.3 11 14.8 15.8 9.8"/>'
    ),
    // KET 入门
    ket_mastery_half: icon(
      '<path d="M2.8 9.5 12 5l9.2 4.5L12 14 2.8 9.5Z"/>' +
      '<path d="M6.5 11.6v4.2c1.6 1.4 3.4 2.2 5.5 2.2s3.9-.8 5.5-2.2v-4.2"/>' +
      '<path d="M21.2 9.5v4.8"/>'
    ),
    // KET 词汇达人
    ket_mastery_full: icon(
      '<path d="M12 6.5C10.2 5.2 7.8 4.6 4.5 4.8v13c3.3-.2 5.7.4 7.5 1.7 1.8-1.3 4.2-1.9 7.5-1.7v-13c-3.3-.2-5.7.4-7.5 1.7Z"/>' +
      '<path d="M12 6.5v13"/>'
    ),
    // PET 词汇达人
    pet_mastery_full: icon(
      '<circle cx="12" cy="9.3" r="5.3"/>' +
      '<path d="M9.6 13.9 8 20.5l4-2.2 4 2.2-1.6-6.6"/>' +
      '<path d="M12 6.6l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3.9-1.8Z"/>'
    )
  };

  const UI_ICONS = {
    star: icon(`<path d="${STAR_PATH}"/>`),
    star_filled: icon(`<path d="${STAR_PATH}" fill="currentColor"/>`),
    streak: icon(
      '<path d="M12 20.5c3.4 0 5.8-2.3 5.8-5.5 0-2.4-1.4-4.2-3-5.6-.6 1.4-1.4 2.2-2.3 2.6.2-2.9-.8-5.4-3-7-1 3.3-3.3 5.5-3.3 9.6 0 3.5 2.4 5.9 5.8 5.9Z"/>'
    ),
    badge: icon(
      '<circle cx="12" cy="9.5" r="5.3"/>' +
      '<path d="M9 14.3 7.5 20.5l4.5-2.4 4.5 2.4-1.5-6.2"/>'
    ),
    theme: icon(
      '<circle cx="12" cy="12" r="8.2"/>' +
      '<path d="M12 3.8a8.2 8.2 0 0 1 0 16.4c1.8-2.2 2.7-4.9 2.7-8.2S13.8 6 12 3.8Z"/>'
    ),
    sound: icon(
      '<path d="M4.5 9.5h3l4-3.5v12l-4-3.5h-3v-5Z"/>' +
      '<path d="M15 9.2a4 4 0 0 1 0 5.6M17.6 6.8a7.5 7.5 0 0 1 0 10.4"/>'
    ),
    fx: icon(
      '<path d="M12 3.5l1.8 4.7 4.7 1.8-4.7 1.8L12 16.5l-1.8-4.7L5.5 10l4.7-1.8L12 3.5Z"/>' +
      '<path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z"/>'
    ),
    timer: icon(
      '<circle cx="12" cy="13" r="7.2"/>' +
      '<path d="M12 9.2V13l2.6 1.6M9.5 3.5h5"/>'
    ),
    chevron: icon('<path d="M9 5.5 15.5 12 9 18.5"/>')
  };

  root.SCHULTE_UI_ICONS = Object.assign({}, LEVEL_ICONS, UI_ICONS);
  Object.keys(BADGE_ICONS).forEach((id) => {
    root.SCHULTE_UI_ICONS[`badge_${id}`] = BADGE_ICONS[id];
  });
})(window);