import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const MODULE_PATH = path.join(ROOT, 'src', 'runtime', 'md-palettes-css.js');
const mod = require(MODULE_PATH);
const sourceText = fs.readFileSync(MODULE_PATH, 'utf8');

function normVal(v) {
  return String(v || '')
    .trim()
    .replace(/\s*!important\s*$/i, ' !important')
    .replace(/\s*,\s*/g, ',')
    .replace(/\s+/g, ' ');
}

function parseFlatCssRules(css) {
  const rules = [];
  let i = 0;
  const n = css.length;
  while (i < n) {
    while (i < n && /\s/.test(css[i])) i += 1;
    if (i >= n) break;
    let selStart = i;
    while (i < n && css[i] !== '{') {
      if (css[i] === '\'' || css[i] === '"') {
        const q = css[i++];
        while (i < n && css[i] !== q) {
          if (css[i] === '\\') i += 1;
          i += 1;
        }
      }
      i += 1;
    }
    if (i >= n) break;
    const selector = css.slice(selStart, i).trim();
    i += 1; // skip '{'
    const bodyStart = i;
    let depth = 1;
    while (i < n && depth > 0) {
      const ch = css[i];
      if (ch === '\'' || ch === '"') {
        const q = ch;
        i += 1;
        while (i < n && css[i] !== q) {
          if (css[i] === '\\') i += 1;
          i += 1;
        }
      } else if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
      i += 1;
    }
    const body = css.slice(bodyStart, i);
    i += 1; // skip '}'

    const decls = new Map();
    let dStart = 0;
    let parenDepth = 0;
    for (let j = 0; j <= body.length; j += 1) {
      const ch = j < body.length ? body[j] : ';';
      if (ch === '\'' || ch === '"') {
        const q = ch;
        j += 1;
        while (j < body.length && body[j] !== q) {
          if (body[j] === '\\') j += 1;
          j += 1;
        }
        continue;
      }
      if (ch === '(') parenDepth += 1;
      else if (ch === ')' && parenDepth > 0) parenDepth -= 1;
      else if (ch === ';' && parenDepth === 0) {
        const part = body.slice(dStart, j).trim();
        dStart = j + 1;
        if (!part) continue;
        const colon = part.indexOf(':');
        if (colon > 0) {
          const prop = part.slice(0, colon).trim();
          const val = part.slice(colon + 1).trim();
          decls.set(prop, val);
        }
      }
    }
    rules.push({ selector, body, decls });
  }
  return rules;
}

