import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const cdp = require(path.join(ROOT, 'cdp.js'));
const hostSelectors = require(path.join(ROOT, 'src', 'compat', 'host-selectors.cjs'));
const strictFocus = require(path.join(ROOT, 'src', 'runtime', 'strict-input-focus.js'));
const ctxMenuMod = require(path.join(ROOT, 'context-menu-btw.js'));

function createFocusEnv({ startNow = 1000 } = {}) {
  let now = startNow;
  const docListeners = new Map();
  const winListeners = new Map();
  let listenerBalance = 0;

  const addTo = (map, type, fn) => {
    if (!map.has(type)) map.set(type, new Set());
    const bucket = map.get(type);
    if (!bucket.has(fn)) {
      bucket.add(fn);
      listenerBalance += 1;
    }
  };
  const removeFrom = (map, type, fn) => {
    const bucket = map.get(type);
    if (bucket && bucket.delete(fn)) listenerBalance -= 1;
  };
  const dispatchFrom = (map, target, ev) => {
    const eventObj = { target, currentTarget: target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...ev };
    for (const fn of [...(map.get(eventObj.type) || [])]) fn(eventObj);
    return eventObj;
  };

  class MockHTMLElement {
    constructor(tagName) {
      this.nodeType = 1;
      this.tagName = String(tagName).toUpperCase();
      this._attrs = new Map();
      this.children = [];
      this.parentElement = null;
      this.parentNode = null;
      this.style = { setProperty() {}, removeProperty() {} };
      this.className = '';
      this.id = '';
      this.hidden = false;
      this.disabled = false;
      this._text = '';
      this._listeners = new Map();
      const self = this;
      this.classList = {
        add(c) { if (!self.className.split(/\s+/).includes(c)) self.className = `${self.className} ${c}`.trim(); },
        remove(c) { self.className = self.className.split(/\s+/).filter((x) => x !== c).join(' '); },
        contains(c) { return self.className.split(/\s+/).filter(Boolean).includes(c); },
      };
    }
    get isConnected() {
      let cur = this;
      while (cur) {
        if (cur === doc.documentElement) return true;
        cur = cur.parentElement;
      }
      return false;
    }
    get textContent() { return this.children.length ? this._text + this.children.map((c) => c.textContent).join('') : this._text; }
    set textContent(v) { this._text = String(v ?? ''); this.children.length = 0; }
    get firstChild() { return this.children[0] || null; }
    setAttribute(k, v) {
      this._attrs.set(k, String(v));
      if (k === 'id') this.id = String(v);
      if (k === 'class') this.className = String(v);
      if (k === 'hidden') this.hidden = true;
    }
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null; }
    hasAttribute(k) { return this._attrs.has(k); }
    removeAttribute(k) { this._attrs.delete(k); if (k === 'hidden') this.hidden = false; }
    appendChild(child) { child.parentElement = child.parentNode = this; this.children.push(child); return child; }
    removeChild(child) {
      this.children = this.children.filter((c) => c !== child);
      child.parentElement = child.parentNode = null;
      return child;
    }
    remove() { if (this.parentElement) this.parentElement.removeChild(this); }
    contains(other) {
      let cur = other;
      while (cur) { if (cur === this) return true; cur = cur.parentElement; }
      return false;
    }
    addEventListener(type, fn) { addTo(this._listeners, type, fn); }
    removeEventListener(type, fn) { removeFrom(this._listeners, type, fn); }
    dispatchEvent(ev) { return dispatchFrom(this._listeners, this, ev); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    querySelectorAll(sel) {
      const out = [];
      const parts = String(sel).split(',').map((s) => s.trim()).filter(Boolean);
      const matchOne = (el, s) => {
        if (s.startsWith('#')) return el.id === s.slice(1).replace(/\\/g, '');
        if (s.startsWith('.')) return el.classList.contains(s.slice(1));
        const mTid = /^\[data-testid="([^"]+)"\]$/.exec(s);
        if (mTid) return el.getAttribute('data-testid') === mTid[1];
        const mCe = /^\[contenteditable="([^"]+)"\]$/.exec(s);
        if (mCe) return el.getAttribute('contenteditable') === mCe[1];
        const mIdPrefix = /^\[id\^="([^"]+)"\]\[role="([^"]+)"\]$/.exec(s);
        if (mIdPrefix) return el.id.startsWith(mIdPrefix[1]) && el.getAttribute('role') === mIdPrefix[2];
        if (s === 'textarea') return el.tagName === 'TEXTAREA';
        return false;
      };
      const walk = (n) => {
        for (const c of n.children || []) {
          if (parts.some((p) => matchOne(c, p))) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    closest(sel) {
      const parts = String(sel).split(',').map((s) => s.trim()).filter(Boolean);
      for (let cur = this; cur; cur = cur.parentElement) {
        for (const s of parts) {
          if (s.startsWith('.') && cur.classList?.contains(s.slice(1))) return cur;
          const mTid = /^\[data-testid="([^"]+)"\]$/.exec(s);
          if (mTid && cur.getAttribute?.('data-testid') === mTid[1]) return cur;
          if (s === '[data-ag-prism-pe-owned="1"]' && cur.getAttribute?.('data-ag-prism-pe-owned') === '1') return cur;
        }
      }
      return null;
    }
  }

  let nativeFocusCalls = 0;
  MockHTMLElement.prototype.focus = function nativeFocus() {
    nativeFocusCalls += 1;
    const prev = doc.activeElement;
    if (prev !== this) {
      doc.activeElement = this;
      dispatchFrom(docListeners, this, { type: 'focusin', relatedTarget: prev });
    }
  };
  MockHTMLElement.prototype.blur = function nativeBlur() {
    if (doc.activeElement === this) doc.activeElement = doc.body;
  };
  const origProtoFocus = MockHTMLElement.prototype.focus;

  const doc = {
    hidden: false,
    body: null,
    head: null,
    documentElement: null,
    activeElement: null,
    createElement: (tag) => new MockHTMLElement(tag),
    getElementById: (id) => doc.documentElement.querySelector('#' + id),
    querySelector: (sel) => doc.documentElement.querySelector(sel),
    querySelectorAll: (sel) => doc.documentElement.querySelectorAll(sel),
    addEventListener: (t, fn) => addTo(docListeners, t, fn),
    removeEventListener: (t, fn) => removeFrom(docListeners, t, fn),
    dispatchEvent: (ev) => dispatchFrom(docListeners, ev.target || doc.body, ev),
  };
  const win = {
    document: doc,
    HTMLElement: MockHTMLElement,
    Event: class MockEvent { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } },
    InputEvent: class MockInputEvent { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } },
    Date: { now: () => now },
    addEventListener: (t, fn) => addTo(winListeners, t, fn),
    removeEventListener: (t, fn) => removeFrom(winListeners, t, fn),
    dispatchEvent: (ev) => {
      const r = dispatchFrom(winListeners, ev.target || doc.body, ev);
      dispatchFrom(docListeners, ev.target || doc.body, ev);
      return r;
    },
  };
  doc.defaultView = win;
  doc.documentElement = new MockHTMLElement('html');
  doc.head = new MockHTMLElement('head');
  doc.body = new MockHTMLElement('body');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.activeElement = doc.body;

  // Build realistic Antigravity DOM: sidebar + main composer + subagent composer
  const sidebarRow = new MockHTMLElement('div');
  sidebarRow.setAttribute('data-testid', 'conversation-row-sidebar');
  doc.body.appendChild(sidebarRow);

  const mainBox = new MockHTMLElement('div');
  mainBox.setAttribute('data-testid', 'agent-input-box');
  const mainCard = new MockHTMLElement('div');
  mainCard.className = 'surface-composer-card';
  const mainEditor = new MockHTMLElement('div');
  mainEditor.setAttribute('data-testid', 'composer-editor');
  mainEditor.setAttribute('contenteditable', 'true');
  const mainTextP = new MockHTMLElement('p');
  mainEditor.appendChild(mainTextP);
  const mainFooter = new MockHTMLElement('div');
  mainFooter.className = 'agy-composer-footer';
  const modelBtn = new MockHTMLElement('button');
  modelBtn.setAttribute('data-testid', 'model-selector-trigger');
  const sendBtn = new MockHTMLElement('button');
  sendBtn.setAttribute('data-testid', 'send-button');
  mainFooter.appendChild(modelBtn);
  mainFooter.appendChild(sendBtn);
  mainCard.appendChild(mainEditor);
  mainCard.appendChild(mainFooter);
  mainBox.appendChild(mainCard);
  doc.body.appendChild(mainBox);

  const subWrap = new MockHTMLElement('div');
  subWrap.setAttribute('data-testid', 'subagent-tab-content');
  const subComposer = new MockHTMLElement('div');
  subComposer.setAttribute('data-testid', 'subagent-tab-composer');
  const subTextarea = new MockHTMLElement('textarea');
  const subSendBtn = new MockHTMLElement('button');
  subSendBtn.setAttribute('type', 'submit');
  subComposer.appendChild(subTextarea);
  subComposer.appendChild(subSendBtn);
  subWrap.appendChild(subComposer);
  doc.body.appendChild(subWrap);

  return {
    doc,
    win,
    MockHTMLElement,
    origProtoFocus,
    sidebarRow,
    mainBox,
    mainCard,
    mainEditor,
    mainTextP,
    modelBtn,
    sendBtn,
    subComposer,
    subTextarea,
    subSendBtn,
    advance: (ms) => { now += ms; },
    getNow: () => now,
    getNativeFocusCalls: () => nativeFocusCalls,
    getListenerBalance: () => listenerBalance,
    triggerPointerDown: (target) => dispatchFrom(docListeners, target, { type: 'pointerdown' }),
    triggerMouseDown: (target) => dispatchFrom(winListeners, target, { type: 'mousedown' }),
    docListeners,
    triggerKeyDown: (opts) => win.dispatchEvent({ type: 'keydown', ...opts }),
    triggerAutoFocus: (target) => {
      const prev = doc.activeElement;
      doc.activeElement = target;
      dispatchFrom(docListeners, target, { type: 'focusin', relatedTarget: prev });
    },
  };
}

