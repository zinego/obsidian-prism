import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

test('style.css neutralizes Google Sans weight-drop at root for all non-host palettes and .font-sans', () => {
  const css = readText('style.css');
  assert.match(
    css,
    /&:not\(\[data-ag-cs-palette="host"\]\)\{[\s\S]*?&,&>body,& :where\(\.font-sans\)\{[^}]*--font-weight-light:300!important;--font-weight-normal:400!important;--font-weight-medium:500!important;--font-weight-semibold:600!important;--font-weight-bold:700!important;[^}]*font-variation-settings:normal!important/,
    'Root Google Sans weight-drop neutralization must cover non-host palettes, body, and :where(.font-sans) for weights 300-700'
  );
});

test('style.css decouples body font-family from background-color and browser-hole', () => {
  const css = readText('style.css');
  assert.match(
    css,
    /&:not\(\[data-ag-cs-palette="host"\]\)\{\s*&,&>body,& :where\(\.font-sans\)\{font-family:var\(--font-sans\)!important;/,
    'html and body must receive var(--font-sans)!important unconditionally for non-host palettes'
  );
  assert.doesNotMatch(
    css,
    />body:not\(\[data-has-browser-hole="true"\]\)\{[^}]*font-family:/,
    'body font-family must not be gated on :not([data-has-browser-hole="true"])'
  );
});

test('style.css protects compound <pre> inner Preview and UI controls from monospace pollution', () => {
  const css = readText('style.css');
  assert.match(
    css,
    /& pre :is\(\.bleed-contain,button,\[role="button"\],\.md-code-surface>:first-child\)\{font-family:var\(--font-sans\)!important/,
    '<pre> inner Preview (.bleed-contain), header, and UI controls must be restored to var(--font-sans) without :has() or Raw .p-3 pollution'
  );
  assert.match(
    css,
    /\[data-markdown-root\],\[data-testid="planner-response-text"\],\[data-testid="agent-response"\],\[data-testid="artifact-view"\],pre \.bleed-contain\)\{--text-base:14px;font-size:14px!important;line-height:1\.72!important;/,
    '<pre> inner Preview (.bleed-contain) must share [data-markdown-root] font-size (14px) and line-height (1.72)'
  );
  assert.match(
    css,
    /\[data-markdown-root\],\[data-testid="planner-response-text"\],\[data-testid="agent-response"\],\[data-testid="artifact-view"\],pre \.bleed-contain/,
    'Markdown Preview inside <pre> must share prose typography rules with [data-markdown-root]'
  );
});

test('style.css portal and overlay whitelist includes tooltip, listbox, quick-input-widget, and monaco-hover', () => {
  const css = readText('style.css');
  const match = css.match(/& :is\(([^)]+)\)\{font-family:var\(--font-sans\)!important;--text-base:12px;/);
  assert.ok(match, 'Portal font-family rule must exist in style.css');
  const selectors = match[1];
  for (const required of ['[role="tooltip"]', '[role="listbox"]', '.quick-input-widget', '.monaco-hover']) {
    assert.ok(selectors.includes(required), `Portal whitelist missing ${required}`);
  }
});

test('Shadow DOM widgets and omni-client UI controls use theme --font-sans instead of hardcoded Inter', () => {
  const inlineFallback = readText('vendor/pulse-dashboard/inline-fallback.js');
  assert.match(
    inlineFallback,
    /(?:font-family:|font:[^;]*\s)var\(--font-sans,/,
    'inline-fallback.js Shadow DOM :host must use var(--font-sans, ...)'
  );
  assert.doesNotMatch(
    inlineFallback,
    /var\(--font-sans,\s*Inter\b/,
    'inline-fallback.js must not fall back to Inter directly'
  );

  const inlineWidget = readText('vendor/pulse-dashboard/compat/inline-widget.cjs');
  assert.match(
    inlineWidget,
    /font-family:var\(--font-sans,/,
    'compat/inline-widget.cjs Shadow DOM :host must prioritize var(--font-sans, ...)'
  );

  const usageUi = readText('vendor/pulse-dashboard/compat/usage-ui.cjs');
  assert.match(
    usageUi,
    /font-family:var\(--font-sans,/,
    'compat/usage-ui.cjs Shadow DOM :host must prioritize var(--font-sans, ...)'
  );

  const omniClient = readText('vendor/omni-viewer/omni-client.js');
  assert.match(
    omniClient,
    /\.ag-omni-btn,\.ag-omni-mermaid-zoom-btn,\.ag-omni-inline-svg-zoom,\.ag-omni-aux-bar,\.ag-omni-sandbox-badge\{font-family:var\(--font-sans/,
    'omni-client.js UI controls must explicitly set font-family:var(--font-sans...)'
  );

  const pulseVialBridge = readText('pulse-vial-bridge.js');
  assert.doesNotMatch(
    pulseVialBridge,
    /mui:Inter\b/,
    'pulse-vial-bridge.js --ui must not hardcode Inter'
  );
  assert.match(
    pulseVialBridge,
    /mui:DfZt-sans,/,
    'pulse-vial-bridge.js --ui must prioritize var(--font-sans, ...)'
  );
});

test('No UI CSS in style.css or vendor/ hardcodes Inter, Google Sans, or system-ui as leading font-family or font shorthand', () => {
  const files = [
    path.join(ROOT, 'style.css'),
    ...walkFiles(path.join(ROOT, 'vendor'), ['.css', '.js', '.mjs', '.cjs']),
  ];
  const violations = [];
  // Match CSS declarations like `font-family: ...;` (not custom property `--font-sans:` definitions)
  const cssPropRe = /(?:^|[;{,\s'"])font-family\s*:\s*([^;}"']+)/g;
  // Match CSS `font:` shorthand declarations (e.g. `font: 11px/16px Inter, ...;`)
  const cssFontShortRe = /(?:^|[;{,\s'"])font\s*:\s*([^;}"']+)/g;
  const leadingHardcodedRe = /^['"]?(?:Inter|Google Sans(?:\s+Text|\s+Flex)?|system-ui)\b/i;
  const shorthandHardcodedRe = /\b(?:Inter|Google Sans(?:\s+Text|\s+Flex)?|system-ui)\b/i;

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const content = fs.readFileSync(file, 'utf8');
    let m;
    while ((m = cssPropRe.exec(content)) !== null) {
      const val = m[1].trim();
      if (leadingHardcodedRe.test(val)) {
        const line = content.slice(0, m.index).split('\n').length;
        violations.push(`${rel}:${line} -> font-family: ${val}`);
      }
    }
    while ((m = cssFontShortRe.exec(content)) !== null) {
      const val = m[1].trim();
      if (/^inherit\b/i.test(val) || /var\(--font-sans\b/.test(val) || /var\(--ag-cs-mono-stack\b/.test(val)) continue;
      if (shorthandHardcodedRe.test(val)) {
        const line = content.slice(0, m.index).split('\n').length;
        violations.push(`${rel}:${line} -> font: ${val}`);
      }
    }
  }

  assert.deepEqual(violations, [], `Found hardcoded leading UI font-family or font shorthand:\n${violations.join('\n')}`);
});
