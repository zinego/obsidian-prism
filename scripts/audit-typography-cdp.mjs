#!/usr/bin/env node
'use strict';

// Read-only CDP typography audit script for Obsidian Prism.
// Traverses all eligible Antigravity pages and open Shadow DOMs to detect:
//   1. Google Sans weight-drop leaks (computed font-weight === '350') on non-host palettes.
//   2. Elements falling back to hardcoded 'Inter' when theme --font-sans is active.
//   3. Compound <pre> UI controls or Markdown Preview containers (.bleed-contain) polluted by monospace.

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const cdp = require('../cdp');

function parseArgs(argv) {
  let port = null;
  let json = false;
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') json = true;
    else if (a === '--port' && argv[i + 1]) port = Number(argv[++i]);
    else if (a.startsWith('--port=')) port = Number(a.slice(7));
  }
  if (!port || !Number.isFinite(port)) {
    port = cdp.readPort() || 51841;
  }
  return { port, json };
}

const AUDIT_EXPRESSION = `(() => {
  const html = document.documentElement;
  const palette = html.getAttribute('data-ag-cs-palette') || '';
  const theme = html.getAttribute('data-ag-cs-theme') || '';
  const styleActive = html.getAttribute('data-ag-cs-style') === '1';
  const isHost = palette === 'host';
  const expectedSans = getComputedStyle(html).getPropertyValue('--font-sans').trim();
  const expectedMono = getComputedStyle(html).getPropertyValue('--ag-cs-mono-stack').trim();
  const firstToken = (s) => String(s || '').split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
  const expectedSansFirst = firstToken(expectedSans);
  const expectedMonoFirst = firstToken(expectedMono);

  const violations = [];
  let scanned = 0;
  let shadowRoots = 0;

  const describeEl = (el) => {
    const tag = el.tagName ? el.tagName.toLowerCase() : 'node';
    const id = el.id ? '#' + el.id : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\\s+/).slice(0, 3).join('.')
      : '';
    return tag + id + cls;
  };

  const hasDirectText = (el) => {
    for (const n of el.childNodes) {
      if (n.nodeType === 3 && n.nodeValue && n.nodeValue.trim().length > 0) return true;
    }
    return false;
  };

  const walk = (root, inShadow, shadowHostDesc) => {
    const all = root.querySelectorAll('*');
    for (const el of all) {
      if (el.shadowRoot) {
        shadowRoots++;
        walk(el.shadowRoot, true, describeEl(el));
      }
      const tag = el.tagName ? el.tagName.toLowerCase() : '';
      if (tag === 'script' || tag === 'style' || tag === 'svg' || tag === 'path' || tag === 'g' || tag === 'circle' || tag === 'rect' || tag === 'line') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (!hasDirectText(el) && tag !== 'input' && tag !== 'textarea' && tag !== 'select' && tag !== 'button') continue;

      scanned++;
      const cs = getComputedStyle(el);
      const ffFirst = firstToken(cs.fontFamily);
      const fw = cs.fontWeight;

      if (styleActive && !isHost && fw === '350') {
        violations.push({
          type: 'weight-drop-350',
          inShadow,
          shadowHost: shadowHostDesc,
          el: describeEl(el),
          fontWeight: fw,
          fontFamily: cs.fontFamily.slice(0, 90),
          text: (el.textContent || '').trim().slice(0, 40)
        });
      }

      if (styleActive && !isHost && expectedSansFirst && expectedSansFirst !== 'inter' && ffFirst === 'inter') {
        violations.push({
          type: 'hardcoded-inter',
          inShadow,
          shadowHost: shadowHostDesc,
          el: describeEl(el),
          fontFamily: cs.fontFamily.slice(0, 90),
          text: (el.textContent || '').trim().slice(0, 40)
        });
      }

      if (styleActive && !isHost && el.closest && el.closest('pre')) {
        const isUiOrPreview = el.matches('.bleed-contain, .bleed-contain *:not(code):not(pre):not(kbd), button, [role="button"], .ag-omni-btn, .ag-omni-mermaid-zoom-btn, .ag-omni-inline-svg-zoom, .ag-omni-aux-bar, .ag-omni-sandbox-badge');
        if (isUiOrPreview && expectedMonoFirst && ffFirst === expectedMonoFirst && expectedSansFirst && expectedSansFirst !== expectedMonoFirst) {
          violations.push({
            type: 'pre-mono-leak',
            inShadow,
            shadowHost: shadowHostDesc,
            el: describeEl(el),
            fontFamily: cs.fontFamily.slice(0, 90),
            text: (el.textContent || '').trim().slice(0, 40)
          });
        }
      }
    }
  };

  walk(document, false, null);

  let probe = null;
  if (styleActive && !isHost) {
    const host = document.querySelector('[data-markdown-root]') || document.body;
    if (host) {
      const wrap = document.createElement('div');
      wrap.id = '__ag_prism_typo_probe__';
      wrap.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;pointer-events:none;';
      const mkEl = (tag, cls, id, txt) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (id) n.id = id;
        if (txt !== undefined) n.textContent = txt;
        return n;
      };
      const previewPre = mkEl('pre', '', '__probe_preview_pre__');
      const mdSurface = mkEl('div', 'md-code-surface');
      const minH7 = mkEl('div', 'min-h-7');
      minH7.appendChild(mkEl('div', 'font-sans text-base', '__probe_minh7_sans__', 'markdown'));
      const p3 = mkEl('div', 'p-3');
      const bleed = mkEl('div', 'bleed-contain font-sans whitespace-normal', '__probe_bleed__');
      const ul = mkEl('ul');
      const li = mkEl('li', '', '__probe_li__');
      li.appendChild(mkEl('strong', '', '__probe_strong__', '触发条件：'));
      li.appendChild(document.createTextNode('普通文本'));
      li.appendChild(mkEl('code', '', '__probe_code__', '<= 40'));
      ul.appendChild(li);
      bleed.appendChild(ul);
      p3.appendChild(bleed);
      mdSurface.appendChild(minH7);
      mdSurface.appendChild(p3);
      previewPre.appendChild(mdSurface);
      const rawPre = mkEl('pre', '', '__probe_raw_pre__');
      const rawP3 = mkEl('div', 'p-3');
      rawP3.appendChild(mkEl('code', '', '__probe_raw_code__', 'const x = 1;'));
      rawPre.appendChild(rawP3);
      wrap.appendChild(previewPre);
      wrap.appendChild(mkEl('div', 'font-sans font-semibold', '__probe_semibold__', 'Semibold'));
      wrap.appendChild(rawPre);
      try {
        host.appendChild(wrap);
        const snap = (el) => {
          if (!el) return null;
          const cs = getComputedStyle(el);
          return {
            fw: cs.fontWeight,
            fs: cs.fontSize,
            lh: cs.lineHeight,
            ffFirst: firstToken(cs.fontFamily),
            ff: cs.fontFamily.slice(0, 90),
          };
        };
        const outerEl = document.querySelector('[data-markdown-root]');
        const minh7El = document.getElementById('__probe_minh7_sans__');
        const bleedEl = document.getElementById('__probe_bleed__');
        const liEl = document.getElementById('__probe_li__');
        const strongEl = document.getElementById('__probe_strong__');
        const semiboldEl = document.getElementById('__probe_semibold__');
        const codeEl = document.getElementById('__probe_code__');
        const rawCodeEl = document.getElementById('__probe_raw_code__');

        probe = {
          outerRoot: snap(outerEl),
          minH7Sans: snap(minh7El),
          bleedContain: snap(bleedEl),
          bleedLi: snap(liEl),
          bleedStrong: snap(strongEl),
          fontSemibold: snap(semiboldEl),
          bleedCode: snap(codeEl),
          rawCode: snap(rawCodeEl),
        };

        const checkNormal = (label, s) => {
          if (!s) return;
          if (s.fw !== '400') {
            violations.push({ type: 'probe-weight-not-400', inShadow: false, shadowHost: null, el: label, fontWeight: s.fw, fontFamily: s.ff, text: label });
          }
          if (expectedSansFirst && s.ffFirst !== expectedSansFirst) {
            violations.push({ type: 'probe-sans-mismatch', inShadow: false, shadowHost: null, el: label, fontWeight: s.fw, fontFamily: s.ff, text: label });
          }
        };
        const checkBold = (label, s) => {
          if (!s) return;
          if (!(Number(s.fw) >= 600)) {
            violations.push({ type: 'probe-bold-squashed', inShadow: false, shadowHost: null, el: label, fontWeight: s.fw, fontFamily: s.ff, text: label });
          }
        };
        const checkMono = (label, s) => {
          if (!s) return;
          if (expectedMonoFirst && s.ffFirst !== expectedMonoFirst) {
            violations.push({ type: 'probe-mono-mismatch', inShadow: false, shadowHost: null, el: label, fontWeight: s.fw, fontFamily: s.ff, text: label });
          }
        };

        checkNormal('probe:.min-h-7 .font-sans', probe.minH7Sans);
        checkNormal('probe:.bleed-contain', probe.bleedContain);
        checkNormal('probe:.bleed-contain li', probe.bleedLi);
        checkBold('probe:.bleed-contain strong', probe.bleedStrong);
        checkBold('probe:.font-sans.font-semibold', probe.fontSemibold);
        checkMono('probe:.bleed-contain code', probe.bleedCode);
        checkMono('probe:raw pre code', probe.rawCode);
      } finally {
        wrap.remove();
      }
    }
  }

  return {
    title: document.title,
    styleActive,
    palette,
    theme,
    bodyHole: document.body ? document.body.getAttribute('data-has-browser-hole') : null,
    expectedSansFirst,
    expectedMonoFirst,
    scanned,
    shadowRoots,
    probe,
    violationCount: violations.length,
    violations: violations.slice(0, 40)
  };
})()`;

