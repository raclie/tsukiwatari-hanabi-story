/**
 * カスタム和風SVGイラスト集（OS標準絵文字の置き換え＆お祭り装飾）
 */

export const CH1_KIND_SVG = {
  // 協賛の人：翡翠と金の和風熨斗（のし）袋
  good: `<svg class="wafu-svg" viewBox="0 0 48 48" aria-hidden="true">
    <rect x="9" y="6" width="30" height="36" rx="4" fill="#173832" stroke="#8be5c2" stroke-width="2"/>
    <path d="M9 19 H39" stroke="#f5d38c" stroke-width="2"/>
    <path d="M24 6 V42" stroke="#f5d38c" stroke-width="1.6" opacity="0.85"/>
    <circle cx="24" cy="19" r="4.5" fill="#f5d38c"/>
    <polygon points="33,10 37,10 35,16" fill="#ff8293"/>
  </svg>`,

  // 特別協賛：黄金の小判＆輝き
  great: `<svg class="wafu-svg" viewBox="0 0 48 48" aria-hidden="true">
    <ellipse cx="24" cy="25" rx="13" ry="18" fill="url(#kobanGrad)" stroke="#fff0b8" stroke-width="2"/>
    <defs>
      <linearGradient id="kobanGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff3b0"/>
        <stop offset="55%" stop-color="#f0b949"/>
        <stop offset="100%" stop-color="#b87718"/>
      </linearGradient>
    </defs>
    <line x1="15" y1="18" x2="33" y2="18" stroke="#8a5308" stroke-width="1.4" opacity="0.7"/>
    <line x1="14" y1="25" x2="34" y2="25" stroke="#8a5308" stroke-width="1.4" opacity="0.7"/>
    <line x1="15" y1="32" x2="33" y2="32" stroke="#8a5308" stroke-width="1.4" opacity="0.7"/>
    <circle cx="24" cy="25" r="4" fill="#fff5cc" stroke="#8a5308" stroke-width="1.2"/>
    <path d="M8 10 L10 6 L12 10 L16 12 L12 14 L10 18 L8 14 L4 12 Z" fill="#ffe694"/>
    <path d="M38 11 L39.5 8 L41 11 L44 12.5 L41 14 L39.5 17 L38 14 L35 12.5 Z" fill="#ffe694"/>
  </svg>`,

  // 通行人：急ぎ足の時計・笠シルエット
  bad: `<svg class="wafu-svg" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="25" r="15" fill="#1e2438" stroke="#ff9aa8" stroke-width="2"/>
    <path d="M24 15 V25 L31 29" fill="none" stroke="#ffd2d9" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M18 8 H30" stroke="#ff9aa8" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,

  // 危険キャラ：紅黒の警告木札
  hazard: `<svg class="wafu-svg" viewBox="0 0 48 48" aria-hidden="true">
    <polygon points="24,5 43,39 5,39" fill="#4d1020" stroke="#ff5c77" stroke-width="2.4" stroke-linejoin="round"/>
    <line x1="24" y1="16" x2="24" y2="28" stroke="#ffe5ea" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="24" cy="34" r="2.2" fill="#ffe5ea"/>
  </svg>`,
};

export const CH4_ITEM_SVG = {
  // 駅前ビラ（青）
  'station-flyer': `<svg class="wafu-svg ch4-svg" viewBox="0 0 56 56" aria-hidden="true">
    <rect x="10" y="7" width="36" height="42" rx="4" fill="#122b4d" stroke="#7ec8ff" stroke-width="2.2"/>
    <rect x="14" y="12" width="28" height="14" rx="2" fill="#1d4b82"/>
    <circle cx="28" cy="19" r="4.5" fill="none" stroke="#bfe6ff" stroke-width="1.6" stroke-dasharray="2.5 2"/>
    <circle cx="28" cy="19" r="1.8" fill="#ffe89c"/>
    <line x1="16" y1="32" x2="40" y2="32" stroke="#9fd8ff" stroke-width="2" stroke-linecap="round"/>
    <line x1="16" y1="38" x2="34" y2="38" stroke="#7ec8ff" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
    <line x1="16" y1="43" x2="28" y2="43" stroke="#7ec8ff" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>
  </svg>`,

  // 商店街ビラ（紅）
  'market-flyer': `<svg class="wafu-svg ch4-svg" viewBox="0 0 56 56" aria-hidden="true">
    <rect x="10" y="7" width="36" height="42" rx="4" fill="#471625" stroke="#ff8599" stroke-width="2.2"/>
    <path d="M10 17 H46" stroke="#ff8599" stroke-width="1.6"/>
    <path d="M18 17 V24 M28 17 V24 M38 17 V24" stroke="#ffb3c0" stroke-width="1.6"/>
    <circle cx="28" cy="34" r="7" fill="#7a2038" stroke="#ffd27d" stroke-width="1.6"/>
    <circle cx="28" cy="34" r="2.6" fill="#ffe6a0"/>
    <line x1="16" y1="12" x2="40" y2="12" stroke="#ffd2d9" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  // 丸提灯（朱橙）
  'round-lantern': `<svg class="wafu-svg ch4-svg" viewBox="0 0 56 56" aria-hidden="true">
    <line x1="28" y1="4" x2="28" y2="11" stroke="#f5d38c" stroke-width="2"/>
    <rect x="20" y="10" width="16" height="4" rx="1.5" fill="#1e1714" stroke="#f5d38c" stroke-width="1.2"/>
    <ellipse cx="28" cy="29" rx="16" ry="15" fill="#d9462f" stroke="#ffb38a" stroke-width="2"/>
    <ellipse cx="28" cy="29" rx="9" ry="14" fill="none" stroke="#ff9666" stroke-width="1.2" opacity="0.7"/>
    <path d="M13 24 Q28 27 43 24 M13 34 Q28 37 43 34" fill="none" stroke="#7d1f12" stroke-width="1.3" opacity="0.65"/>
    <circle cx="28" cy="29" r="5" fill="#ffe9a6" opacity="0.75"/>
    <rect x="21" y="43" width="14" height="4" rx="1.5" fill="#1e1714" stroke="#f5d38c" stroke-width="1.2"/>
    <line x1="28" y1="47" x2="28" y2="52" stroke="#f5d38c" stroke-width="2"/>
  </svg>`,

  // 長提灯（月金）
  'long-lantern': `<svg class="wafu-svg ch4-svg" viewBox="0 0 56 56" aria-hidden="true">
    <line x1="28" y1="3" x2="28" y2="8" stroke="#f5d38c" stroke-width="2"/>
    <rect x="21" y="8" width="14" height="3.5" rx="1.2" fill="#1e1714" stroke="#f5d38c" stroke-width="1.2"/>
    <rect x="18" y="11.5" width="20" height="33" rx="9" fill="#d69c36" stroke="#fff0b8" stroke-width="2"/>
    <path d="M18 19 Q28 21 38 19 M18 28 Q28 30 38 28 M18 37 Q28 39 38 37" fill="none" stroke="#85560c" stroke-width="1.2" opacity="0.6"/>
    <path d="M30 22 A6 6 0 1 0 30 34 A4.5 4.5 0 1 1 30 22 Z" fill="#fff8d6"/>
    <rect x="21" y="44.5" width="14" height="3.5" rx="1.2" fill="#1e1714" stroke="#f5d38c" stroke-width="1.2"/>
    <line x1="28" y1="48" x2="28" y2="53" stroke="#f5d38c" stroke-width="2"/>
  </svg>`,
};