test('1 & 2. Default ON blocks programmatic .focus(), autoFocus/focusin, and bare-key focus stealing', () => {
  const env = createFocusEnv();
  const guard = strictFocus.mountStrictInputFocus({ win: env.win, doc: env.doc, now: env.getNow });
  assert.equal(guard.isEnabled(), true);

  // Conversation switch programmatic .focus() must be blocked
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.doc.body, 'Programmatic .focus() on main composer must be blocked');
  env.subTextarea.focus();
  assert.equal(env.doc.activeElement, env.doc.body, 'Programmatic .focus() on subagent composer must be blocked');

  // Native autoFocus / bypassed focusin must be blurred back immediately
  env.triggerAutoFocus(env.mainEditor);
  assert.equal(env.doc.activeElement, env.doc.body, 'Unauthorized autoFocus/focusin on composer must be blurred');

  // Bare key press while unfocused must NOT authorize and must block host focus steal
  env.triggerKeyDown({ key: 'a', code: 'KeyA', ctrlKey: false, metaKey: false, altKey: false });
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.doc.body, 'Bare key press must never unlock composer focus');

  // External non-composer element focus remains intact
  const extBtn = env.doc.createElement('button');
  env.doc.body.appendChild(extBtn);
  extBtn.focus();
  assert.equal(env.doc.activeElement, extBtn, 'External non-composer button focus must never be blocked');

  assert.ok(guard.getStats().blockedCount >= 4);
  guard.destroy();
  assert.equal(env.getListenerBalance(), 0);
  assert.equal(env.MockHTMLElement.prototype.focus, env.origProtoFocus);
});

