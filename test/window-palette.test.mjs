import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createSettingsMiniDom } from './helpers/mini-dom.mjs';

const require = createRequire(import.meta.url);
const cdp = require('../cdp.js');
const i18nLocales = require('../i18n-locales.js');
const settingsPanel = require('../settings-panel.js');
const uiMainFactory = require('../ui-runtime.js');

test('windowPalettes config validation, applyWindowPaletteUpdate, and silent legacy lightPalette compatibility', () => {
  assert.equal(cdp.validateConfigEntry('windowPalettes', {}), true);
  assert.equal(
    cdp.validateConfigEntry('windowPalettes', { local: 'obsidian', 'ssh:10.37.100.48': 'warm', 'ssh:dev': 'claude' }),
    true
  );
  assert.equal(cdp.validateConfigEntry('windowPalettes', 'obsidian'), false);
  assert.equal(cdp.validateConfigEntry('windowPalettes', ['obsidian']), false);
  assert.equal(cdp.validateConfigEntry('windowPalettes', { local: 'invalid-pal' }), false);
  assert.equal(cdp.validateConfigEntry('windowPalettes', { '': 'obsidian' }), false);
  assert.equal(cdp.validateConfigEntry('windowPalettes', { ['__proto__']: 'obsidian' }), false);

  const migrated = cdp.reconcileConfigAliases({
    palette: 'claude',
    lightPalette: 'iris-md',
    windowPalettes: { local: 'claude', 'ssh:10.37.100.48': 'ember-md', bad: 'nope' },
  });
  assert.equal(migrated.palette, 'warm');
  assert.equal('lightPalette' in migrated, false);
  assert.deepEqual(migrated.windowPalettes, { local: 'warm', 'ssh:10.37.100.48': 'ember-md' });

  let map = cdp.applyWindowPaletteUpdate({}, 'local', 'claude');
  assert.deepEqual(map, { local: 'warm' });
  map = cdp.applyWindowPaletteUpdate(map, 'ssh:10.37.100.48', 'iris-md');
  assert.deepEqual(map, { local: 'warm', 'ssh:10.37.100.48': 'iris-md' });
  map = cdp.applyWindowPaletteUpdate(map, 'local', 'follow');
  assert.deepEqual(map, { 'ssh:10.37.100.48': 'iris-md' });
  assert.equal(cdp.applyWindowPaletteUpdate(map, '', 'warm'), null);
  assert.equal(cdp.applyWindowPaletteUpdate(map, 'local', 'bad'), null);
});

function createRuntimeEnv({ sshRemote = null, title = 'Antigravity', sessionInit = {}, config = {} } = {}) {
  const { doc: document } = createSettingsMiniDom();
  const window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, setTimeout, clearTimeout };
  document.title = title;
  document.addEventListener = () => {};
  document.removeEventListener = () => {};
  const ssMap = new Map(Object.entries(sessionInit));
  const lsMap = new Map();
  const sentPayloads = [];

  window.sessionStorage = {
    getItem: (k) => (ssMap.has(k) ? ssMap.get(k) : null),
    setItem: (k, v) => { ssMap.set(k, String(v)); },
    removeItem: (k) => { ssMap.delete(k); },
  };
  window.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => { lsMap.set(k, String(v)); },
    removeItem: (k) => { lsMap.delete(k); },
  };
  window.__agPrismSetting = (raw) => {
    sentPayloads.push(JSON.parse(raw));
  };
  if (sshRemote) window.sshRemote = sshRemote;

  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevLs = globalThis.localStorage;
  const prevMo = globalThis.MutationObserver;
  globalThis.window = window;
  globalThis.document = document;
  globalThis.localStorage = window.localStorage;
  globalThis.MutationObserver = class { observe() {} disconnect() {} takeRecords() { return []; } };

  try {
    uiMainFactory({
      ...cdp.DEFAULT_CONFIG,
      palette: 'obsidian',
      motionLevel: 'off',
      homeLayout: 'off',
      mascot: 'off',
      telemetryModule: 'off',
      effortSliderModule: 'off',
      omniModule: 'off',
      sidebarRestyle: false,
      composerRestyle: false,
      binding: '__agPrismSetting',
      ...config,
    });
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.localStorage = prevLs;
    globalThis.MutationObserver = prevMo;
  }

  return { document, window, ssMap, sentPayloads, api: window.__agPrism };
}