export const CH4_THEME_CLASS = {
  'station-flyer': 'theme-blue',
  'market-flyer': 'theme-crimson',
  'round-lantern': 'theme-vermilion',
  'long-lantern': 'theme-gold',
};

/** 第5話・8月夕方のお祭り通り上部を飾る揺らめく提灯ガーランド */
export const LANTERN_GARLAND_SVG = `<svg class="garland-svg" viewBox="0 0 1200 130" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
  <defs>
    <radialGradient id="gGlowRed" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffd599" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="#e84a35" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#9e2014" stop-opacity="0.95"/>
    </radialGradient>
    <radialGradient id="gGlowWhite" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fffdf0" stop-opacity="0.98"/>
      <stop offset="65%" stop-color="#f7d894" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#c98c32" stop-opacity="0.92"/>
    </radialGradient>
    <filter id="lanGlow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="5" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <path d="M-20,18 Q300,72 600,34 Q900,72 1220,18" fill="none" stroke="#2c1d18" stroke-width="3.2"/>
  <g filter="url(#lanGlow)">
    ${[
      [90, 42, 'red'],
      [205, 55, 'white'],
      [325, 58, 'red'],
      [450, 48, 'white'],
      [750, 48, 'white'],
      [875, 58, 'red'],
      [995, 55, 'white'],
      [1110, 42, 'red'],
    ]
      .map(
        ([x, y, col], i) => `
      <g class="garland-lantern" style="animation-delay:${(i * 0.35).toFixed(2)}s">
        <line x1="${x}" y1="${y - 12}" x2="${x}" y2="${y}" stroke="#2c1d18" stroke-width="2"/>
        <rect x="${x - 8}" y="${y}" width="16" height="4" rx="1" fill="#1f1512"/>
        <ellipse cx="${x}" cy="${y + 20}" rx="15" ry="18" fill="url(#${col === 'red' ? 'gGlowRed' : 'gGlowWhite'})"/>
        <rect x="${x - 7}" y="${y + 36}" width="14" height="4" rx="1" fill="#1f1512"/>
      </g>`
      )
      .join('')}
  </g>
</svg>`;