async function main() {
  const hardTimer = setTimeout(() => {
    console.error('[audit-typography-cdp] Hard timeout after 15s');
    process.exit(1);
  }, 15000);
  if (typeof hardTimer.unref === 'function') hardTimer.unref();

  const { port, json } = parseArgs(process.argv);
  let pages;
  try {
    pages = await cdp.listPages(port);
  } catch (err) {
    console.error(`[audit-typography-cdp] Cannot connect to CDP port ${port}: ${err.message}`);
    process.exit(2);
  }

  const eligible = (pages || []).filter((p) => p && p.webSocketDebuggerUrl && cdp.isEligibleTarget(p));
  if (eligible.length === 0) {
    console.error(`[audit-typography-cdp] No eligible Antigravity pages found on port ${port}`);
    process.exit(2);
  }

  const results = [];
  let totalViolations = 0;

  for (const page of eligible) {
    const sess = await cdp.CdpSession.connect(page.webSocketDebuggerUrl).catch((err) => {
      console.warn(`[audit-typography-cdp] Failed to connect to page ${page.id || page.url}: ${err && err.message ? err.message : err}`);
      return null;
    });
    if (!sess) continue;
    try {
      const res = await sess.send('Runtime.evaluate', {
        expression: AUDIT_EXPRESSION,
        returnByValue: true,
      });
      const val = res && res.result && res.result.value;
      if (val) {
        results.push({ id: page.id, url: cdp.redactSensitiveUrl(page.url), ...val });
        totalViolations += val.violationCount || 0;
      }
    } finally {
      sess.close();
    }
  }

  if (json) {
    console.log(JSON.stringify({ port, totalViolations, pages: results }, null, 2));
  } else {
    for (const r of results) {
      console.log(
        `[page] "${r.title}" palette=${r.palette || 'none'} theme=${r.theme || 'none'} hole=${r.bodyHole || 'none'} scanned=${r.scanned} shadows=${r.shadowRoots} violations=${r.violationCount}`
      );
      if (r.probe) {
        const p = r.probe;
        const fmt = (s) => (s ? `fw=${s.fw} fs=${s.fs} lh=${s.lh} ff=${s.ffFirst}` : 'null');
        console.log(
          `  [probe] outerRoot(${fmt(p.outerRoot)}) | minH7(${fmt(p.minH7Sans)}) | bleed(${fmt(p.bleedContain)}) | li(${fmt(p.bleedLi)}) | strong(${fmt(p.bleedStrong)}) | semibold(${fmt(p.fontSemibold)}) | bleedCode(${fmt(p.bleedCode)}) | rawCode(${fmt(p.rawCode)})`
        );
      }
      for (const v of r.violations) {
        const where = v.inShadow ? `shadow(${v.shadowHost}) ` : '';
        console.log(`  - [${v.type}] ${where}${v.el} | ff=${v.fontFamily}${v.fontWeight ? ` | fw=${v.fontWeight}` : ''} | "${v.text}"`);
      }
    }
    console.log(`[audit-typography-cdp] Total violations: ${totalViolations}`);
  }

  clearTimeout(hardTimer);
  process.exit(totalViolations > 0 ? 1 : 0);
}

main();
