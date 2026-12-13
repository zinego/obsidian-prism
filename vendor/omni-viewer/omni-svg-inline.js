// Obsidian Prism — Omni Inline Markdown SVG Cards & Srcdoc Modal Bridge
(function (root) {
  'use strict';
  const ext = (root.__agPrismOmniExt = root.__agPrismOmniExt || {});

  const SVG_INLINE_CSS = [
    '.ag-omni-btn,.ag-omni-mermaid-zoom-btn,.ag-omni-inline-svg-zoom,.ag-omni-aux-bar,.ag-omni-sandbox-badge{font-family:var(--font-sans,system-ui,sans-serif)}',
    'html[data-ag-cs-motion="off"] .ag-omni-inline-svg-zoom{transition:none!important;animation:none!important}',
    '.ag-omni-inline-svg-card{position:relative;margin:0 0 8px;padding:12px;border-radius:10px;border:1px solid var(--ag-cs-border-2,var(--border,rgba(148,163,184,.22)));background:#fff;overflow:hidden}',
    '.ag-omni-inline-svg-img{display:block;max-width:100%;height:auto;margin:0 auto;cursor:zoom-in}',
    '.ag-omni-inline-svg-zoom{position:absolute;top:8px;right:8px;z-index:3;height:24px;padding:0 7px;border-radius:var(--ag-cs-r-sm,4px);border:1px solid var(--ag-cs-border-2,rgba(148,163,184,.22));background:var(--ag-cs-popover-bg,var(--card,rgba(20,23,30,.88)));color:var(--foreground,#e2e8f0);font-size:11px;cursor:pointer;opacity:0;transition:opacity .14s ease,background-color .14s ease}',
    '.ag-omni-inline-svg-card:hover>.ag-omni-inline-svg-zoom,.ag-omni-inline-svg-zoom:focus-visible{opacity:.92}',
    '.ag-omni-inline-svg-zoom:hover{opacity:1!important;background:color-mix(in srgb,var(--ag-cs-accent,var(--primary,#669DF6)) 18%,var(--card,#1e293b))}',
    '.ag-omni-aux-status{position:relative;flex:1 1 0%;min-height:240px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;background:var(--ag-cs-tonal-0,var(--background,#0B0B0E));color:var(--muted-foreground,#94a3b8);font-size:13px;pointer-events:auto}',
    '.ag-omni-aux-status-actions{display:flex;align-items:center;gap:8px}',
    '.ag-omni-svg-modal-backdrop{position:fixed;inset:0;z-index:2147483642;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(6,8,12,.72);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}',
    '.ag-omni-svg-modal{display:flex;flex-direction:column;width:min(1120px,92vw);height:min(820px,88vh);border-radius:var(--ag-cs-r-lg,12px);border:1px solid var(--ag-cs-border-2,rgba(148,163,184,.24));background:var(--ag-cs-popover-bg,var(--card,#14171f));color:var(--foreground,#f1f5f9);box-shadow:0 24px 64px rgba(0,0,0,.55);font-family:var(--font-sans,system-ui,sans-serif);overflow:hidden}',
    '.ag-omni-svg-modal-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-bottom:1px solid var(--ag-cs-border-1,rgba(148,163,184,.16));background:var(--ag-cs-tonal-2,rgba(255,255,255,.03));flex-shrink:0}',
    '.ag-omni-svg-modal-title{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}',
    '.ag-omni-svg-modal-toolbar{display:flex;align-items:center;gap:6px;flex-shrink:0}',
  ].join('');

  const MARKDOWN_PREVIEW_ROOT_SELECTOR = [
    '[data-markdown-root]',
    '[data-testid="commentable-content"]',
    '.markdown-body',
    '.rendered-markdown',
    '[data-testid="artifact-view"]',
  ].join(', ');

  function createSvgInlineRuntime(ctx) {
    const {
      W,
      D,
      getStateFlags,
      markNoTranslate,
      findClosest,
      parseFileUriToPath,
      getFileExt,
      getBaseName,
      getStrings,
      readVisualState,
      callOmniRpc,
      openExternalTarget,
      ensureServerMeta,
      openFile,
      sshExt,
    } = ctx;

    const INLINE_SVG_CACHE_MAX = 64;
    const inlineSvgDataCache = new Map();
    const inlineSvgInFlight = new Map();
    const decoratedInlineSvgWrappers = new Set();
    let activeSvgModalCleanup = null;
    const activeBridgeCleanups = new Set();

    function decodeSvgPillCandidate(raw) {
      if (!raw) return { filePath: '', sshHost: '' };
      const parsed = parseFileUriToPath(raw);
      let fp = parsed.filePath;
      if (!fp) return { filePath: '', sshHost: parsed.sshHost || '' };
      if (/%[0-9A-Fa-f]{2}/.test(fp)) {
        try { fp = decodeURIComponent(fp); } catch (_) {}
      }
      return { filePath: fp, sshHost: parsed.sshHost || '' };
    }

    function resolveMarkdownSvgPillInfo(btn) {
      if (!btn || typeof btn.getAttribute !== 'function') return { filePath: '', sshHost: '' };
      const titleRaw = btn.getAttribute('title') || '';
      const titleInfo = decodeSvgPillCandidate(titleRaw);
      const titlePath = titleInfo.filePath;
      const isAbs = (p) => /^(\/|[A-Za-z]:[\\/])/.test(p);
      let fallbackSshHost = titleInfo.sshHost || '';
      for (const attr of ['data-uri', 'data-file-uri', 'data-active-file-uri', 'title']) {
        const raw = btn.getAttribute(attr);
        if (!raw) continue;
        const info = decodeSvgPillCandidate(raw);
        if (info.sshHost && !fallbackSshHost) fallbackSshHost = info.sshHost;
        const fp = info.filePath;
        if (fp && getFileExt(fp) === 'svg') {
          if (/%[0-9A-Fa-f]{2}/.test(fp) && titlePath && isAbs(titlePath) && getFileExt(titlePath) === 'svg' && !/%[0-9A-Fa-f]{2}/.test(titlePath)) {
            return { filePath: titlePath, sshHost: info.sshHost || fallbackSshHost };
          }
          return { filePath: fp, sshHost: info.sshHost || fallbackSshHost };
        }
      }
      return { filePath: '', sshHost: '' };
    }

    function isStandaloneSvgWrapper(wrapper, bdi) {
      if (!wrapper || wrapper.tagName !== 'DIV' || !bdi || bdi.tagName !== 'BDI') return false;
      for (const ch of Array.from(wrapper.childNodes || [])) {
        if (ch === bdi) continue;
        if (ch.nodeType === 3) {
          if (String(ch.nodeValue || '').trim() !== '') return false;
        } else if (ch.nodeType === 1) {
          if (ch.getAttribute?.('data-ag-prism-omni-owned') === '1') continue;
          return false;
        }
      }
      return true;
    }

    async function fetchInlineAsset(filePath, sshHost = '', opts = {}) {
      const cleanHost = String(sshHost || '').trim();
      const bypassCache = Boolean(opts?.bypassCache);
      const cacheKey = `${cleanHost}\0${filePath}`;
      if (bypassCache) {
        inlineSvgDataCache.delete(cacheKey);
      } else {
        if (inlineSvgDataCache.has(cacheKey)) {
          const cached = inlineSvgDataCache.get(cacheKey);
          inlineSvgDataCache.delete(cacheKey);
          inlineSvgDataCache.set(cacheKey, cached);
          const m = /^data:([^;]+);base64,(.*)$/.exec(cached);
          return { ok: true, dataUrl: cached, mime: m ? m[1] : 'image/svg+xml', base64: m ? m[2] : '' };
        }
        const existing = inlineSvgInFlight.get(cacheKey);
        if (existing) return existing;
      }

      const promise = (async () => {
        const res = await callOmniRpc(
          'readInlineAsset',
          { path: filePath, ...(cleanHost ? { sshHost: cleanHost } : {}), ...(bypassCache ? { bypassCache: true } : {}) },
          15000
        );
        if (!res || !res.ok || !res.base64) {
          return { ok: false, disposed: Boolean(res?.disposed), status: res?.status || 0, error: res?.error || 'Failed to load inline asset' };
        }
        const mime = String(res.mime || 'image/svg+xml').split(';')[0].trim() || 'image/svg+xml';
        const dataUrl = `data:${mime};base64,${res.base64}`;
        inlineSvgDataCache.set(cacheKey, dataUrl);
        while (inlineSvgDataCache.size > INLINE_SVG_CACHE_MAX) {
          const oldest = inlineSvgDataCache.keys().next().value;
          if (oldest === undefined) break;
          inlineSvgDataCache.delete(oldest);
        }
        return { ok: true, dataUrl, mime, base64: res.base64 };
      })().finally(() => {
        if (inlineSvgInFlight.get(cacheKey) === promise) inlineSvgInFlight.delete(cacheKey);
      });

      if (!bypassCache) inlineSvgInFlight.set(cacheKey, promise);
      return promise;
    }

    function closeSvgPreviewModal() {
      if (typeof activeSvgModalCleanup === 'function') {
        try { activeSvgModalCleanup(); } catch (_) {}
        activeSvgModalCleanup = null;
      }
    }

    function generateBridgeToken() {
      try {
        const arr = new Uint8Array(16);
        if (W && W.crypto && typeof W.crypto.getRandomValues === 'function') {
          W.crypto.getRandomValues(arr);
          return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
        }
      } catch (_) {}
      return `wb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    }

    async function copyTextOnHost(txt) {
      const str = String(txt ?? '');
      const nav = (W && W.navigator) || (D && D.defaultView && D.defaultView.navigator);
      try {
        if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
          await nav.clipboard.writeText(str);
          return { ok: true };
        }
      } catch (_) {}
      if (D && D.body && typeof D.createElement === 'function') {
        try {
          const ta = D.createElement('textarea');
          ta.value = str;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          D.body.appendChild(ta);
          ta.select?.();
          const ok = typeof D.execCommand === 'function' ? D.execCommand('copy') : false;
          ta.remove?.();
          return { ok: Boolean(ok) };
        } catch (_) {}
      }
      return { ok: false };
    }

    function attachWorkbenchBridge({ iframe, bridgeToken, filePath, sshHost, viewerUrl, isDisposed }) {
      const targetWin = W || D?.defaultView;
      if (!targetWin || typeof targetWin.addEventListener !== 'function') return () => {};
      let cleaned = false;
      const sendReply = (id, ok, payload) => {
        if (cleaned || (isDisposed && isDisposed())) return;
        const cw = iframe?.contentWindow;
        if (!cw || typeof cw.postMessage !== 'function') return;
        const msg = { __agOmniWbBridgeResp: true, token: bridgeToken, id, ok: Boolean(ok) };
        if (ok) msg.result = payload;
        else { msg.transportError = true; msg.error = payload || 'Bridge error'; }
        try { cw.postMessage(msg, '*'); } catch (_) {}
      };

      const onMessage = async (ev) => {
        if (cleaned || (isDisposed && isDisposed())) return;
        if (!ev || !iframe || !iframe.contentWindow || ev.source !== iframe.contentWindow) return;
        const d = ev.data;
        if (!d || typeof d !== 'object') return;
        if (d.type === 'ag-prism-workbench-ready') {
          if (!iframe.hasAttribute('data-wb-ready')) iframe.setAttribute('data-wb-ready', '1');
          return;
        }
        if (d.__agOmniWbBridge !== true || d.token !== bridgeToken || typeof d.id !== 'string') return;
        const act = String(d.action || '');
        const p = d.payload && typeof d.payload === 'object' ? d.payload : {};
        try {
          if (act === 'workbenchMeta') {
            sendReply(d.id, true, await callOmniRpc('workbenchMeta', { path: filePath, sshHost, headBytes: p.headBytes, offset: p.offset, bypassCache: Boolean(p.bypassCache) }));
          } else if (act === 'workbenchStream') {
            sendReply(d.id, true, await callOmniRpc('workbenchStream', { path: filePath, sshHost, bypassCache: Boolean(p.bypassCache) }));
          } else if (act === 'copyText') {
            sendReply(d.id, true, await copyTextOnHost(p.text ?? ''));
          } else if (act === 'openExternal') {
            const target = viewerUrl || filePath;
            if (target) void openExternalTarget(target);
            sendReply(d.id, true, { ok: Boolean(target) });
          } else {
            sendReply(d.id, false, `Forbidden bridge action: ${act}`);
          }
        } catch (err) {
          sendReply(d.id, false, err?.message || 'Bridge RPC failed');
        }
      };

      targetWin.addEventListener('message', onMessage);
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        activeBridgeCleanups.delete(cleanup);
        try { targetWin.removeEventListener('message', onMessage); } catch (_) {}
      };
      activeBridgeCleanups.add(cleanup);
      return cleanup;
    }

    async function mountWorkbenchSrcdocIframe({ container, filePath, kind, title, sshHost, rawContent, viewerUrl, isDisposed, className, testId }) {
      if (!D || !container) return { ok: false, error: 'Missing container' };
      const bridgeToken = generateBridgeToken();
      const vs = readVisualState();
      const res = await callOmniRpc('renderWorkbenchDocument', {
        path: filePath || '', kind: kind || 'auto', title: title || '', sshHost: sshHost || '',
        rawContent: typeof rawContent === 'string' ? rawContent : '',
        theme: vs.theme, palette: vs.palette, lightPreset: vs.lightPreset, accent: vs.accent, corners: vs.corners, lang: vs.lang, bridgeToken,
      });
      if (isDisposed && isDisposed()) return { ok: false, disposed: true };
      if (!res || !res.ok || typeof res.html !== 'string') {
        return { ok: false, error: res?.error || 'Failed to render workbench' };
      }

      const ifr = markNoTranslate(D.createElement('iframe'));
      ifr.className = className || 'ag-omni-aux-overlay';
      ifr.setAttribute('data-testid', testId || 'ag-omni-aux-iframe');
      ifr.setAttribute('data-ag-prism-omni-owned', '1');
      ifr.setAttribute('referrerpolicy', 'no-referrer');
      ifr.setAttribute('sandbox', 'allow-scripts allow-forms allow-downloads');
      if (ifr.style) {
        ifr.style.backgroundColor = 'var(--ag-cs-tonal-0,var(--background,#0B0B0E))';
        ifr.style.pointerEvents = 'auto';
        ifr.style.opacity = '1';
      }

      const cleanupBridge = attachWorkbenchBridge({
        iframe: ifr, bridgeToken, filePath: res.path || filePath || '', sshHost: res.ssh || sshHost || '', viewerUrl, isDisposed,
      });
      ifr.addEventListener('load', () => {
        if (!ifr.hasAttribute('data-wb-ready')) ifr.setAttribute('data-wb-ready', '1');
      });
      ifr.srcdoc = res.html;
      container.appendChild(ifr);

      return {
        ok: true,
        iframe: ifr,
        cleanup: () => {
          cleanupBridge();
          try { ifr.remove?.(); } catch (_) {}
        },
      };
    }

    async function openWorkbenchSrcdocModal({ title, filePath, kind, sshHost, rawContent, viewerUrl }) {
      if (!D || !D.body) return false;
      closeSvgPreviewModal();
      let modalDisposed = false;
      const s = getStrings();
      const backdrop = markNoTranslate(D.createElement('div'));
      backdrop.className = 'ag-omni-svg-modal-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('data-testid', 'ag-omni-svg-preview-modal');
      backdrop.setAttribute('data-ag-prism-omni-owned', '1');

      const modal = D.createElement('div');
      modal.className = 'ag-omni-svg-modal';
      const header = D.createElement('div');
      header.className = 'ag-omni-svg-modal-header';
      const titleEl = D.createElement('div');
      titleEl.className = 'ag-omni-svg-modal-title';
      titleEl.textContent = title || getBaseName(filePath) || s.omniZoomDiagram;
      const toolbar = D.createElement('div');
      toolbar.className = 'ag-omni-svg-modal-toolbar';
      const makeBtn = (label, testId, aria) => {
        const b = D.createElement('button');
        b.type = 'button'; b.className = 'ag-omni-btn';
        b.setAttribute('data-testid', testId); b.setAttribute('data-ag-prism-omni-owned', '1');
        b.textContent = label;
        if (aria) b.setAttribute('aria-label', aria);
        return b;
      };
      const btnExt = makeBtn(s.omniOpenBrowser, 'ag-omni-svg-open-external', s.omniOpenBrowser);
      const btnClose = makeBtn('×', 'ag-omni-svg-close', 'Close');
      toolbar.appendChild(btnExt); toolbar.appendChild(btnClose);
      header.appendChild(titleEl); header.appendChild(toolbar);
      modal.appendChild(header); backdrop.appendChild(modal);

      btnExt.addEventListener('click', () => { const t = viewerUrl || filePath; if (t) void openExternalTarget(t); });
      const onKeyDown = (ev) => {
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeSvgPreviewModal(); }
      };
      backdrop.addEventListener('click', (ev) => { if (ev.target === backdrop) closeSvgPreviewModal(); });
      btnClose.addEventListener('click', closeSvgPreviewModal);
      D.addEventListener('keydown', onKeyDown, true);

      let iframeCleanup = null;
      activeSvgModalCleanup = () => {
        modalDisposed = true;
        if (typeof iframeCleanup === 'function') { try { iframeCleanup(); } catch (_) {} iframeCleanup = null; }
        D.removeEventListener('keydown', onKeyDown, true);
        try { backdrop.remove(); } catch (_) {}
      };
      D.body.appendChild(backdrop);

      const mounted = await mountWorkbenchSrcdocIframe({
        container: modal, filePath, kind, title: titleEl.textContent, sshHost, rawContent, viewerUrl,
        isDisposed: () => modalDisposed || getStateFlags().destroyed || !backdrop.isConnected,
        className: 'ag-omni-aux-overlay', testId: 'ag-omni-workbench-modal-iframe',
      });
      if (modalDisposed || getStateFlags().destroyed || !backdrop.isConnected) {
        if (mounted && typeof mounted.cleanup === 'function') mounted.cleanup();
        return false;
      }
      if (mounted && mounted.ok) { iframeCleanup = mounted.cleanup; return true; }
      const errBox = D.createElement('div');
      errBox.className = 'ag-omni-aux-status';
      errBox.textContent = mounted?.error || s.omniPreviewFailed;
      modal.appendChild(errBox);
      return false;
    }

    function isBlockedLoopbackImgSrc(src) {
      return /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\//i.test(String(src || '').trim());
    }

    function setInlineSvgCardSrc(card, img, filePath, explicitSshHost = '') {
      if (!card || !img || !filePath) return;
      const immediateSsh = sshExt.resolveEffectiveSshHost(explicitSshHost || card.__agOmniSvgSshHost || '');
      const sshWindow = sshExt.isSshRemoteWindow();
      const needsSshWait = sshWindow && !immediateSsh;

      if (sshWindow || immediateSsh) {
        if (!needsSshWait) {
          const cached = inlineSvgDataCache.get(`${immediateSsh}\0${filePath}`);
          if (cached) {
            card.__agOmniSvgDataUrl = cached;
            if (img.src !== cached) img.src = cached;
            return;
          }
        }
        void (needsSshWait ? sshExt.ensureWindowSshHost() : Promise.resolve(immediateSsh)).then((resolvedSsh) => {
          if (getStateFlags().destroyed || !card.isConnected || card.__agOmniSvgPath !== filePath) return;
          const sshHost = sshExt.resolveEffectiveSshHost(explicitSshHost || card.__agOmniSvgSshHost || resolvedSsh);
          if (sshHost && !card.__agOmniSvgSshHost) card.__agOmniSvgSshHost = sshHost;
          return fetchInlineAsset(filePath, sshHost).then((res) => {
            if (getStateFlags().destroyed || !card.isConnected || card.__agOmniSvgPath !== filePath) return;
            if (res && res.ok && res.dataUrl) {
              card.__agOmniSvgDataUrl = res.dataUrl;
              if (img.src !== res.dataUrl) img.src = res.dataUrl;
            } else if (res && !res.disposed) {
              try { card.remove?.(); } catch (_) {}
            }
          });
        });
        return;
      }

      const curMeta = getStateFlags().serverMeta;
      if (curMeta?.baseUrl && curMeta?.token) {
        const url = sshExt.buildStreamUrl(curMeta, filePath, '');
        if (url) img.src = url;
        return;
      }
      void ensureServerMeta().then((meta) => {
        if (getStateFlags().destroyed || !meta || !card.isConnected || card.__agOmniSvgPath !== filePath) return;
        const url = sshExt.buildStreamUrl(meta, filePath, '');
        if (url) img.src = url;
      });
    }

    function decorateMarkdownInlineSvgs(scopeEl) {
      if (!D || !scopeEl) return;
      let roots = [];
      if (findClosest(scopeEl, MARKDOWN_PREVIEW_ROOT_SELECTOR)) roots = [scopeEl];
      else if (typeof scopeEl.querySelectorAll === 'function') roots = Array.from(scopeEl.querySelectorAll(MARKDOWN_PREVIEW_ROOT_SELECTOR));
      if (!roots.length) return;
      const pillSel = 'bdi.context-scope-mention > button[data-uri], bdi.context-scope-mention > button[data-file-uri], bdi.context-scope-mention > button[data-active-file-uri]';

      for (const rootEl of roots) {
        if (!rootEl || typeof rootEl.querySelectorAll !== 'function') continue;
        for (const btn of rootEl.querySelectorAll(pillSel)) {
          const bdi = btn.parentElement;
          const wrapper = bdi?.parentElement;
          if (!isStandaloneSvgWrapper(wrapper, bdi)) continue;
          const { filePath, sshHost } = resolveMarkdownSvgPillInfo(btn);
          if (!filePath) continue;
          const label = (btn.textContent || '').trim() || getBaseName(filePath);
          const existingCard = Array.from(wrapper.children || []).find((ch) => ch.getAttribute?.('data-testid') === 'ag-omni-inline-svg');
          if (wrapper.getAttribute?.('data-omni-inline-svg') === '1' && existingCard) {
            const existingImg = existingCard.querySelector?.('.ag-omni-inline-svg-img');
            const isSshMode = sshExt.isSshRemoteWindow() || Boolean(sshHost || existingCard.__agOmniSvgSshHost);
            const needsReload = Boolean(existingImg && isSshMode && (!existingImg.src || isBlockedLoopbackImgSrc(existingImg.src) || (existingImg.complete && existingImg.naturalWidth === 0)));
            if (!needsReload && wrapper.getAttribute?.('data-omni-svg-path') === filePath && (!sshHost || existingCard.__agOmniSvgSshHost === sshHost)) continue;
            wrapper.setAttribute('data-omni-svg-path', filePath);
            existingCard.__agOmniSvgPath = filePath; existingCard.__agOmniSvgTitle = label;
            if (sshHost) existingCard.__agOmniSvgSshHost = sshHost;
            if (existingImg) {
              existingImg.alt = label;
              setInlineSvgCardSrc(existingCard, existingImg, filePath, existingCard.__agOmniSvgSshHost || sshHost);
            }
            continue;
          }

          const card = markNoTranslate(D.createElement('div'));
          card.className = 'ag-omni-inline-svg-card';
          card.setAttribute('data-testid', 'ag-omni-inline-svg');
          card.setAttribute('data-ag-prism-omni-owned', '1');
          card.__agOmniSvgPath = filePath; card.__agOmniSvgTitle = label; card.__agOmniSvgSshHost = sshHost || '';

          const img = D.createElement('img');
          img.className = 'ag-omni-inline-svg-img';
          img.alt = label;
          img.setAttribute('loading', 'lazy'); img.setAttribute('decoding', 'async'); img.setAttribute('draggable', 'false');

          const openSvg = (ev) => {
            ev.preventDefault(); ev.stopPropagation();
            void openFile(card.__agOmniSvgPath, {
              mode: 'workbench', kind: 'svg', title: card.__agOmniSvgTitle,
              ...(card.__agOmniSvgSshHost ? { sshHost: card.__agOmniSvgSshHost } : {}),
              ...(card.__agOmniSvgDataUrl ? { inlineDataUrl: card.__agOmniSvgDataUrl } : {}),
            });
          };
          img.addEventListener('click', openSvg);
          img.addEventListener('error', () => { try { card.remove?.(); } catch (_) {} });

          const zoomBtn = markNoTranslate(D.createElement('button'));
          zoomBtn.type = 'button'; zoomBtn.className = 'ag-omni-inline-svg-zoom';
          zoomBtn.setAttribute('data-ag-prism-omni-owned', '1');
          const s = getStrings();
          zoomBtn.textContent = `⤢ ${s.omniZoomDiagram}`; zoomBtn.title = s.omniZoomDiagram;
          zoomBtn.addEventListener('click', openSvg);

          card.appendChild(img); card.appendChild(zoomBtn);
          wrapper.insertBefore(card, bdi);
          wrapper.setAttribute('data-omni-inline-svg', '1');
          wrapper.setAttribute('data-omni-svg-path', filePath);
          decoratedInlineSvgWrappers.add(wrapper);
          setInlineSvgCardSrc(card, img, filePath, sshHost);
        }
      }
    }

    function updateLocaleLabels(s) {
      for (const wrapper of decoratedInlineSvgWrappers) {
        const btn = wrapper.querySelector?.('.ag-omni-inline-svg-zoom');
        if (btn) { btn.textContent = `⤢ ${s.omniZoomDiagram}`; btn.title = s.omniZoomDiagram; }
      }
    }

    function pruneDisconnected() {
      for (const el of decoratedInlineSvgWrappers) {
        if (!el || el.isConnected === false) decoratedInlineSvgWrappers.delete(el);
      }
    }

    function unwrapAll() {
      for (const wrapper of Array.from(decoratedInlineSvgWrappers)) {
        wrapper.querySelectorAll?.('[data-testid="ag-omni-inline-svg"]').forEach((c) => c.remove());
        wrapper.removeAttribute?.('data-omni-inline-svg');
        wrapper.removeAttribute?.('data-omni-svg-path');
      }
      decoratedInlineSvgWrappers.clear();
    }

    function cleanupSession(clearCaches = false) {
      closeSvgPreviewModal();
      for (const cleanup of Array.from(activeBridgeCleanups)) { try { cleanup(); } catch (_) {} }
      activeBridgeCleanups.clear();
      if (clearCaches) {
        inlineSvgDataCache.clear();
        inlineSvgInFlight.clear();
      }
    }

    return {
      decodeSvgPillCandidate,
      resolveMarkdownSvgPillInfo,
      isStandaloneSvgWrapper,
      fetchInlineAsset,
      closeSvgPreviewModal,
      attachWorkbenchBridge,
      mountWorkbenchSrcdocIframe,
      openWorkbenchSrcdocModal,
      setInlineSvgCardSrc,
      decorateMarkdownInlineSvgs,
      updateLocaleLabels,
      pruneDisconnected,
      unwrapAll,
      cleanupSession,
    };
  }

  ext.SVG_INLINE_CSS = SVG_INLINE_CSS;
  ext.createSvgInlineRuntime = createSvgInlineRuntime;
  if (typeof module !== 'undefined' && module.exports) module.exports = ext;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