test('3. Explicit pointerdown inside main or subagent composer grants scoped auth; outside/aux/send revokes', () => {
  const env = createFocusEnv();
  const guard = strictFocus.mountStrictInputFocus({ win: env.win, doc: env.doc, now: env.getNow });

  // Explicit click inside main composer paragraph grants auth for main composer ONLY
  env.triggerPointerDown(env.mainTextP);
  env.subTextarea.focus();
  assert.notEqual(env.doc.activeElement, env.subTextarea, 'Main click auth must NOT allow subagent composer focus steal');
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor, 'Explicit click inside main composer must allow focus');

  // Clicking outside (sidebar row) revokes auth immediately before blur completes
  const blockedBefore = guard.getStats().blockedCount;
  env.triggerPointerDown(env.sidebarRow);
  env.mainEditor.focus();
  assert.ok(guard.getStats().blockedCount > blockedBefore, 'Sidebar pointerdown must immediately revoke auth and block programmatic .focus()');
  env.sidebarRow.focus();
  assert.equal(env.doc.activeElement, env.sidebarRow);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.sidebarRow, 'Sidebar click must block subsequent composer re-focus');

  // Auxiliary button (model selector) inside composer does NOT authorize editor focus
  env.triggerPointerDown(env.modelBtn);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.sidebarRow, 'Clicking model selector trigger must NOT focus composer editor');

  // Explicit click inside [data-testid="subagent-tab-composer"] allows subagent textarea focus
  env.triggerPointerDown(env.subTextarea);
  env.subTextarea.focus();
  assert.equal(env.doc.activeElement, env.subTextarea, 'Explicit click inside subagent-tab-composer must allow focus');

  // Clicking send button revokes auth immediately; window mousedown capture works without binding doc mousedown
  assert.equal(env.docListeners.get('mousedown')?.size || 0, 0, 'Must never bind mousedown directly on document');
  env.triggerPointerDown(env.subSendBtn);
  env.doc.activeElement = env.subSendBtn;
  env.subTextarea.focus();
  assert.equal(env.doc.activeElement, env.subSendBtn, 'Clicking submit send button must revoke focus auth');

  env.triggerMouseDown(env.mainEditor);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor, 'Window capture mousedown inside composer must authorize focus');

  guard.destroy();
});