test('ui-runtime resolves local vs ssh:<host> envKey, isolates sessionStorage across windows, and clears on follow', async () => {
  // 1. Local window falls back to global palette, then windowPalettes.local
  const localEnv = createRuntimeEnv({
    config: { palette: 'obsidian', windowPalettes: { 'ssh:10.37.100.48': 'ember-md' } },
  });
  try {
    assert.equal(localEnv.api.getState().windowEnvKey, 'local');
    assert.equal(localEnv.api.getState().effectivePalette, 'obsidian');
    assert.equal(localEnv.document.documentElement.getAttribute('data-ag-cs-palette'), 'obsidian');
  } finally {
    localEnv.api.destroy();
  }

  // 2. SSH window asynchronously resolves currentHost and applies ssh:<host> palette
  const sshEnv = createRuntimeEnv({
    sshRemote: {
      kind: 'ssh',
      getState: async () => ({ currentHost: '10.37.100.48' }),
    },
    config: { palette: 'obsidian', windowPalettes: { 'ssh:10.37.100.48': 'ember-md', local: 'warm' } },
  });
  try {
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(sshEnv.api.getState().windowEnvKey, 'ssh:10.37.100.48');
    assert.equal(sshEnv.api.getState().effectivePalette, 'ember-md');
    assert.equal(sshEnv.document.documentElement.getAttribute('data-ag-cs-palette'), 'ember-md');
  } finally {
    sshEnv.api.destroy();
  }

  // 3. Two local windows: Window B has sessionStorage override and is NOT overwritten by broadcastConfigRefresh from Window A
  const winB = createRuntimeEnv({
    sessionInit: { agPrismWindowPalette: 'iris-md' },
    config: { palette: 'obsidian', windowPalettes: { local: 'iris-md' } },
  });
  try {
    assert.equal(winB.api.getState().effectivePalette, 'iris-md');
    // Simulate broadcastConfigRefresh when Window A switched local to 'warm'
    winB.api.refreshConfig({
      __fromFile: true,
      palette: 'obsidian',
      windowPalettes: { local: 'warm' },
    });
    assert.equal(winB.api.getState().effectivePalette, 'iris-md');
    assert.equal(winB.document.documentElement.getAttribute('data-ag-cs-palette'), 'iris-md');

    // Selecting 'follow' clears sessionStorage, deletes windowPalettes.local, sends CDP binding, and falls back to cfg.palette
    winB.window.__agPrismSettingsPanel = settingsPanel;
    winB.window.__agCsLocales = i18nLocales;
    const prevWin2 = globalThis.window;
    const prevDoc2 = globalThis.document;
    globalThis.window = winB.window;
    globalThis.document = winB.document;
    try {
      winB.api.sync();
      if (!winB.document.querySelector('[data-ag-cs-row="windowPalette"]')) {
        winB.document.querySelector('[data-ag-cs-fold-toggle]')?.click();
      }
      const wpRow = winB.document.querySelector('[data-ag-cs-row="windowPalette"]');
      assert.ok(wpRow, 'Expected windowPalette row');
      const followBtn = wpRow.querySelectorAll('button').find((b) => b.getAttribute('data-ag-cs-val') === '"follow"');
      assert.ok(followBtn, 'Expected follow button in windowPalette row');
      followBtn.click();
    } finally {
      globalThis.window = prevWin2;
      globalThis.document = prevDoc2;
    }

    assert.equal(winB.ssMap.has('agPrismWindowPalette'), false);
    assert.equal(winB.api.getState().effectivePalette, 'obsidian');
    assert.equal(winB.document.documentElement.getAttribute('data-ag-cs-palette'), 'obsidian');
    assert.deepEqual(winB.sentPayloads.at(-1).key, 'windowPalette');
    assert.equal(winB.sentPayloads.at(-1).envKey, 'local');
    assert.equal(winB.sentPayloads.at(-1).value, 'follow');
  } finally {
    winB.api.destroy();
  }
});