/** 終演Cランク専用：クレーマーのおじさん（和風イラストSVG） */
export const COMPLAINER_PORTRAIT_SVG = `<svg class="complainer-svg" viewBox="0 0 180 180" aria-hidden="true">
  <defs>
    <radialGradient id="compBg" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="#5c1d2a"/>
      <stop offset="100%" stop-color="#1b0c14"/>
    </radialGradient>
  </defs>
  <rect x="4" y="4" width="172" height="172" rx="14" fill="url(#compBg)" stroke="#ff6b7d" stroke-width="2.5"/>
  <!-- 怒りマーク -->
  <path d="M132 28 Q138 36 130 42 M146 28 Q140 36 148 42 M132 48 Q139 42 146 48" fill="none" stroke="#ff7a8a" stroke-width="3.2" stroke-linecap="round"/>
  <!-- 体（甚平・腕組み） -->
  <path d="M34 176 Q40 124 90 122 Q140 124 146 176 Z" fill="#2c3347" stroke="#535d7a" stroke-width="2"/>
  <path d="M68 122 L90 150 L112 122" fill="none" stroke="#d9c6a3" stroke-width="3"/>
  <!-- 首・顔 -->
  <rect x="78" y="106" width="24" height="20" rx="6" fill="#e8b896"/>
  <ellipse cx="90" cy="78" rx="36" ry="40" fill="#f0c2a0" stroke="#9e6d4f" stroke-width="2"/>
  <!-- 白髪交じりの短髪 -->
  <path d="M54 70 Q54 34 90 32 Q126 34 126 70 Q116 52 90 52 Q64 52 54 70 Z" fill="#4f5666"/>
  <path d="M68 38 Q78 44 86 38 M96 38 Q106 44 114 40" stroke="#9aa3b5" stroke-width="2" fill="none"/>
  <!-- 吊り上がった太眉 -->
  <path d="M64 67 L84 74" stroke="#2d2f36" stroke-width="4.2" stroke-linecap="round"/>
  <path d="M116 67 L96 74" stroke="#2d2f36" stroke-width="4.2" stroke-linecap="round"/>
  <!-- ジト目 -->
  <ellipse cx="74" cy="80" rx="5.5" ry="3.5" fill="#fff"/>
  <circle cx="75" cy="80" r="2.2" fill="#1d1f26"/>
  <ellipse cx="106" cy="80" rx="5.5" ry="3.5" fill="#fff"/>
  <circle cx="105" cy="80" r="2.2" fill="#1d1f26"/>
  <!-- ほうれい線とへの字口 -->
  <path d="M66 94 Q68 100 66 104 M114 94 Q112 100 114 104" stroke="#b88463" stroke-width="1.6" fill="none"/>
  <path d="M77 101 Q90 93 103 101" fill="none" stroke="#5e2f24" stroke-width="3" stroke-linecap="round"/>
</svg>`;