test('4. Explicit Ctrl+L / Cmd+L / Ctrl+I / Ctrl+K / Ctrl+/ shortcuts authorize focus; Ctrl+C does not', () => {
  const env = createFocusEnv();
  const guard = strictFocus.mountStrictInputFocus({ win: env.win, doc: env.doc, now: env.getNow });

  assert.equal(strictFocus.isExplicitFocusShortcut({ key: 'l', ctrlKey: true }), true);
  assert.equal(strictFocus.isExplicitFocusShortcut({ key: 'L', metaKey: true }), true);
  assert.equal(strictFocus.isExplicitFocusShortcut({ key: 'c', ctrlKey: true }), false);
  assert.equal(strictFocus.isExplicitFocusShortcut({ key: 'a', ctrlKey: false, metaKey: false }), false);

  // Ctrl+C must NOT authorize composer
  env.triggerKeyDown({ key: 'c', code: 'KeyC', ctrlKey: true });
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.doc.body);

  // Ctrl+L grants 500ms window
  env.triggerKeyDown({ key: 'l', code: 'KeyL', ctrlKey: true });
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor, 'Ctrl+L must allow composer focus');

  // Blurring and advancing past 500ms expires shortcut window, then Cmd+L works
  env.mainEditor.blur();
  env.advance(600);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.doc.body, 'Expired shortcut window must block focus');

  env.triggerKeyDown({ key: 'L', code: 'KeyL', metaKey: true });
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor, 'Cmd+L must allow composer focus');

  guard.destroy();
});

test('5. Active typing, IME compositionstart/end, paste, Slash confirm, and Prompt Enhancer writeback have 0 blocking', () => {
  const env = createFocusEnv();
  const guard = strictFocus.mountStrictInputFocus({ win: env.win, doc: env.doc, now: env.getNow });

  env.triggerPointerDown(env.mainEditor);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor);

  // Advance well past 1000ms gesture window to verify continuous active editing stays unblocked
  env.advance(5000);

  // Normal typing & IME composition + Enter to commit IME candidate must NOT trigger postSend block
  env.doc.dispatchEvent({ type: 'compositionstart', target: env.mainEditor });
  const imeEnter = env.triggerKeyDown({ key: 'Enter', isComposing: true, keyCode: 229 });
  assert.equal(imeEnter.defaultPrevented, false);
  env.doc.dispatchEvent({ type: 'compositionend', target: env.mainEditor });
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor, 'IME commit Enter must NOT block composer');

  // Slash command menu Enter confirm + option click must NOT trigger postSend block
  const slashMenu = env.doc.createElement('div');
  slashMenu.setAttribute('data-testid', 'slash-command-menu');
  const slashOpt = env.doc.createElement('div');
  slashOpt.id = 'typeahead-item-0';
  slashOpt.setAttribute('role', 'option');
  slashMenu.appendChild(slashOpt);
  env.doc.body.appendChild(slashMenu);
  env.triggerKeyDown({ key: 'Enter', shiftKey: false });
  assert.equal(guard.getStats().postSendBlocking, false, 'Slash menu Enter must NOT set postSendBlockUntil');
  env.triggerPointerDown(slashOpt);
  slashMenu.remove();
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor, 'Slash option click must allow editor re-focus');

  // Prompt Enhancer writeback inside active composer: 0 blocking & 0 dropped characters
  const peBtn = env.doc.createElement('button');
  peBtn.setAttribute('data-testid', 'prism-prompt-enhancer-btn');
  env.mainFooter = env.mainCard.querySelector('.agy-composer-footer');
  env.mainFooter.appendChild(peBtn);
  env.triggerPointerDown(peBtn);
  env.advance(100);
  env.mainEditor.focus();
  env.mainEditor.textContent = 'Enhanced prompt text with full details';
  assert.equal(env.doc.activeElement, env.mainEditor);
  assert.equal(env.mainEditor.textContent, 'Enhanced prompt text with full details');

  guard.destroy();
});

test('6. Enter send and Send-button click revoke auth and block subsequent async .focus() stealback', () => {
  const env = createFocusEnv();
  const guard = strictFocus.mountStrictInputFocus({ win: env.win, doc: env.doc, now: env.getNow });

  // A) Plain Enter send
  env.triggerPointerDown(env.mainEditor);
  env.mainEditor.focus();
  const enterEv = env.triggerKeyDown({ key: 'Enter', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false });
  assert.equal(enterEv.defaultPrevented, false, 'Enter send itself must not be blocked');
  assert.equal(guard.getStats().postSendBlocking, true);

  // Host blurs / re-renders and asynchronously tries to steal focus back within 1200ms
  env.mainEditor.blur();
  env.advance(150);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.doc.body, 'Async .focus() after Enter send must be blocked');
  env.triggerAutoFocus(env.mainEditor);
  assert.equal(env.doc.activeElement, env.doc.body, 'Async focusin after Enter send must be blurred');

  // Even after 1200ms expires, still blocked until explicit user click or shortcut
  env.advance(1500);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.doc.body, 'Focus remains blocked after postSend window until explicit user gesture');

  // B) Explicit click unlocks, then Send button click revokes and blocks async stealback
  env.triggerPointerDown(env.mainEditor);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor);
  env.triggerPointerDown(env.sendBtn);
  env.doc.activeElement = env.sendBtn;
  env.advance(80);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.sendBtn, 'Async .focus() after clicking send button must be blocked');

  guard.destroy();
});

