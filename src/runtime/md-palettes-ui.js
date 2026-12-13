// MD palettes & per-window palette UI helper for Settings Control Center
(function (root, factory) {
  const api = factory();
  if (root) root.__agMdUi = api;
  if (typeof window !== 'undefined' && window && window !== root) {
    window.__agMdUi = api;
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const PALS = Object.freeze([
    'obsidian',
    'host',
    'warm',
    'iris-md',
    'ember-md',
    'grove-md',
    'ocean-md',
    't3-chat-md',
    't3-code-md',
  ]);
  const SCHEMA = Object.freeze({
    palette: { allowed: PALS, default: 'obsidian', aliases: { claude: 'warm' } },
    windowPalette: { allowed: ['follow', ...PALS], default: 'follow', aliases: { claude: 'warm' } },
  });

  const mdPalOpts = (u) => [
    ['iris-md', u.optIrisMd || 'Iris (Markdown)'],
    ['ember-md', u.optEmberMd || 'Ember (Markdown)'],
    ['grove-md', u.optGroveMd || 'Grove (Markdown)'],
    ['ocean-md', u.optOceanMd || 'Ocean (Markdown)'],
    ['t3-chat-md', u.optT3ChatMd || 'T3 Chat (Markdown)'],
    ['t3-code-md', u.optT3CodeMd || 'T3 Code (Markdown)'],
  ];

  const fmtDesc = (u, getEnv) => {
    const envKey = typeof getEnv === 'function' ? getEnv() : 'local';
    const envLbl = envKey === 'local'
      ? (u.winEnvLocal || 'Local')
      : String(envKey).startsWith('ssh:')
        ? 'SSH: ' + String(envKey).slice(4)
        : 'SSH';
    return String(u.setWindowPaletteDesc || 'Applies only to this window ({env})').replace('{env}', envLbl);
  };

  function patch(rowDefs, groups, u, opts) {
    if (!rowDefs || !groups || !rowDefs.palette) return;
    const baseOpts = rowDefs.palette.opts || [];
    const seen = new Set(baseOpts.map((o) => o[0]));
    const fullOpts = [...baseOpts];
    for (const pair of mdPalOpts(u || {})) {
      if (!seen.has(pair[0])) fullOpts.push(pair);
    }
    rowDefs.palette.opts = fullOpts;
    rowDefs.windowPalette = {
      key: 'windowPalette',
      title: (u && u.setWindowPaletteTitle) || 'Current Window Theme',
      desc: fmtDesc(u || {}, opts && opts.getWindowEnvKey),
      opts: [['follow', (u && u.optFollowPalette) || 'Follow Global Default'], ...fullOpts],
    };
    const appGrp = groups[0];
    if (appGrp && Array.isArray(appGrp.keys) && !appGrp.keys.includes('windowPalette')) {
      appGrp.keys.unshift('windowPalette');
    }
  }

  function sync(rootEl, ctx) {
    if (!rootEl || !ctx) return;
    const { qs, K_TC, effVal, u, opts, l, isLightTheme } = ctx;
    const wpRow = qs(rootEl, '[data-ag-cs-row="windowPalette"]');
    const wpDescEl = wpRow ? qs(wpRow, 'span[data-k="d"]') : null;
    if (wpDescEl) {
      const wpText = fmtDesc(u || {}, opts && opts.getWindowEnvKey);
      if (wpDescEl[K_TC] !== wpText) wpDescEl[K_TC] = wpText;
    }
    const lpDescEl = qs(rootEl, '[data-ag-cs-row="lightPreset"] [data-k="d"]');
    if (lpDescEl && typeof effVal === 'function') {
      const winPal = effVal('windowPalette', l);
      const getEff = opts && opts.getEffectivePalette;
      const curPal = typeof getEff === 'function' ? getEff() : (winPal && winPal !== 'follow' ? winPal : effVal('palette', l));
      let lpText = (u && u.setLightPresetDesc) || '';
      if (!isLightTheme && u && u.lightPresetHintDark) lpText = u.lightPresetHintDark;
      else if (isLightTheme && curPal === 'warm' && u && u.lightPresetHintWarm) lpText = u.lightPresetHintWarm;
      else if (isLightTheme && curPal === 'host' && u && u.lightPresetHintHost) lpText = u.lightPresetHintHost;
      if (lpDescEl[K_TC] !== lpText) lpDescEl[K_TC] = lpText;
    }
  }

  return { PALS, SCHEMA, fmtDesc, patch, sync };
});
