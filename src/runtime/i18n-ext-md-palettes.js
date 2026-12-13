// 9-locale extension dictionary for MD palettes & per-window theme overrides
// Locales order: ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr']
(function (root, factory) {
  const api = factory();
  if (root) root.__agPrismI18nExtMd = api;
  if (typeof window !== 'undefined' && window && window !== root) {
    window.__agPrismI18nExtMd = api;
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const LOCALES = Object.freeze(['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr']);
  const LOCALE_INDEX = Object.freeze(Object.fromEntries(LOCALES.map((l, i) => [l, i])));

  const TABLE = Object.freeze({
    setWindowPaletteTitle: [
      '当前窗口主题',
      '目前視窗主題',
      'Current Window Theme',
      '現在のウィンドウテーマ',
      '현재 창 테마',
      'Tema de esta ventana',
      'Thème de cette fenêtre',
      'Aktuelles Fensterthema',
      'Geçerli Pencere Teması',
    ],
    setWindowPaletteDesc: [
      '仅作用于当前窗口（{env}）',
      '僅作用於目前視窗（{env}）',
      'Applies only to this window ({env})',
      '現在のウィンドウのみに適用（{env}）',
      '현재 창에만 적용 ({env})',
      'Solo se aplica a esta ventana ({env})',
      'S’applique uniquement à cette fenêtre ({env})',
      'Gilt nur für dieses Fenster ({env})',
      'Yalnızca bu pencereye uygulanır ({env})',
    ],
    winEnvLocal: [
      '本地窗口',
      '本機視窗',
      'Local',
      'ローカル',
      '로컬',
      'Local',
      'Local',
      'Lokal',
      'Yerel',
    ],
    setPaletteTitle: [
      '全局默认主题',
      '全域預設主題',
      'Global Default Theme',
      'グローバル既定テーマ',
      '전역 기본 테마',
      'Tema global predeterminado',
      'Thème global par défaut',
      'Globaler Standardstil',
      'Genel Varsayılan Tema',
    ],
    setPaletteDesc: [
      '作为新窗口及选「跟随全局默认」时的默认主题。',
      '作為新視窗與選「跟隨全域預設」時的預設主題。',
      'Default theme for new windows and windows set to Follow Global Default.',
      '新規ウィンドウや「グローバル既定に従う」選択時の既定配色です。',
      '새 창 및 "전역 기본값 따르기" 선택 시 적용되는 기본 테마입니다.',
      'Tema predeterminado para ventanas nuevas o en «Seguir predeterminado».',
      'Thème par défaut des nouvelles fenêtres ou en mode « Suivre le défaut ».',
      'Standarddesign für neue Fenster oder bei «Globalem Standard folgen».',
      'Yeni pencereler ve "Genel Varsayılanı İzle" seçeneği için varsayılan tema.',
    ],
    optFollowPalette: [
      '跟随全局默认',
      '跟隨全域預設',
      'Follow Global Default',
      'グローバル既定に従う',
      '전역 기본값 따르기',
      'Seguir predeterminado',
      'Suivre le défaut',
      'Globalem Standard folgen',
      'Genel Varsayılanı İzle',
    ],
    optIrisMd: Array(9).fill('Iris (Markdown)'),
    optEmberMd: Array(9).fill('Ember (Markdown)'),
    optGroveMd: Array(9).fill('Grove (Markdown)'),
    optOceanMd: Array(9).fill('Ocean (Markdown)'),
    optT3ChatMd: Array(9).fill('T3 Chat (Markdown)'),
    optT3CodeMd: Array(9).fill('T3 Code (Markdown)'),
  });

  function normalizeLocale(lang) {
    const raw = typeof lang === 'string' ? lang.trim().toLowerCase().replace(/_/g, '-') : '';
    if (!raw || raw === 'auto') return 'en';
    if (raw === 'zh-tw' || raw === 'zh-hk' || raw === 'zh-mo' || raw === 'zh-hant' || raw.startsWith('zh-hant-')) return 'zh-TW';
    if (raw === 'zh' || raw === 'zh-cn' || raw === 'zh-hans' || raw.startsWith('zh-') || raw === 'yue' || raw.startsWith('yue-')) return 'zh-CN';
    if (raw === 'ja' || raw.startsWith('ja-')) return 'ja';
    if (raw === 'ko' || raw.startsWith('ko-')) return 'ko';
    if (raw === 'es' || raw.startsWith('es-')) return 'es';
    if (raw === 'fr' || raw.startsWith('fr-')) return 'fr';
    if (raw === 'de' || raw.startsWith('de-')) return 'de';
    if (raw === 'tr' || raw.startsWith('tr-') || raw === 'turkish' || raw === 'türkçe' || raw === 'turkce') return 'tr';
    return 'en';
  }

  function getStrings(lang) {
    const idx = LOCALE_INDEX[normalizeLocale(lang)] ?? 2;
    const out = {};
    for (const key of Object.keys(TABLE)) out[key] = TABLE[key][idx];
    return out;
  }

  function mergeIntoUiStrings(baseUi, lang) {
    return Object.assign({}, baseUi || {}, getStrings(lang));
  }

  return { LOCALES, TABLE, normalizeLocale, getStrings, mergeIntoUiStrings };
});