test('7. Switching off unhooks listeners & restores native .focus(); toggling off -> on re-arms guard', () => {
  const env = createFocusEnv();
  const guard = strictFocus.mountStrictInputFocus({ win: env.win, doc: env.doc, now: env.getNow });
  assert.notEqual(env.MockHTMLElement.prototype.focus, env.origProtoFocus);
  assert.ok(env.getListenerBalance() > 0);

  guard.setEnabled(false);
  assert.equal(guard.isEnabled(), false);
  assert.equal(env.MockHTMLElement.prototype.focus, env.origProtoFocus, 'Disabling must restore native HTMLElement.prototype.focus');
  assert.equal(env.getListenerBalance(), 0, 'Disabling must remove all active listeners (0 leaks)');

  // Programmatic .focus() works natively when off
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor);

  // Re-enable off -> on while unfocused restores interception
  env.mainEditor.blur();
  guard.setEnabled(true);
  assert.equal(guard.isEnabled(), true);
  assert.notEqual(env.MockHTMLElement.prototype.focus, env.origProtoFocus);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.doc.body, 'Re-enabling off -> on must resume blocking programmatic .focus()');

  guard.destroy();
  assert.equal(env.MockHTMLElement.prototype.focus, env.origProtoFocus);
  assert.equal(env.getListenerBalance(), 0);
});

test('8. Ch1 bundle integration, schema/native/Swift <=121111B, host-selectors, and 9-locale Dock parity', () => {
  // Source constraints on strict-input-focus.js
  const srcPath = path.join(ROOT, 'src', 'runtime', 'strict-input-focus.js');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  assert.ok(srcText.split(/\r?\n/).length <= 250, 'strict-input-focus.js must be <= 250 lines');
  assert.equal(/innerHTML|outerHTML|insertAdjacentHTML/.test(srcText), false);
  assert.equal(/Object\.assign\s*\([^,)]+\.prototype/.test(srcText), false);
  assert.ok(srcText.includes('@host-compat'));

  // host-selectors.cjs & Ch1 bundle inclusion
  assert.ok(hostSelectors.HOST_INTERACTION_SELECTORS.composerInputTargets.includes('subagent-tab-composer'));
  assert.ok(hostSelectors.HOST_INTERACTION_SELECTORS.composerSendButtons.includes('send-button'));
  assert.ok(cdp.RUNTIME_PARTS.includes('src/runtime/strict-input-focus.js'));

  // Schema & config.example.json & Swift size limit
  assert.equal(cdp.CONFIG_SCHEMA.strictInputFocus.default, 'on');
  assert.equal(cdp.CONFIG_SCHEMA.strictInputFocus.dockOnly, true);
  assert.equal(cdp.DEFAULT_CONFIG.strictInputFocus, 'on');
  const exampleCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.example.json'), 'utf8'));
  assert.equal(exampleCfg.strictInputFocus, 'on');

  const csText = fs.readFileSync(path.join(ROOT, 'installer', 'common', 'CdpClient.cs'), 'utf8');
  const swiftBuf = fs.readFileSync(path.join(ROOT, 'installer', 'macos', 'Common', 'CdpClient.swift'));
  assert.ok(csText.includes('"strictInputFocus"'));
  assert.ok(swiftBuf.toString('utf8').includes('"strictInputFocus"'));
  assert.ok(swiftBuf.length <= 121111, `CdpClient.swift ${swiftBuf.length} B must stay <= 121,111 B`);

  // Ch1 budget < 450,000 B & runtime VM lifecycle integration (on -> off -> on -> destroy)
  const ch1Expr = cdp.buildInjectExpression({ ...cdp.DEFAULT_CONFIG, language: 'auto' }, { noDiskCache: true });
  const ch1Bytes = Buffer.byteLength(ch1Expr, 'utf8');
  assert.ok(ch1Bytes < 450000, `Ch1 auto bytes ${ch1Bytes} must stay < 450,000 B`);

  const env = createFocusEnv();
  const sb = {
    window: null,
    globalThis: null,
    self: null,
    document: env.doc,
    HTMLElement: env.MockHTMLElement,
    Event: env.win.Event,
    InputEvent: env.win.InputEvent,
    location: { href: 'vscode-file://antigravity/index.html', pathname: '/' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { language: 'zh-CN', languages: ['zh-CN'] },
    performance: { now: () => env.getNow() },
    addEventListener: env.win.addEventListener,
    removeEventListener: env.win.removeEventListener,
    dispatchEvent: env.win.dispatchEvent,
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} disconnect() {} },
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    Map, Set, WeakMap, WeakSet, Array, Object, String, Number, Boolean, Math, Date, JSON, RegExp, Error, Promise, Intl,
    Uint8Array, Uint16Array, Uint32Array, Int32Array, Float32Array, TextEncoder, TextDecoder, URL, atob, btoa,
  };
  sb.window = sb.globalThis = sb.self = sb;
  env.doc.defaultView = sb;
  try {
    const ch1Res = vm.runInNewContext(ch1Expr, sb);
    assert.equal(ch1Res.status, 'ok', `Ch1 inject failed: ${JSON.stringify(ch1Res)}`);
    assert.ok(sb.__agPrismStrictInputFocus, 'Ch1 must expose __agPrismStrictInputFocus');
    assert.ok(sb.__agPrism, 'Ch1 must mount __agPrism');

    // Default on blocks programmatic .focus()
    env.mainEditor.focus();
    assert.equal(env.doc.activeElement, env.doc.body);

    // Hot refreshConfig to off disables guard and restores native focus
    sb.__agPrism.refreshConfig({ ...cdp.DEFAULT_CONFIG, strictInputFocus: 'off' });
    env.mainEditor.focus();
    assert.equal(env.doc.activeElement, env.mainEditor);

    // Hot refreshConfig back to on re-arms guard
    env.mainEditor.blur();
    sb.__agPrism.refreshConfig({ ...cdp.DEFAULT_CONFIG, strictInputFocus: 'on' });
    env.mainEditor.focus();
    assert.equal(env.doc.activeElement, env.doc.body);

    // Teardown restores native focus
    sb.__agPrism.destroy();
    assert.equal(env.MockHTMLElement.prototype.focus, env.origProtoFocus);
  } finally {
    sb.__agPrism?.destroy?.();
  }

  // 9-locale Dock i18n parity & 0 Hanzi in non-CJK locales
  const i18nBox = { window: {}, globalThis: {} };
  i18nBox.window = i18nBox.globalThis = i18nBox;
  const ctx = vm.createContext(i18nBox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor', 'prism-dock', 'dock-i18n-v2-cjk.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor', 'prism-dock', 'dock-i18n-v2-latin.js'), 'utf8'), ctx);
  const packs = i18nBox.__agPrismDockI18n.packs;
  for (const loc of ['zh-CN', 'zh-TW', 'ja', 'ko', 'en', 'es', 'fr', 'de', 'tr']) {
    assert.ok(packs[loc]?.wsStrictInputFocus?.length > 0, `Missing wsStrictInputFocus for ${loc}`);
    assert.ok(packs[loc]?.wsStrictInputFocusDesc?.length > 0, `Missing wsStrictInputFocusDesc for ${loc}`);
    if (['ko', 'en', 'es', 'fr', 'de', 'tr'].includes(loc)) {
      assert.equal(/[\u3400-\u9FFF\uF900-\uFAFF]/.test(packs[loc].wsStrictInputFocus), false, `Hanzi leak in ${loc}.wsStrictInputFocus`);
      assert.equal(/[\u3400-\u9FFF\uF900-\uFAFF]/.test(packs[loc].wsStrictInputFocusDesc), false, `Hanzi leak in ${loc}.wsStrictInputFocusDesc`);
    }
  }
});