function splitTopLevelSelectors(selectorText) {
  const out = [];
  let start = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  for (let i = 0; i < selectorText.length; i += 1) {
    const ch = selectorText[i];
    if (ch === '\'' || ch === '"') {
      const q = ch;
      i += 1;
      while (i < selectorText.length && selectorText[i] !== q) {
        if (selectorText[i] === '\\') i += 1;
        i += 1;
      }
      continue;
    }
    if (ch === '(') parenDepth += 1;
    else if (ch === ')' && parenDepth > 0) parenDepth -= 1;
    else if (ch === '[') bracketDepth += 1;
    else if (ch === ']' && bracketDepth > 0) bracketDepth -= 1;
    else if (ch === ',' && parenDepth === 0 && bracketDepth === 0) {
      out.push(selectorText.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = selectorText.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

function collectDeclsMatching(rules, predicate) {
  const merged = new Map();
  for (const rule of rules) {
    const parts = splitTopLevelSelectors(rule.selector);
    if (parts.some(predicate)) {
      for (const [k, v] of rule.decls.entries()) {
        merged.set(k, v);
      }
    }
  }
  return merged;
}

function getPaletteRule(rules, palette, mode) {
  const exactAttr = `[data-ag-cs-palette="${palette}"]`;
  const modeToken = mode === 'dark' ? ':not([data-ag-cs-theme="light"])' : '[data-ag-cs-theme="light"]';
  return rules.filter((r) => {
    const parts = splitTopLevelSelectors(r.selector);
    return parts.some((s) => {
      if (!s.includes(exactAttr)) return false;
      if (s.includes(`:not(${exactAttr}`)) return false;
      if (mode === 'dark') return s.includes(':not([data-ag-cs-theme="light"])');
      return s.includes(modeToken) && !s.includes(':not([data-ag-cs-theme="light"])');
    });
  });
}

// Ground truth from git show 70694b9:style.css lines 861-866
const GROUND_TRUTH_PALETTES = {
  'iris-md': {
    dark: {
      p0: 'oklch(.226 .031 293.74)',
      p1: '#272139',
      p4: '#383443',
      p6: '#4d4366',
      p7: '#362d51',
      p9: '#9690a1',
      pc: '#9d7df2',
      m1: '#DDD6FE',
      m2: '#C4B5FD',
      m3: '#A78BFA',
    },
    light: {
      p0: '#f8f7f9',
      p1: '#edeaf4',
      p4: '#f0eff2',
      p6: '#d6d1de',
      p9: '#726874',
      pc: '#7253b9',
      m1: '#4C1D95',
      m2: '#5B21B6',
      m3: '#7253B9',
    },
  },
  'ember-md': {
    dark: {
      p0: '#291e1a',
      p1: '#39281f',
      p4: '#433835',
      p6: '#664c3f',
      p7: '#513728',
      p9: '#a59996',
      pc: '#f09a64',
      m1: '#FED7AA',
      m2: '#FDBA74',
      m3: '#FB923C',
    },
    light: {
      p0: '#f9f7f5',
      p1: '#f3eae5',
      p4: '#f1efee',
      p6: '#ddd2ce',
      p9: '#74686f',
      pc: '#ae552a',
      m1: '#7C2D12',
      m2: '#9A3412',
      m3: '#AE552A',
    },
  },
  'grove-md': {
    dark: {
      p0: '#1b2821',
      p1: '#21362b',
      p4: '#36413c',
      p6: '#415f4f',
      p7: '#2a4b39',
      p9: '#9da5a2',
      pc: '#69d69a',
      m1: '#BBF7D0',
      m2: '#86EFAC',
      m3: '#4ADE80',
    },
    light: {
      p0: '#f3f7f4',
      p1: '#e2ede7',
      p4: '#ecefed',
      p6: '#cbd5d1',
      p9: '#6e696f',
      pc: '#1b7d50',
      m1: '#14532D',
      m2: '#166534',
      m3: '#1B7D50',
    },
  },
  'ocean-md': {
    dark: {
      p0: '#17212b',
      p1: '#1e2d3b',
      p4: '#333b45',
      p6: '#405567',
      p7: '#293f52',
      p9: '#969ca6',
      pc: '#70b9ee',
      m1: '#BAE6FD',
      m2: '#7DD3FC',
      m3: '#60A5FA',
    },
    light: {
      p0: '#f5f7f8',
      p1: '#e4ecf2',
      p4: '#edeff1',
      p6: '#cdd4dc',
      p9: '#6f6873',
      pc: '#2672af',
      m1: '#12406A',
      m2: '#1B5688',
      m3: '#2672AF',
    },
  },
  't3-chat-md': {
    dark: {
      p0: '#1f1a24',
      p1: '#171018',
      p4: '#2c2631',
      p6: '#27242c',
      p7: '#362d3d',
      p9: '#e7d0dd',
      pc: '#a3004c',
      pf: '#f9f8fb',
      pg: '#fbd0e8',
      ph: '#9d174d',
      pi: '#f59e0b',
      m1: '#FBCFE8',
      m2: '#F9A8D4',
      m3: '#F472B6',
    },
    light: {
      p0: '#fdf7fd',
      p1: '#f2e1f4',
      p4: '#fdfafd',
      p6: '#eee1ed',
      p7: '#f1c4e6',
      p9: '#8d1255',
      pc: '#db2777',
      pf: '#501854',
      pg: '#fff',
      ph: '#f7086c',
      pi: '#f59e0b',
      m1: '#831843',
      m2: '#9D174D',
      m3: '#BE185D',
      mm: '#DB2777',
    },
  },
  't3-code-md': {
    dark: {
      p0: '#000',
      p1: '#000',
      p4: '#111',
      p6: '#ffffff14',
      p7: '#ffffff08',
      p9: '#a3a3a3',
      pc: 'oklch(57.1% .21 264)',
      pf: '#fff',
      ph: '#fb414a',
      m1: '#BFDBFE',
      m2: '#93C5FD',
      m3: '#60A5FA',
    },
    light: {
      m1: '#1E3A8A',
      m2: '#1E40AF',
      m3: '#1D4ED8',
      mm: '#2563EB',
    },
  },
};

// Shared palette tokens from git show 70694b9:style.css lines 103-121
const SHARED_PALETTE_TOKENS = [
  ['--glass', 'var(--ag-cs-popover-bg,var(--card)) !important'],
  ['--glass-border', 'var(--card-border) !important'],
  ['--home-glow', 'transparent !important'],
  ['--glass-highlight', 'var(--ag-cs-specular) !important'],
  ['--glass-shadow', 'var(--_gs) !important'],
  ['--nux-chip-shadow', 'var(--_cp) !important'],
  ['--onyx-frame', 'var(--sidebar) !important'],
  ['--onyx-well', 'var(--content) !important'],
  ['--onyx-raised', 'var(--card) !important'],
  ['--onyx-selected', 'var(--_ss) !important'],
  ['--onyx-key', 'var(--ag-cs-tonal-3) !important'],
  ['--shell-canvas', 'var(--sidebar) !important'],
  ['--card-edge', 'var(--card-border) !important'],
  ['--fg-cursor', 'var(--primary) !important'],
  ['--focus-ring-color', 'color-mix(in srgb,var(--primary) 42%,transparent) !important'],
  ['--nux-focus-ring', 'color-mix(in srgb,var(--primary) 52%,transparent) !important'],
  ['--focus-ring-offset-color', 'var(--background) !important'],
  ['--bg-selection', 'color-mix(in srgb,var(--primary) 24%,transparent) !important'],
  ['--rt-color-dark', 'var(--ag-cs-tonal-4) !important'],
  ['--rt-color-white', 'var(--foreground) !important'],
  ['--rt-color-info', '#4285F4 !important'],
  ['--rt-color-success', '#34A853 !important'],
  ['--rt-color-warning', '#FBBC04 !important'],
  ['--rt-color-error', '#EA4335 !important'],
  ['--_cv', 'var(--content)'],
  ['--ag-cs-sidebar', 'var(--sidebar)'],
  ['--_tb', 'color-mix(in srgb,var(--foreground) 3.4%,var(--card))'],
  ['--_td', 'color-mix(in srgb,var(--foreground) 9.5%,transparent)'],
  ['--_pd', 'var(--card-border)'],
  ['--ag-cs-border-1', 'var(--border)'],
  ['--ag-cs-border-2', 'var(--card-border)'],
  ['--ag-cs-hover-wash', 'var(--_sv)'],
  ['--_aw', 'color-mix(in srgb,var(--foreground) 9.5%,transparent)'],
  ['--_fr', 'color-mix(in srgb,var(--primary) 38%,transparent)'],
  ['--_fh', 'color-mix(in srgb,var(--primary) 14%,transparent)'],
  ['--ag-cs-accent', 'var(--primary)'],
  ['--_di', 'var(--primary)'],
  ['--_he', 'color-mix(in srgb,var(--foreground) 5.5%,transparent)'],
  ['--_tg', 'var(--foreground)'],
  ['--_tc', 'var(--background)'],
  ['--_s8', 'color-mix(in srgb,var(--foreground) 16%,transparent)'],
  ['--_s9', 'color-mix(in srgb,var(--foreground) 30%,transparent)'],
  ['--vscode-editor-background', 'var(--content) !important'],
  ['--vscode-editorGutter-background', 'var(--content) !important'],
  ['--vscode-sideBar-background', 'var(--sidebar) !important'],
  ['--vscode-panel-background', 'var(--background) !important'],
  ['--vscode-titleBar-activeBackground', 'var(--sidebar) !important'],
  ['--vscode-button-background', 'var(--primary) !important'],
  ['--vscode-textLink-foreground', 'var(--link) !important'],
  ['--editor-diff-inserted-line-background', 'var(--_al) !important'],
  ['--editor-diff-inserted-text-background', 'var(--_aw2) !important'],
  ['--editor-diff-removed-line-background', 'var(--_dl) !important'],
  ['--editor-diff-removed-text-background', 'var(--_dw2) !important'],
  ['--vscode-diffEditor-insertedLineBackground', 'var(--_al) !important'],
  ['--vscode-diffEditor-insertedTextBackground', 'var(--_aw2) !important'],
  ['--vscode-diffEditor-removedLineBackground', 'var(--_dl) !important'],
  ['--vscode-diffEditor-removedTextBackground', 'var(--_dw2) !important'],
  ['--vscode-diffEditor-diagonalFill', '#94a3b81a !important'],
  ['--sash-line', 'var(--ag-cs-border-1) !important'],
  ['--sash-glow', 'color-mix(in srgb,var(--primary) 42%,transparent) !important'],
  ['--sdk-color-surface', 'var(--ag-cs-tonal-2) !important'],
  ['--sdk-color-canvas', 'var(--ag-cs-tonal-0) !important'],
  ['--sdk-toolbar-bg', 'var(--ag-cs-tonal-2) !important'],
  ['--sdk-sidebar-bg', 'var(--sidebar,var(--ag-cs-tonal-1)) !important'],
  ['--sdk-primary', 'var(--primary) !important'],
  ['--sdk-border', 'var(--ag-cs-border-1) !important'],
];

test('md-palettes-css source & build() output are pure ASCII, balanced braces, flat CSS, zero :has(', () => {
  assert.equal(typeof mod.build, 'function');
  const css = mod.build();
  assert.equal(typeof css, 'string');
  assert.ok(css.length > 0, 'build() must return non-empty CSS');

  // Pure ASCII in both source and generated CSS
  assert.match(sourceText, /^[\x00-\x7f]*$/, 'src/runtime/md-palettes-css.js must be pure ASCII');
  assert.match(css, /^[\x00-\x7f]*$/, 'build() CSS output must be pure ASCII');

  // Zero :has(
  assert.equal(sourceText.includes(':has('), false, 'src/runtime/md-palettes-css.js must not contain :has(');
  assert.equal(css.includes(':has('), false, 'build() CSS output must not contain :has(');

  // Balanced braces (ignoring quoted strings) and no nested braces inside rules
  let depth = 0;
  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === '\'' || ch === '"') {
      const q = ch;
      i += 1;
      while (i < css.length && css[i] !== q) {
        if (css[i] === '\\') i += 1;
        i += 1;
      }
      continue;
    }
    if (ch === '{') {
      depth += 1;
      assert.equal(depth, 1, `Unexpected nested '{' at offset ${i}`);
    } else if (ch === '}') {
      depth -= 1;
      assert.ok(depth >= 0, `Unmatched '}' at offset ${i}`);
    }
  }
  assert.equal(depth, 0, 'Unbalanced braces in build() CSS output');

  const rules = parseFlatCssRules(css);
  assert.ok(rules.length > 10, 'Expected parsed CSS rules');
  for (const r of rules) {
    assert.ok(r.selector.length > 0, 'Every rule must have a non-empty selector');
    assert.equal(r.selector.includes('&'), false, `Rule selector must be flattened without &: ${r.selector}`);
  }
});

test('build() does not emit broken --ag-prism-md-cg or --ag-prism-md-cw tokens', () => {
  const css = mod.build();
  assert.equal(css.includes('--ag-prism-md-cg'), false, 'Broken --ag-prism-md-cg must not appear');
  assert.equal(css.includes('--ag-prism-md-cw'), false, 'Broken --ag-prism-md-cw must not appear');
});

test('All 6 -md palettes match exact ground-truth dark & light --ag-prism-md-* tokens', () => {
  const rules = parseFlatCssRules(mod.build());

  for (const [palette, modes] of Object.entries(GROUND_TRUTH_PALETTES)) {
    for (const mode of ['dark', 'light']) {
      const expected = modes[mode];
      const matched = getPaletteRule(rules, palette, mode);
      assert.equal(matched.length, 1, `Expected exactly 1 ${mode} rule for ${palette}, found ${matched.length}`);
      const decls = matched[0].decls;

      for (const [key, expectedVal] of Object.entries(expected)) {
        const prop = `--ag-prism-md-${key}`;
        assert.equal(
          decls.get(prop),
          expectedVal,
          `${palette} ${mode} ${prop} mismatch: got ${decls.get(prop)}, expected ${expectedVal}`
        );
      }

      // Ensure no off-by-one or extra --ag-prism-md-* keys slipped in
      const actualMdKeys = [...decls.keys()]
        .filter((k) => k.startsWith('--ag-prism-md-'))
        .map((k) => k.slice('--ag-prism-md-'.length));
      const allowedExtra = palette === 't3-code-md' && mode === 'dark' ? ['bb'] : [];
      for (const k of actualMdKeys) {
        assert.ok(
          Object.prototype.hasOwnProperty.call(expected, k) || allowedExtra.includes(k),
          `${palette} ${mode} has unexpected --ag-prism-md-${k}: ${decls.get(`--ag-prism-md-${k}`)}`
        );
      }
    }
  }
});

test('iris-md, ember-md, grove-md, ocean-md light modes omit p7 and assign p9 (muted gray) & pc (accent) cleanly', () => {
  const rules = parseFlatCssRules(mod.build());
  const expectedLightHighlights = {
    'iris-md': { p9: '#726874', pc: '#7253b9' },
    'ember-md': { p9: '#74686f', pc: '#ae552a' },
    'grove-md': { p9: '#6e696f', pc: '#1b7d50' },
    'ocean-md': { p9: '#6f6873', pc: '#2672af' },
  };

  for (const [palette, { p9, pc }] of Object.entries(expectedLightHighlights)) {
    const [rule] = getPaletteRule(rules, palette, 'light');
    assert.ok(rule, `Missing light rule for ${palette}`);
    assert.equal(
      rule.decls.has('--ag-prism-md-p7'),
      false,
      `${palette} light mode must NOT define --ag-prism-md-p7 (pills/secondary/muted must fall back to p1)`
    );
    assert.equal(rule.decls.get('--ag-prism-md-p9'), p9, `${palette} light p9 must be muted gray ${p9}`);
    assert.equal(rule.decls.get('--ag-prism-md-pc'), pc, `${palette} light pc must be accent ${pc}`);
  }
});

test('t3-chat-md light mode defines exact extended tokens and heading/marker palette', () => {
  const rules = parseFlatCssRules(mod.build());
  const [rule] = getPaletteRule(rules, 't3-chat-md', 'light');
  assert.ok(rule, 'Missing light rule for t3-chat-md');

  const expected = {
    p7: '#f1c4e6',
    p9: '#8d1255',
    pc: '#db2777',
    pf: '#501854',
    pg: '#fff',
    ph: '#f7086c',
    pi: '#f59e0b',
    m1: '#831843',
    m2: '#9D174D',
    m3: '#BE185D',
    mm: '#DB2777',
  };
  for (const [k, v] of Object.entries(expected)) {
    assert.equal(rule.decls.get(`--ag-prism-md-${k}`), v, `t3-chat-md light --ag-prism-md-${k} must be ${v}`);
  }
});

test('t3-code-md light defines ONLY m1/m2/m3/mm (no pc) and dark sets bubble to #1e1e1e', () => {
  const rules = parseFlatCssRules(mod.build());

  const [lightRule] = getPaletteRule(rules, 't3-code-md', 'light');
  assert.ok(lightRule, 'Missing light rule for t3-code-md');
  assert.deepEqual([...lightRule.decls.keys()].sort(), [
    '--ag-prism-md-m1',
    '--ag-prism-md-m2',
    '--ag-prism-md-m3',
    '--ag-prism-md-mm',
  ]);
  assert.equal(lightRule.decls.has('--ag-prism-md-pc'), false, 't3-code-md light must not define pc');

  const [darkRule] = getPaletteRule(rules, 't3-code-md', 'dark');
  assert.ok(darkRule, 'Missing dark rule for t3-code-md');

  const nlDecls = collectDeclsMatching(
    rules,
    (s) => s.includes('[data-ag-cs-palette$="-md"]') && s.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])')
  );
  const bubbleFromDark = darkRule.decls.get('--ag-cs-bubble');
  const bbFromDark = darkRule.decls.get('--ag-prism-md-bb');
  const bubbleFromNL = nlDecls.get('--ag-cs-bubble') || '';

  if (bbFromDark !== undefined) {
    assert.equal(bbFromDark, '#1e1e1e', 't3-code-md dark --ag-prism-md-bb must be #1e1e1e');
    assert.match(
      bubbleFromNL,
      /^var\(--ag-prism-md-bb,/,
      '--ag-cs-bubble in NL rule must reference var(--ag-prism-md-bb, ...) when using bb token'
    );
  } else {
    assert.equal(bubbleFromDark, '#1e1e1e', 't3-code-md dark must set --ag-cs-bubble or --ag-prism-md-bb to #1e1e1e');
  }
});

test('Shared palette tokens from 70694b9:style.css lines 103-121, ripple tokens, --_cg, --_cw, --_cx, and :not(#_) specificity are present', () => {
  const rules = parseFlatCssRules(mod.build());

  // Shared html and body rules for -md palettes
  const isSharedHtml = (s) => {
    const compact = s.replace(/\s*>\s*/g, '>');
    return (
      compact.includes('[data-ag-cs-palette$="-md"]') &&
      !compact.includes('[data-ag-cs-theme="light"]') &&
      !compact.includes(':not([data-ag-cs-theme="light"])') &&
      !compact.includes(':not([data-ag-cs-palette="t3-code-md"]') &&
      !compact.includes('>body') &&
      !compact.includes(' ')
    );
  };
  const isSharedBody = (s) => {
    const compact = s.replace(/\s*>\s*/g, '>');
    return (
      compact.includes('[data-ag-cs-palette$="-md"]') &&
      compact.endsWith('>body') &&
      !compact.includes('[data-ag-cs-theme="light"]') &&
      !compact.includes(':not([data-ag-cs-theme="light"])') &&
      !compact.includes(':not([data-ag-cs-palette="t3-code-md"]') &&
      !compact.includes(' ')
    );
  };
  const sharedDecls = collectDeclsMatching(rules, isSharedHtml);
  const sharedBodyDecls = collectDeclsMatching(rules, isSharedBody);

  const HOST_OVERRIDDEN_SHARED_TOKENS = new Set([
    '--glass',
    '--glass-border',
    '--home-glow',
    '--glass-highlight',
    '--glass-shadow',
    '--nux-chip-shadow',
    '--onyx-frame',
    '--onyx-well',
    '--onyx-raised',
    '--onyx-selected',
    '--onyx-key',
    '--shell-canvas',
    '--card-edge',
    '--fg-cursor',
    '--focus-ring-color',
    '--nux-focus-ring',
    '--focus-ring-offset-color',
    '--bg-selection',
  ]);

  for (const [prop, expectedVal] of SHARED_PALETTE_TOKENS) {
    assert.ok(sharedDecls.has(prop), `Missing shared palette token ${prop} on html for -md palettes`);
    assert.equal(
      normVal(sharedDecls.get(prop)),
      normVal(expectedVal),
      `Shared token ${prop} mismatch: got "${sharedDecls.get(prop)}", expected "${expectedVal}"`
    );
    if (HOST_OVERRIDDEN_SHARED_TOKENS.has(prop)) {
      assert.ok(sharedBodyDecls.has(prop), `Missing host-overridden token ${prop} on body for -md palettes`);
      assert.equal(
        normVal(sharedBodyDecls.get(prop)),
        normVal(expectedVal),
        `Shared body token ${prop} mismatch: got "${sharedBodyDecls.get(prop)}", expected "${expectedVal}"`
      );
    } else {
      assert.equal(
        sharedBodyDecls.has(prop),
        false,
        `Prism-internal/VSCode/SDK/RT token ${prop} should live on html only (not duplicated onto >body)`
      );
    }
  }

  // Host-overridden shared & typography tokens remain on >body
  for (const prop of ['--max-conversation-width', '--link', '--font-sans', '--font-mono', '--editor-font-family']) {
    assert.ok(sharedDecls.has(prop), `Missing ${prop} on html`);
    assert.ok(sharedBodyDecls.has(prop), `Missing ${prop} on >body`);
  }

  // Host-overridden NL & theme tokens remain on >body, while Prism-internal/VSCode/SDK/RT tokens never duplicate onto >body
  const nlBodyDecls = collectDeclsMatching(
    rules,
    (s) => {
      const compact = s.replace(/\s*>\s*/g, '>');
      return (
        compact.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])') &&
        compact.endsWith('>body') &&
        !compact.includes(' ')
      );
    }
  );
  for (const hostProp of [
    '--background', '--content', '--shell', '--body-background',
    '--sidebar', '--sidebar-muted', '--sidebar-secondary',
    '--card', '--card-border', '--border',
    '--secondary', '--muted', '--muted-foreground', '--secondary-foreground',
    '--placeholder', '--primary', '--warning',
  ]) {
    assert.ok(nlBodyDecls.has(hostProp), `NL >body must retain host-overridden ${hostProp}`);
  }
  const allBodyDecls = collectDeclsMatching(
    rules,
    (s) => {
      const compact = s.replace(/\s*>\s*/g, '>');
      return compact.includes('[data-ag-cs-palette$="-md"]') && compact.includes('>body') && !compact.includes(' ');
    }
  );
  for (const hostThemeProp of ['--foreground', '--primary-foreground', '--error', '--success', '--scrim']) {
    assert.ok(allBodyDecls.has(hostThemeProp), `>body must retain host-overridden ${hostThemeProp}`);
  }
  for (const bodyProp of allBodyDecls.keys()) {
    assert.equal(
      /^--(?:ag-cs-|_|vscode-|editor-diff-|sash-|sdk-|rt-color-|ag-prism-md-)/.test(bodyProp),
      false,
      `Prism-internal/VSCode/SDK/RT token ${bodyProp} must NOT be duplicated onto >body`
    );
  }

  // Ripple tokens
  assert.ok(sharedDecls.has('--ag-cs-ripple-ink'), 'Missing --ag-cs-ripple-ink for -md palettes');
  assert.match(sharedDecls.get('--ag-cs-ripple-ink'), /^var\(--muted-foreground\b/);
  assert.ok(sharedDecls.has('--ag-cs-ripple-wave'), 'Missing --ag-cs-ripple-wave for -md palettes');
  assert.match(sharedDecls.get('--ag-cs-ripple-wave'), /^var\(--primary\b/);

  // NL rule: :not(#_) specificity, --_cg, --_cw, and secondary/muted/pill-bg fallback to p1
  const nlRules = rules.filter((r) =>
    splitTopLevelSelectors(r.selector).some((s) =>
      s.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])')
    )
  );
  assert.ok(nlRules.length >= 1, 'Missing NL rule excluding t3-code-md light');
  for (const r of nlRules) {
    for (const s of splitTopLevelSelectors(r.selector)) {
      assert.ok(s.includes(':not(#_)'), `NL selector must carry :not(#_) specificity: ${s}`);
    }
  }
  const nlDecls = nlRules[0].decls;
  assert.equal(nlDecls.get('--_cg'), 'var(--ag-prism-md-p4)');
  assert.equal(
    normVal(nlDecls.get('--_cw')),
    normVal('color-mix(in srgb,var(--ag-prism-md-p4) 72%,var(--ag-prism-md-p0))')
  );
  assert.equal(normVal(nlDecls.get('--secondary')), normVal('var(--ag-prism-md-p7,var(--ag-prism-md-p1)) !important'));
  assert.equal(normVal(nlDecls.get('--muted')), normVal('var(--ag-prism-md-p7,var(--ag-prism-md-p1)) !important'));
  assert.equal(normVal(nlDecls.get('--ag-cs-pill-bg')), normVal('var(--ag-prism-md-p7,var(--ag-prism-md-p1))'));

  // N (dark) and L (light) rules: :not(#_) specificity and --_cx
  const nRules = rules.filter((r) =>
    splitTopLevelSelectors(r.selector).some((s) =>
      s.includes('[data-ag-cs-palette$="-md"]') &&
      s.includes(':not([data-ag-cs-theme="light"])') &&
      !s.includes(':not([data-ag-cs-palette="t3-code-md"]')
    )
  );
  assert.ok(nRules.length >= 1, 'Missing dark (N) rule for -md palettes');
  for (const r of nRules) {
    for (const s of splitTopLevelSelectors(r.selector)) {
      assert.ok(s.includes(':not(#_)'), `Dark (N) selector must carry :not(#_) specificity: ${s}`);
    }
  }
  const nDecls = collectDeclsMatching(
    rules,
    (s) => {
      const compact = s.replace(/\s*>\s*/g, '>');
      return (
        compact.includes('[data-ag-cs-palette$="-md"]') &&
        compact.includes(':not([data-ag-cs-theme="light"])') &&
        !compact.includes(':not([data-ag-cs-palette="t3-code-md"]') &&
        !compact.includes('>body') &&
        !compact.includes(' ')
      );
    }
  );
  assert.equal(
    normVal(nDecls.get('--_cx')),
    normVal('0 1px 2px #00000070,0 10px 28px -6px #00000080'),
    'Dark -md --_cx shadow token must be defined'
  );

  const lRules = rules.filter((r) =>
    splitTopLevelSelectors(r.selector).some((s) =>
      s.includes('[data-ag-cs-palette$="-md"]') &&
      s.includes('[data-ag-cs-theme="light"]') &&
      !s.includes(':not([data-ag-cs-theme="light"])') &&
      !s.includes(':not([data-ag-cs-palette="t3-code-md"]')
    )
  );
  assert.ok(lRules.length >= 1, 'Missing light (L) rule for -md palettes');
  for (const r of lRules) {
    for (const s of splitTopLevelSelectors(r.selector)) {
      assert.ok(s.includes(':not(#_)'), `Light (L) selector must carry :not(#_) specificity: ${s}`);
    }
  }
  const lDecls = collectDeclsMatching(
    rules,
    (s) => {
      const compact = s.replace(/\s*>\s*/g, '>');
      return (
        compact.includes('[data-ag-cs-palette$="-md"]') &&
        compact.includes('[data-ag-cs-theme="light"]') &&
        !compact.includes(':not([data-ag-cs-theme="light"])') &&
        !compact.includes(':not([data-ag-cs-palette="t3-code-md"]') &&
        !compact.includes('>body') &&
        !compact.includes(' ')
      );
    }
  );
  assert.equal(
    normVal(lDecls.get('--_cx')),
    normVal('0 1px 3px #0F172A0F,0 10px 26px -6px #0F172A1A,0 0 0 1px #0F172A12'),
    'Light -md --_cx shadow token must be defined'
  );
});