test('settings-panel renders windowPalette first with dynamic env subtitle and 8-language i18n without CJK leaks', () => {
  const CJK_RE = /[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/;
  const runtimeKeySet = new Set(i18nLocales.RUNTIME_UI_KEYS);
  const keys = ['setWindowPaletteTitle', 'setWindowPaletteDesc', 'winEnvLocal', 'optFollowPalette', 'setPaletteTitle', 'setPaletteDesc'];
  for (const k of keys) {
    assert.equal(runtimeKeySet.has(k), false, `Key ${k} must not bloat RUNTIME_UI_KEYS`);
  }
  for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr']) {
    const ui = i18nLocales.getUiStrings(lang);
    for (const k of keys) {
      assert.ok(typeof ui[k] === 'string' && ui[k].trim().length > 0, `Missing ${k} for ${lang}`);
      if (['en', 'es', 'fr', 'de', 'tr'].includes(lang)) {
        assert.equal(CJK_RE.test(ui[k]), false, `CJK leak in ${lang}.${k}: ${ui[k]}`);
      }
    }
  }

  const { doc: document } = createSettingsMiniDom();

  const prevDoc = globalThis.document;
  globalThis.document = document;
  try {
    let curEnv = 'ssh:10.37.100.48';
    settingsPanel.mountOrSyncSettingsSection({
      version: '1.0.8-beta.3',
      getLang: () => 'zh-CN',
      uiText: (l) => i18nLocales.getUiStrings(l),
      isZh: () => true,
      formatSettingsSummary: () => 'Obsidian',
      resolveSettingRowActiveValue: (k) => (k === 'windowPalette' ? 'warm' : 'obsidian'),
      getWindowEnvKey: () => curEnv,
      getEffectivePalette: () => 'warm',
      getThoughtTranslateMode: () => 'off',
      saveSetting: () => {},
      getConfig: () => ({ palette: 'obsidian' }),
      runGuardedMut: (fn) => fn(),
    });
    const rows = document.querySelectorAll('[data-ag-cs-row]').map((r) => r.getAttribute('data-ag-cs-row'));
    assert.equal(rows[0], 'windowPalette');
    assert.equal(rows[1], 'palette');
    assert.equal(document.querySelector('[data-ag-cs-row="lightPalette"]'), null);
    const wpRow1 = document.querySelector('[data-ag-cs-row="windowPalette"]');
    const wpDesc1 = wpRow1.querySelectorAll('span').find((s) => s.getAttribute('data-k') === 'd');
    assert.ok(wpDesc1.textContent.includes('SSH: 10.37.100.48'));

    curEnv = 'local';
    settingsPanel.mountOrSyncSettingsSection({
      version: '1.0.8-beta.3',
      getLang: () => 'zh-CN',
      uiText: (l) => i18nLocales.getUiStrings(l),
      isZh: () => true,
      formatSettingsSummary: () => 'Obsidian',
      resolveSettingRowActiveValue: (k) => (k === 'windowPalette' ? 'follow' : 'obsidian'),
      getWindowEnvKey: () => curEnv,
      getEffectivePalette: () => 'obsidian',
      getThoughtTranslateMode: () => 'off',
      saveSetting: () => {},
      getConfig: () => ({ palette: 'obsidian' }),
      runGuardedMut: (fn) => fn(),
    });
    const wpRow2 = document.querySelector('[data-ag-cs-row="windowPalette"]');
    const wpDesc2 = wpRow2.querySelectorAll('span').find((s) => s.getAttribute('data-k') === 'd');
    assert.ok(wpDesc2.textContent.includes('本地窗口'));

    // Also verify English local subtitle
    const { doc: docEn } = createSettingsMiniDom();
    globalThis.document = docEn;
    settingsPanel.mountOrSyncSettingsSection({
      version: '1.0.8-beta.3',
      getLang: () => 'en',
      uiText: (l) => i18nLocales.getUiStrings(l),
      isZh: () => false,
      formatSettingsSummary: () => 'Obsidian',
      resolveSettingRowActiveValue: (k) => (k === 'windowPalette' ? 'follow' : 'obsidian'),
      getWindowEnvKey: () => 'local',
      getEffectivePalette: () => 'obsidian',
      getThoughtTranslateMode: () => 'off',
      saveSetting: () => {},
      getConfig: () => ({ palette: 'obsidian' }),
      runGuardedMut: (fn) => fn(),
    });
    const wpRowEn = docEn.querySelector('[data-ag-cs-row="windowPalette"]');
    const wpDescEn = wpRowEn.querySelectorAll('span').find((s) => s.getAttribute('data-k') === 'd');
    assert.ok(wpDescEn.textContent.includes('(Local)'));
  } finally {
    globalThis.document = prevDoc;
  }
});