test('9. Codex P1/P2 regression: Tab/Shift+Tab navigation, allowReturnFocus, and non-shadowing prototype restore', () => {
  const env = createFocusEnv();
  class SubTextArea extends env.MockHTMLElement {}
  env.win.HTMLTextAreaElement = SubTextArea;
  const guard = strictFocus.mountStrictInputFocus({ win: env.win, doc: env.doc, now: env.getNow });

  // Tab / Shift+Tab from outside lets native focusin land cleanly, then consumes one-shot token
  env.triggerPointerDown(env.outsideBtn);
  env.doc.activeElement = env.outsideBtn;
  env.triggerKeyDown({ key: 'Tab', shiftKey: false });
  env.triggerAutoFocus(env.mainEditor);
  assert.equal(env.doc.activeElement, env.mainEditor, 'Tab navigation into composer must NOT be blurred');

  env.triggerPointerDown(env.outsideBtn);
  env.doc.activeElement = env.outsideBtn;
  env.triggerKeyDown({ key: 'Tab', shiftKey: true });
  env.triggerAutoFocus(env.mainEditor);
  assert.equal(env.doc.activeElement, env.mainEditor, 'Shift+Tab navigation into composer must NOT be blurred');

  // Programmatic .focus() right after Tab without focusin must still stay blocked
  env.triggerPointerDown(env.outsideBtn);
  env.doc.activeElement = env.outsideBtn;
  env.triggerKeyDown({ key: 'Tab' });
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.outsideBtn, 'Tab key must not unlock background programmatic .focus()');

  // allowReturnFocus authorizes one explicit return focus (e.g. closing Dock) without opening general bypass
  assert.equal(strictFocus.allowReturnFocus(env.doc, env.mainEditor, 120), true);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor);

  // Teardown must NOT leave an own shadowing .focus on HTMLTextAreaElement.prototype
  guard.destroy();
  assert.equal(Object.prototype.hasOwnProperty.call(SubTextArea.prototype, 'focus'), false, 'Child prototype must not retain own .focus shadow after destroy()');
  assert.equal(env.MockHTMLElement.prototype.focus, env.origProtoFocus);
});