test('md-palettes-css beats adoptedStyleSheets with :not(#_), harmonizes -md light tokens, and restores 70694b9 typography rules', () => {
  const rules = parseFlatCssRules(mod.build());

  // 1. Global compact typography rules must carry :not(#_) to beat adoptedStyleSheets style.css
  const appScaleRule = rules.find((r) => r.decls.has('--app-font-scale'));
  assert.ok(appScaleRule, 'Missing --app-font-scale rule');
  assert.ok(appScaleRule.selector.includes(':not(#_)'), 'Global typography rules must carry :not(#_) specificity');

  // 2. Harmonized -md light tokens (LL = NL[data-ag-cs-theme="light"])
  const llDecls = collectDeclsMatching(
    rules,
    (s) => {
      const compact = s.replace(/\s*>\s*/g, '>');
      return (
        compact.includes('[data-ag-cs-palette$="-md"]') &&
        compact.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])') &&
        compact.includes('[data-ag-cs-theme="light"]') &&
        !compact.includes('>body') &&
        !compact.includes(' ')
      );
    }
  );
  const harmonizedLightTokens = [
    '--_sh', '--_fs', '--_sb', '--_sg', '--ag-cs-thought-rule',
    '--_cb', '--_cs', '--_na', '--_nd', '--_ng',
    '--_s1', '--_s2', '--_s3', '--ag-cs-run-star', '--_rs',
    '--ag-cs-run-wash', '--ag-cs-surface-sh',
  ];
  for (const tok of harmonizedLightTokens) {
    assert.ok(llDecls.has(tok), `Missing harmonized -md light token ${tok}`);
    const val = llDecls.get(tok);
    assert.equal(/#2563EB|#3B82F6|#F1F6FF|#1E3A8A/i.test(val), false, `Cool-blue leak in ${tok}: ${val}`);
  }

  // Composer + button & home-panel/step-plan harmonization in -md light
  const composerPlusRule = rules.find((r) =>
    r.selector.includes('button[aria-haspopup="menu"]') &&
    r.selector.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])')
  );
  assert.ok(composerPlusRule, 'Missing harmonized composer + button rule for -md light');
  assert.equal(normVal(composerPlusRule.decls.get('background')), normVal('var(--ag-cs-pill-bg) !important'));
  assert.equal(normVal(composerPlusRule.decls.get('border-color')), normVal('var(--_pd) !important'));

  const homeStepRule = rules.find((r) =>
    r.selector.includes('.ag-cs-home-panel') &&
    r.selector.includes('[data-testid="step-plan"]') &&
    r.selector.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])')
  );
  assert.ok(homeStepRule, 'Missing harmonized .ag-cs-home-panel / [data-testid="step-plan"] rule for -md light');
  assert.match(homeStepRule.decls.get('background-image') || '', /var\(--primary\)/);
  assert.equal(normVal(homeStepRule.decls.get('border-color')), normVal('var(--card-border) !important'));

  // 3. Restored 70694b9 typography rules under html[data-ag-cs-style]:not(#_) with exact values
  const expectedRestoredRules = [
    ['[data-testid="user-message-content"]', 'font-size', '14px !important'],
    ['[data-lexical-editor="true"]', 'font-size', '14px !important'],
    ['[data-testid="subagent-tab-open-full-view"]', 'font-size', '12px !important'],
    ['[data-testid="step-plan-chip"]', 'font-size', '12px !important'],
    ['[data-testid="tool-group-collapsible"]', 'font-size', '12px !important'],
    ['[data-testid="model-selector-trigger"]', 'font-size', '12px !important'],
    ['[data-testid="input-box-bottom-toolbar"] button', 'font-size', '12px !important'],
    ['.agy-overlay', 'font-size', '12px !important'],
    ['.xterm-rows', 'font-family', 'var(--ag-cs-mono-stack) !important'],
    ['#ag-live-metrics-pill', 'display', 'none !important'],
  ];
  for (const [sel, prop, expectedVal] of expectedRestoredRules) {
    const found = rules.find((r) => r.selector.includes(sel) && r.selector.includes('html[data-ag-cs-style]:not(#_)'));
    assert.ok(found, `Missing restored typography/layout rule with html[data-ag-cs-style]:not(#_) for ${sel}`);
    assert.equal(
      normVal(found.decls.get(prop)),
      normVal(expectedVal),
      `Restored rule ${sel} ${prop} mismatch: got "${found.decls.get(prop)}", expected "${expectedVal}"`
    );
  }

  // 4. Baseline-aligned quote/entity pill compaction across composer & user-message bubbles (#51/#53/#88/#90)
  const composerPillRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('[data-lexical-editor="true"]') &&
      r.selector.includes('[data-testid="agent-input-box"]') &&
      r.selector.includes('[data-testid="user-message-content"]') &&
      r.selector.includes('.agy-user-bubble') &&
      r.selector.includes('[data-testid="quote-scope-pill"]') &&
      r.selector.includes('[data-testid="entity-pill"]') &&
      r.selector.includes('.inline-pill') &&
      !r.selector.endsWith(' .-translate-y-px') &&
      !r.selector.endsWith(' svg')
  );
  assert.ok(composerPillRule, 'Missing compact baseline-aligned quote/entity pill rule');
  assert.equal(normVal(composerPillRule.decls.get('font-size')), normVal('12.5px !important'));
  assert.equal(normVal(composerPillRule.decls.get('line-height')), normVal('17px !important'));
  assert.equal(normVal(composerPillRule.decls.get('padding')), normVal('1px 6px !important'));
  assert.equal(normVal(composerPillRule.decls.get('vertical-align')), normVal('baseline !important'));

  const composerPillIconWrapRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('[data-testid="quote-scope-pill"]') &&
      r.selector.endsWith(' .-translate-y-px')
  );
  assert.ok(composerPillIconWrapRule, 'Missing quote-pill .-translate-y-px reset rule');
  assert.equal(normVal(composerPillIconWrapRule.decls.get('transform')), normVal('none !important'));
  assert.equal(normVal(composerPillIconWrapRule.decls.get('vertical-align')), normVal('baseline !important'));

  const composerPillSvgRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('[data-testid="quote-scope-pill"]') &&
      r.selector.endsWith(' svg')
  );
  assert.ok(composerPillSvgRule, 'Missing compact quote/entity pill svg rule');
  assert.equal(normVal(composerPillSvgRule.decls.get('width')), normVal('13px !important'));
  assert.equal(normVal(composerPillSvgRule.decls.get('height')), normVal('13px !important'));
  assert.equal(normVal(composerPillSvgRule.decls.get('vertical-align')), normVal('-2px !important'));

  // 5. Unified composer toolbar & top scope triggers (#51/#53)
  const triggerSelectors = [
    '[data-testid="model-selector-trigger"]',
    '[data-testid="permissions-selector-trigger"]',
    '[data-testid="input-box-bottom-toolbar"] button',
    '[data-testid="location-selector-trigger"]',
    '[data-testid="project-selector-trigger"]',
    '[data-testid="branch-pill-trigger"]',
  ];
  for (const trig of triggerSelectors) {
    const trigRule = rules.find((r) => r.selector.includes('html[data-ag-cs-style]:not(#_)') && r.selector.includes(trig));
    assert.ok(trigRule, `Missing unified toolbar/scope trigger rule for ${trig}`);
    assert.equal(normVal(trigRule.decls.get('font-size')), normVal('12px !important'));
    assert.equal(normVal(trigRule.decls.get('font-weight')), normVal('500 !important'));
  }

  // 6. Crisp colored-border pale-tint user-message bubble (#73/#75)
  const nb = ':not([data-ag-prism-bubble-style="prism"]):not([data-ag-prism-bubble-style="aura"])';
  const ub = ':is([data-testid="user-message-bubble"],.agy-user-bubble)';
  const userBubbleDarkRule = rules.find(
    (r) =>
      r.selector.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])') &&
      !r.selector.includes(')[data-ag-cs-theme="light"]') &&
      r.selector.includes(nb) &&
      r.selector.includes(ub)
  );
  assert.ok(userBubbleDarkRule, 'Missing NL user-message bubble rule excluding prism/aura');
  assert.equal(normVal(userBubbleDarkRule.decls.get('border-radius')), normVal('13px 13px 4px 13px !important'));
  assert.equal(normVal(userBubbleDarkRule.decls.get('padding')), normVal('8px 14px !important'));
  assert.equal(normVal(userBubbleDarkRule.decls.get('background-color')), normVal('color-mix(in srgb,var(--primary) 7%,var(--background)) !important'));
  assert.equal(normVal(userBubbleDarkRule.decls.get('background-image')), normVal('none !important'));
  assert.equal(normVal(userBubbleDarkRule.decls.get('border')), normVal('1px solid color-mix(in srgb,var(--primary) 38%,transparent) !important'));
  assert.equal(normVal(userBubbleDarkRule.decls.get('box-shadow')), normVal('none !important'));

  const userBubbleFrameRule = rules.find(
    (r) =>
      r.selector.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])') &&
      r.selector.includes(nb) &&
      r.selector.includes('.agy-user-bubble-frame')
  );
  assert.ok(userBubbleFrameRule, 'Missing NL .agy-user-bubble-frame rule');
  assert.equal(normVal(userBubbleFrameRule.decls.get('border-radius')), normVal('13px 13px 4px 13px !important'));

  const userBubbleLightRule = rules.find(
    (r) =>
      r.selector.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])[data-ag-cs-theme="light"]') &&
      r.selector.includes(nb) &&
      r.selector.includes(ub)
  );
  assert.ok(userBubbleLightRule, 'Missing LL light-mode user-message bubble rule excluding prism/aura');
  assert.equal(normVal(userBubbleLightRule.decls.get('background-color')), normVal('color-mix(in srgb,var(--primary) 4.5%,var(--background)) !important'));
  assert.equal(normVal(userBubbleLightRule.decls.get('background-image')), normVal('none !important'));
  assert.equal(normVal(userBubbleLightRule.decls.get('border-color')), normVal('color-mix(in srgb,var(--primary) 36%,transparent) !important'));
  assert.equal(normVal(userBubbleLightRule.decls.get('box-shadow')), normVal('none !important'));

  // 7. Composer placeholder overflow fix & breathing room (#88/#90)
  const editorTypographyRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('[data-lexical-editor="true"]') &&
      r.selector.includes('p:not([data-ag-cs-placeholder]):not([data-lexical-placeholder="true"])')
  );
  assert.ok(editorTypographyRule, 'Editor 14px/22px rule must explicitly exclude placeholders');
  assert.equal(normVal(editorTypographyRule.decls.get('font-size')), normVal('14px !important'));
  assert.equal(normVal(editorTypographyRule.decls.get('line-height')), normVal('22px !important'));

  const placeholderBeforeRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('p[data-ag-cs-placeholder]::before')
  );
  assert.ok(placeholderBeforeRule, 'Missing p[data-ag-cs-placeholder]::before line-height alignment rule');
  assert.equal(normVal(placeholderBeforeRule.decls.get('line-height')), normVal('22px !important'));

  const composerCardRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('.surface-composer:not(.agy-floating-composer-pill)>.surface-composer-card')
  );
  assert.ok(composerCardRule, 'Missing regular composer card padding/gap rule');
  assert.equal(normVal(composerCardRule.decls.get('padding')), normVal('12px 12px 10px !important'));
  assert.equal(normVal(composerCardRule.decls.get('gap')), normVal('8px !important'));

  const composerInlinePadRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('.surface-composer-card :is([data-lexical-editor="true"],p[data-ag-cs-placeholder])')
  );
  assert.ok(composerInlinePadRule, 'Missing composer editor/placeholder padding-inline rule');
  assert.equal(normVal(composerInlinePadRule.decls.get('padding-inline')), normVal('8px !important'));

  // 8. Descender-safe line-heights, model-overlay padding, and -md light orchestrator-effort-bar (#99/#101)
  const triggerLineHeightRule = rules.find(
    (r) =>
      r.selector.includes('[data-ag-cs-palette$="-md"]:not(#_)') &&
      r.selector.includes('[data-testid="model-selector-trigger"]>span:not([data-testid="model-selector-icon"]):not(.ag-pp-mini-keycap)')
  );
  assert.ok(triggerLineHeightRule, 'Missing descender-safe model-selector-trigger line-height rule');
  assert.equal(normVal(triggerLineHeightRule.decls.get('line-height')), normVal('20px !important'));

  const overlayTruncateRule = rules.find(
    (r) =>
      r.selector.includes('[data-ag-cs-palette$="-md"]:not(#_)') &&
      r.selector.includes('[data-testid="model-selector-panel"]') &&
      r.selector.includes('[data-ces-orch-row="1"] span')
  );
  assert.ok(overlayTruncateRule, 'Missing descender-safe overlay/menu truncate line-height rule');
  assert.equal(normVal(overlayTruncateRule.decls.get('line-height')), normVal('1.55 !important'));

  const sidebarTruncateRule = rules.find(
    (r) =>
      r.selector.includes('[data-ag-cs-palette$="-md"]:not(#_)[data-ag-cs-sidebar-compact="on"]') &&
      r.selector.includes('[data-testid="conversation-row-sidebar"] .truncate')
  );
  assert.ok(sidebarTruncateRule, 'Missing compact sidebar truncate descender-safe line-height rule');
  assert.equal(normVal(sidebarTruncateRule.decls.get('line-height')), normVal('19px !important'));

  const modelOverlayPadRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('.agy-overlay[data-ag-cs-model-overlay="1"]')
  );
  assert.ok(modelOverlayPadRule, 'Missing model-overlay outer padding rule');
  assert.equal(normVal(modelOverlayPadRule.decls.get('padding')), normVal('8px !important'));

  const modelPanelHeaderRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('[data-testid="model-selector-panel"]>div:first-child')
  );
  assert.ok(modelPanelHeaderRule, 'Missing model-selector-panel header top padding rule');
  assert.equal(normVal(modelPanelHeaderRule.decls.get('padding-top')), normVal('2px'));

  const orchBarRule = rules.find(
    (r) =>
      r.selector.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])[data-ag-cs-theme="light"]') &&
      r.selector.includes('[data-testid="orchestrator-effort-bar"]')
  );
  assert.ok(orchBarRule, 'Missing harmonized -md light orchestrator-effort-bar rule');
  assert.equal(normVal(orchBarRule.decls.get('background')), normVal('color-mix(in srgb,var(--primary) 5%,var(--card)) !important'));
  assert.equal(normVal(orchBarRule.decls.get('box-shadow')), normVal('inset 0 0 0 1px var(--card-border) !important'));

  const orchValueRule = rules.find(
    (r) =>
      r.selector.includes(':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])[data-ag-cs-theme="light"]') &&
      r.selector.includes('.ag-cs-orch-value')
  );
  assert.ok(orchValueRule, 'Missing harmonized -md light .ag-cs-orch-value rule');
  assert.equal(normVal(orchValueRule.decls.get('background')), normVal('none !important'));
  assert.equal(normVal(orchValueRule.decls.get('-webkit-text-fill-color')), normVal('var(--primary) !important'));
  assert.equal(normVal(orchValueRule.decls.get('color')), normVal('var(--primary) !important'));

  // 9. Descender-unclipping overflow-x:clip / overflow-y:visible rule (#110/#112)
  const overflowUnclipRule = rules.find(
    (r) =>
      r.selector.includes('html[data-ag-cs-style]:not(#_)') &&
      r.selector.includes('[data-testid="model-selector-trigger"]>span:not([data-testid="model-selector-icon"]):not(.ag-pp-mini-keycap)') &&
      r.selector.includes('[data-testid="permissions-selector-trigger"]>span') &&
      r.selector.includes('[data-testid="model-selector-effort-group"]') &&
      r.selector.includes('.agy-overlay .truncate')
  );
  assert.ok(overflowUnclipRule, 'Missing descender-unclipping overflow-x:clip/overflow-y:visible rule');
  assert.equal(normVal(overflowUnclipRule.decls.get('overflow-x')), normVal('clip !important'));
  assert.equal(normVal(overflowUnclipRule.decls.get('overflow-y')), normVal('visible !important'));
});