/** 統一和風ラインSVG UIアイコン（OS絵文字を排除） */
export const UI_SVG = {
  soundOn: `<svg class="ui-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h3.5L11 4.5v11L6.5 12H3z"/><path d="M14 7.5a3.5 3.5 0 0 1 0 5"/><path d="M16.2 5.3a6.5 6.5 0 0 1 0 9.4"/></svg>`,
  soundOff: `<svg class="ui-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h3.5L11 4.5v11L6.5 12H3z"/><path d="M14 7.5l4 5m0-5l-4 5"/></svg>`,
  history: `<svg class="ui-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="12" height="13" rx="2"/><path d="M7 7.5h6M7 10.5h6M7 13.5h4"/></svg>`,
  skip: `<svg class="ui-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 5.5l5 4.5-5 4.5zM10.5 5.5l5 4.5-5 4.5z"/></svg>`,
  back: `<svg class="ui-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5"/></svg>`,
  close: `<svg class="ui-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5.5 5.5l9 9m0-9l-9 9"/></svg>`,
  retry: `<svg class="ui-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10a5.5 5.5 0 1 1 1.6 3.9"/><path d="M4.5 5.8V10h4.2"/></svg>`,
  spark: `<svg class="ui-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M10 2.5v3M10 14.5v3M2.5 10h3M14.5 10h3M4.7 4.7l2.1 2.1M13.2 13.2l2.1 2.1M15.3 4.7l-2.1 2.1M6.8 13.2l-2.1 2.1"/><circle cx="10" cy="10" r="2.1" fill="currentColor" stroke="none"/></svg>`,
  ruby: `<svg class="ui-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 4.2h9"/><path d="M4.5 9.2h11M10 6.8v9.4"/><path d="M6.2 15.8c1.4-1.8 2.8-3.8 3.8-5.6 1 1.8 2.4 3.8 3.8 5.6"/></svg>`,
};

/** ステータスボード4項目用の和風紋章SVGアイコン */
export const STATUS_ICON_SVG = {
  // 花火の数：導火線つき打ち上げ玉
  shots: `<svg class="sb-ico-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="17" cy="21" r="10.5" fill="rgba(245,211,140,0.16)" stroke="#f5d38c" stroke-width="1.8"/>
    <path d="M10.5 17.5 Q17 21 23.5 17.5 M10.5 24.5 Q17 21 23.5 24.5" stroke="#f5d38c" stroke-width="1.2" opacity="0.7"/>
    <path d="M22.5 12 Q25 8 29 8.5" stroke="#ffd27d" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M29.5 5.5 L30.3 7.7 L32.5 8.5 L30.3 9.3 L29.5 11.5 L28.7 9.3 L26.5 8.5 L28.7 7.7 Z" fill="#ffe9a6"/>
  </svg>`,
  // 花火の品目：八方菊花火
  variety: `<svg class="sb-ico-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <g stroke="#8be5c2" stroke-width="1.8" stroke-linecap="round">
      <line x1="18" y1="5" x2="18" y2="12"/><line x1="18" y1="24" x2="18" y2="31"/>
      <line x1="5" y1="18" x2="12" y2="18"/><line x1="24" y1="18" x2="31" y2="18"/>
      <line x1="8.8" y1="8.8" x2="13.8" y2="13.8"/><line x1="22.2" y1="22.2" x2="27.2" y2="27.2"/>
      <line x1="27.2" y1="8.8" x2="22.2" y2="13.8"/><line x1="13.8" y1="22.2" x2="8.8" y2="27.2"/>
    </g>
    <circle cx="18" cy="18" r="3.4" fill="#ffe39b"/>
  </svg>`,
  // 大玉の数：尺玉の二重輪
  big: `<svg class="sb-ico-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="12.5" stroke="#f5d38c" stroke-width="1.6" stroke-dasharray="3.5 3"/>
    <circle cx="18" cy="18" r="7.5" fill="rgba(255,130,147,0.18)" stroke="#ff9aa8" stroke-width="1.8"/>
    <circle cx="18" cy="18" r="2.6" fill="#fff0b8"/>
  </svg>`,
  // 観客動員数：お祭り提灯
  crowd: `<svg class="sb-ico-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <line x1="18" y1="4" x2="18" y2="8" stroke="#f5d38c" stroke-width="1.8"/>
    <rect x="13" y="8" width="10" height="2.6" rx="1" fill="#f5d38c"/>
    <ellipse cx="18" cy="19" rx="9.5" ry="9" fill="rgba(232,74,53,0.32)" stroke="#ffb088" stroke-width="1.8"/>
    <path d="M10 16 Q18 18 26 16 M10 22 Q18 24 26 22" stroke="#ffb088" stroke-width="1.2" opacity="0.75"/>
    <rect x="13.5" y="27.5" width="9" height="2.6" rx="1" fill="#f5d38c"/>
    <line x1="18" y1="30" x2="18" y2="33" stroke="#f5d38c" stroke-width="1.6"/>
  </svg>`,
};