test('10. Selection quote/comment/btw triggers and Comment C shortcut authorize composer focus, and context-menu-btw calls allowReturnFocus', async () => {
  const env = createFocusEnv();
  env.mainEditor.setAttribute('data-lexical-editor', 'true');
  const guard = strictFocus.mountStrictInputFocus({ win: env.win, doc: env.doc, now: env.getNow });

  const quoteTids = [
    'selection-quote-button',
    'selection-btw-button',
    'selection-popup-quote-button',
    'terminal-selection-popup-quote-button',
    'html-selection-add-to-chat',
    'pane-selection-add-to-chat',
    'selection-comment-button',
    'html-selection-comment',
  ];

  // Build floating .agy-selection-pill container outside composer (without requiring .selection-quote-popup)
  const pill = env.doc.createElement('div');
  pill.className = 'agy-selection-pill';
  env.doc.body.appendChild(pill);

  // 1) Each quote/comment/add-to-chat/btw button unlocks focus after outside selection AND during postSendBlockUntil
  for (const tid of quoteTids) {
    const btn = env.doc.createElement('button');
    btn.setAttribute('data-testid', tid);
    const labelSpan = env.doc.createElement('span');
    labelSpan.textContent = 'Quote';
    btn.appendChild(labelSpan);
    pill.appendChild(btn);

    // Case A: prior outside pointerdown set gestureRevoked = true
    env.triggerPointerDown(env.sidebarRow);
    env.doc.activeElement = env.sidebarRow;
    env.mainEditor.focus();
    assert.equal(env.doc.activeElement, env.sidebarRow, 'Outside selection must block focus before quote/comment click');

    env.triggerPointerDown(labelSpan);
    env.mainEditor.focus();
    assert.equal(env.doc.activeElement, env.mainEditor, `${tid} click after outside selection must authorize editor.focus()`);

    // Also verify focusin (autoFocus / async rAF) is allowed right after click
    env.doc.activeElement = env.doc.body;
    env.triggerPointerDown(btn);
    env.triggerAutoFocus(env.mainEditor);
    assert.equal(env.doc.activeElement, env.mainEditor, `${tid} click must authorize focusin on [data-lexical-editor="true"]`);

    // Case B: inside postSendBlockUntil after Enter send
    env.triggerKeyDown({ key: 'Enter', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false });
    assert.equal(guard.getStats().postSendBlocking, true);
    env.doc.activeElement = env.doc.body;
    env.advance(100);
    env.mainEditor.focus();
    assert.equal(env.doc.activeElement, env.doc.body, 'postSendBlockUntil blocks unprompted focus');

    env.triggerPointerDown(btn);
    env.mainEditor.focus();
    assert.equal(env.doc.activeElement, env.mainEditor, `${tid} click must override postSendBlockUntil`);

    btn.remove();
  }

  // Generic button inside bare .agy-selection-pill (without .selection-quote-popup) also authorizes
  const genericPillBtn = env.doc.createElement('button');
  const genericIcon = env.doc.createElement('span');
  genericPillBtn.appendChild(genericIcon);
  pill.appendChild(genericPillBtn);
  env.triggerPointerDown(env.sidebarRow);
  env.doc.activeElement = env.sidebarRow;
  env.triggerPointerDown(genericIcon);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor, 'Bare .agy-selection-pill button must authorize editor.focus()');
  env.doc.activeElement = env.doc.body;
  env.triggerPointerDown(genericPillBtn);
  env.triggerAutoFocus(env.mainEditor);
  assert.equal(env.doc.activeElement, env.mainEditor, 'Bare .agy-selection-pill button must authorize focusin');
  genericPillBtn.remove();

  // 2) Comment C shortcut (c / C / KeyC without modifiers) authorizes ONLY while selection pill is open
  for (const keyOpts of [
    { key: 'c', code: 'KeyC', ctrlKey: false, metaKey: false, altKey: false },
    { key: 'C', code: 'KeyC', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true },
  ]) {
    env.triggerPointerDown(env.sidebarRow);
    env.doc.activeElement = env.sidebarRow;
    env.triggerKeyDown(keyOpts);
    env.mainEditor.focus();
    assert.equal(env.doc.activeElement, env.mainEditor, `Pressing ${keyOpts.key} with .agy-selection-pill open must authorize editor.focus()`);

    env.doc.activeElement = env.doc.body;
    env.triggerKeyDown(keyOpts);
    env.triggerAutoFocus(env.mainEditor);
    assert.equal(env.doc.activeElement, env.mainEditor, `Pressing ${keyOpts.key} with .agy-selection-pill open must authorize focusin`);
  }

  // Also test when only [data-testid="selection-comment-button"] is present (without .agy-selection-pill)
  pill.remove();
  const standaloneCommentBtn = env.doc.createElement('button');
  standaloneCommentBtn.setAttribute('data-testid', 'selection-comment-button');
  env.doc.body.appendChild(standaloneCommentBtn);
  env.triggerPointerDown(env.sidebarRow);
  env.doc.activeElement = env.sidebarRow;
  env.triggerKeyDown({ key: 'c', code: 'KeyC', ctrlKey: false, metaKey: false, altKey: false });
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor, 'Pressing c with selection-comment-button open must authorize focus');
  standaloneCommentBtn.remove();

  // Pressing c with NO selection pill open must revoke auth and block focus
  env.triggerPointerDown(env.mainEditor);
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.mainEditor);
  env.mainEditor.blur();
  env.triggerKeyDown({ key: 'c', code: 'KeyC', ctrlKey: false, metaKey: false, altKey: false });
  env.mainEditor.focus();
  assert.equal(env.doc.activeElement, env.doc.body, 'Pressing c with no selection pill open must revoke auth and block editor.focus()');
  env.triggerAutoFocus(env.mainEditor);
  assert.equal(env.doc.activeElement, env.doc.body, 'Pressing c with no selection pill open must blur focusin');

  // 3) context-menu-btw.js calls __agPrismStrictInputFocus.allowReturnFocus before focusing editor & side-panel input
  const allowCalls = [];
  env.win.__agPrismStrictInputFocus = {
    allowReturnFocus(docArg, elArg, msArg) {
      allowCalls.push({ doc: docArg, el: elArg, ms: msArg });
      return strictFocus.allowReturnFocus(docArg, elArg, msArg);
    },
  };

  // Add side-question-panel input & descendant query support for context-menu-btw
  const sidePanel = env.doc.createElement('div');
  sidePanel.setAttribute('data-testid', 'side-question-panel');
  const sideInput = env.doc.createElement('div');
  sideInput.setAttribute('contenteditable', 'true');
  sideInput.setAttribute('data-lexical-editor', 'true');
  sidePanel.appendChild(sideInput);
  env.doc.body.appendChild(sidePanel);

  const origQs = env.doc.querySelector;
  const origExec = env.doc.execCommand;
  env.doc.execCommand = () => false;
  env.doc.createRange = () => ({ selectNodeContents() {}, collapse() {} });
  env.win.getSelection = () => ({ removeAllRanges() {}, addRange() {} });
  env.doc.querySelector = (sel) => {
    if (String(sel).includes('[data-testid="agent-input-box"] [contenteditable="true"]')) return env.mainEditor;
    if (String(sel).includes('[data-testid="side-question-panel"] [contenteditable="true"]')) return sideInput;
    return origQs(sel);
  };

  const pendingFns = [];
  const ctxCtrl = ctxMenuMod.createContextMenuController({
    doc: env.doc,
    win: env.win,
    loc: { pathname: '/c/cascade-test-1' },
    enabled: false,
    stepDelayMs: 0,
    setTimeout: (fn) => { pendingFns.push(fn); return pendingFns.length; },
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => { pendingFns.push(fn); return pendingFns.length; },
    cancelAnimationFrame: () => {},
  });

  // A) Fallback composer insertText via triggerBtw when no store is attached
  env.triggerPointerDown(env.sidebarRow);
  env.doc.activeElement = env.sidebarRow;
  const fallbackRes = ctxCtrl.triggerBtw('quoted snippet');
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.mode, 'fallback-composer');
  assert.equal(allowCalls.length, 1);
  assert.equal(allowCalls[0].doc, env.doc);
  assert.equal(allowCalls[0].el, env.mainEditor);
  assert.equal(env.doc.activeElement, env.mainEditor, 'context-menu-btw insertText must successfully focus mainEditor under strictInputFocus');

  // B) Redux / side-panel triggerBtw focus handoff to sideInput
  const convView = env.doc.createElement('div');
  convView.setAttribute('data-testid', 'conversation-view');
  convView.setAttribute('data-cascade-id', 'cascade-test-1');
  // Simulate React fiber store discovery via __reactFiber$ on convView
  const fakeStore = {
    getState: () => ({ ok: true }),
    dispatch: () => {},
  };
  convView.__reactFiber$test = { memoizedProps: { store: fakeStore } };
  env.doc.body.appendChild(convView);

  env.triggerPointerDown(env.sidebarRow);
  env.doc.activeElement = env.sidebarRow;
  const reduxRes = ctxCtrl.triggerBtw('side question quote');
  assert.equal(reduxRes.ok, true);
  assert.equal(reduxRes.mode, 'redux');
  while (pendingFns.length) pendingFns.shift()();
  assert.equal(allowCalls.length, 2);
  assert.equal(allowCalls[1].doc, env.doc);
  assert.equal(allowCalls[1].el, sideInput);
  assert.equal(env.doc.activeElement, sideInput, 'context-menu-btw triggerBtw must invoke allowReturnFocus and focus sideInput under strictInputFocus');

  ctxCtrl.destroy();
  env.doc.querySelector = origQs;
  env.doc.execCommand = origExec;
  guard.destroy();
});
