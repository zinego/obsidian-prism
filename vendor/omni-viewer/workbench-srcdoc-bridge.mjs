// Obsidian Prism — Workbench srcdoc/postMessage & SSH transport bridge
// Transforms rendered workbench HTML to support parent-host RPC transport when running inside srcdoc/SSH panels.

function replaceOnce(src, target, replacement, label) {
  const idx = src.indexOf(target);
  if (idx < 0) {
    throw new Error(`workbench-srcdoc-bridge: missing anchor "${label}"`);
  }
  return src.slice(0, idx) + replacement + src.slice(idx + target.length);
}

const BRIDGE_HELPERS_JS = `  const isPostMessageTransport = state.transport === 'postMessage' && Boolean(state.bridgeToken);
  const pendingBridgeRpc = new Map();
  let bridgeSeq = 0;

  function bridgeRpc(action, payload = {}) {
    if (!isPostMessageTransport || !window.parent || window.parent === window) {
      return Promise.reject(new Error('Workbench bridge unavailable'));
    }
    const id = \`wb-\${++bridgeSeq}-\${Date.now().toString(36)}\`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingBridgeRpc.delete(id);
        reject(new Error('Workbench bridge RPC timeout'));
      }, 30000);
      pendingBridgeRpc.set(id, { resolve, reject, timer });
      try {
        window.parent.postMessage(
          {
            __agOmniWbBridge: true,
            token: state.bridgeToken,
            id,
            action,
            payload,
          },
          '*'
        );
      } catch (err) {
        clearTimeout(timer);
        pendingBridgeRpc.delete(id);
        reject(err);
      }
    });
  }

  function decodeBase64ToBytes(b64) {
    const bin = atob(String(b64 || ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function fetchMeta(params = {}) {
    if (isPostMessageTransport) {
      return await bridgeRpc('workbenchMeta', params);
    }
    const res = await fetch(buildApiUrl('/meta', params));
    const meta = await res.json();
    if (!res.ok) {
      return { ok: false, error: meta?.error || \`HTTP \${res.status}\` };
    }
    return meta;
  }

  async function fetchStreamText(params = {}) {
    if (isPostMessageTransport) {
      const res = await bridgeRpc('workbenchStream', params);
      if (!res || !res.ok || typeof res.base64 !== 'string') return '';
      return new TextDecoder('utf-8').decode(decodeBase64ToBytes(res.base64));
    }
    const r = await fetch(buildApiUrl('/stream', params));
    return r.ok ? await r.text() : '';
  }

  async function fetchStreamArrayBuffer(params = {}, signal) {
    if (isPostMessageTransport) {
      const res = await bridgeRpc('workbenchStream', params);
      if (!res || !res.ok || typeof res.base64 !== 'string') return null;
      return decodeBase64ToBytes(res.base64).buffer;
    }
    const r = await fetch(buildApiUrl('/stream', params), signal ? { signal } : undefined);
    return r.ok ? await r.arrayBuffer() : null;
  }

  async function resolveStreamMediaUrl(params = {}) {
    if (isPostMessageTransport) {
      const res = await bridgeRpc('workbenchStream', params);
      if (!res || !res.ok || typeof res.base64 !== 'string') {
        return { url: '', mime: '', revoke: () => {} };
      }
      const bytes = decodeBase64ToBytes(res.base64);
      const blob = new Blob([bytes], { type: res.mime || 'application/octet-stream' });
      const objUrl = URL.createObjectURL(blob);
      return {
        url: objUrl,
        mime: res.mime || '',
        revoke: () => {
          try { URL.revokeObjectURL(objUrl); } catch {}
        },
      };
    }
    return { url: buildApiUrl('/stream', params), mime: '', revoke: () => {} };
  }`;

export function patchWorkbenchHtml(html, ctx = {}) {
  let out = String(html || '');

  // 1. Inject transport, bridgeToken, ssh into serialized initPayload
  const transportJson = JSON.stringify(ctx.transport === 'postMessage' ? 'postMessage' : 'http');
  const bridgeTokJson = JSON.stringify(typeof ctx.bridgeToken === 'string' ? ctx.bridgeToken : '');
  const sshJson = JSON.stringify(ctx.ssh ? String(ctx.ssh) : '');
  const payloadSearch = '"token":';
  const payloadPathSearch = ',"path":';
  const tokIdx = out.indexOf(payloadSearch);
  if (tokIdx >= 0) {
    const pathIdx = out.indexOf(payloadPathSearch, tokIdx);
    if (pathIdx >= 0) {
      out =
        out.slice(0, pathIdx) +
        `,"transport":${transportJson},"bridgeToken":${bridgeTokJson},"path":` +
        out.slice(pathIdx + payloadPathSearch.length);
      const nameIdx = out.indexOf(',"name":', pathIdx);
      if (nameIdx >= 0) {
        out =
          out.slice(0, nameIdx) +
          `,"ssh":${sshJson},"name":` +
          out.slice(nameIdx + ',"name":'.length);
      }
    }
  }

  // 2. state fields
  out = replaceOnce(
    out,
    `    token: INIT_STATE.token || urlQs.get('token') || '',
    path: INIT_STATE.path || urlQs.get('path') || '',`,
    `    token: INIT_STATE.token || urlQs.get('token') || '',
    transport: INIT_STATE.transport === 'postMessage' ? 'postMessage' : 'http',
    bridgeToken: typeof INIT_STATE.bridgeToken === 'string' ? INIT_STATE.bridgeToken : '',
    path: INIT_STATE.path || urlQs.get('path') || '',
    ssh: INIT_STATE.ssh || urlQs.get('ssh') || '',`,
    'state init fields'
  );

  out = replaceOnce(
    out,
    `    nextOffset: 0,
    onThemeRefresh: null,`,
    `    nextOffset: 0,
    bypassCache: false,
    onThemeRefresh: null,
    cleanupFn: null,`.replace('\n    cleanupFn: null,', ''),
    'state bypassCache'
  );

  out = replaceOnce(
    out,
    `    cleanupFn: null,
  };

  function tr(key) {`,
    `    cleanupFn: null,
  };
${BRIDGE_HELPERS_JS}

  function tr(key) {`,
    'bridge helpers'
  );

  // 3. buildApiUrl ssh param
  out = replaceOnce(
    out,
    `    if (state.token) qs.set('token', state.token);
    if (state.path && extraParams.path === undefined) qs.set('path', state.path);`,
    `    if (state.token) qs.set('token', state.token);
    if (state.path && extraParams.path === undefined) qs.set('path', state.path);
    if (state.ssh && extraParams.ssh === undefined) qs.set('ssh', state.ssh);`,
    'buildApiUrl ssh'
  );

  // 4. copyPlainText
  out = replaceOnce(
    out,
    `  async function copyPlainText(txt) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(String(txt || ''));`,
    `  async function copyPlainText(txt) {
    const textStr = String(txt || '');
    if (isPostMessageTransport) {
      try {
        const res = await bridgeRpc('copyText', { text: textStr });
        if (res && res.ok) {
          showToast(tr('copiedOk'));
          return true;
        }
      } catch {}
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textStr);`,
    'copyPlainText'
  );

  // 5. mountMediaStage
  out = replaceOnce(
    out,
    `    const streamUrl = buildApiUrl('/stream');
    const wrap = el('div', 'wb-media-wrap');
    const mediaEl = document.createElement(isAudio ? 'audio' : 'video');
    mediaEl.crossOrigin = 'anonymous';
    mediaEl.controls = true;
    mediaEl.preload = 'metadata';
    mediaEl.src = streamUrl;`,
    `    const wrap = el('div', 'wb-media-wrap');
    const mediaEl = document.createElement(isAudio ? 'audio' : 'video');
    mediaEl.crossOrigin = 'anonymous';
    mediaEl.controls = true;
    mediaEl.preload = 'metadata';
    let mediaDisposed = false;
    let revokeMediaUrl = null;
    if (isPostMessageTransport) {
      resolveStreamMediaUrl()
        .then((resolved) => {
          if (mediaDisposed) {
            resolved.revoke();
            return;
          }
          revokeMediaUrl = resolved.revoke;
          if (resolved.url) mediaEl.src = resolved.url;
        })
        .catch(() => {});
    } else {
      mediaEl.src = buildApiUrl('/stream');
    }`,
    'mountMediaStage src'
  );

  out = replaceOnce(
    out,
    `        fetch(streamUrl, waveAbortCtl ? { signal: waveAbortCtl.signal } : undefined)
          .then((r) => (r.ok ? r.arrayBuffer() : null))`,
    `        fetchStreamArrayBuffer({}, waveAbortCtl ? waveAbortCtl.signal : undefined)`,
    'mountMediaStage wave'
  );

  out = replaceOnce(
    out,
    `    return () => {
      state.onThemeRefresh = null;
      if (typeof state._abortWaveDecode === 'function') {`,
    `    return () => {
      mediaDisposed = true;
      if (typeof revokeMediaUrl === 'function') {
        revokeMediaUrl();
        revokeMediaUrl = null;
      }
      state.onThemeRefresh = null;
      if (typeof state._abortWaveDecode === 'function') {`,
    'mountMediaStage cleanup'
  );

  // 6. mountHtmlOrPdfStage
  out = replaceOnce(
    out,
    `    if (isPdf && isVerifiedPdfResource()) {
      const frame = el('iframe', 'wb-pdf-frame');
      frame.src = buildApiUrl('/stream');
      const btnReload = el('button', 'wb-btn', tr('reloadBtn'));
      btnReload.type = 'button';
      btnReload.onclick = () => {
        frame.src = buildApiUrl('/stream', { _t: Date.now() });
      };
      toolsEl.appendChild(btnReload);
      setMetaPills([state.meta?.size ? formatBytes(state.meta.size) : 'PDF']);
      stageEl.appendChild(frame);
      return () => {};
    }`,
    `    if (isPdf && isVerifiedPdfResource()) {
      const frame = el('iframe', 'wb-pdf-frame');
      let pdfDisposed = false;
      let revokePdfUrl = null;
      const loadPdfFrame = async (bypassCache = false) => {
        if (isPostMessageTransport) {
          const resolved = await resolveStreamMediaUrl(bypassCache ? { bypassCache: true } : {});
          if (pdfDisposed) {
            resolved.revoke();
            return;
          }
          if (typeof revokePdfUrl === 'function') revokePdfUrl();
          revokePdfUrl = resolved.revoke;
          if (resolved.url) frame.src = resolved.url;
        } else {
          frame.src = buildApiUrl('/stream', bypassCache ? { _t: Date.now() } : {});
        }
      };
      void loadPdfFrame(false);
      const btnReload = el('button', 'wb-btn', tr('reloadBtn'));
      btnReload.type = 'button';
      btnReload.onclick = () => {
        void loadPdfFrame(true);
      };
      toolsEl.appendChild(btnReload);
      setMetaPills([state.meta?.size ? formatBytes(state.meta.size) : 'PDF']);
      stageEl.appendChild(frame);
      return () => {
        pdfDisposed = true;
        if (typeof revokePdfUrl === 'function') {
          revokePdfUrl();
          revokePdfUrl = null;
        }
      };
    }`,
    'mountHtmlOrPdfStage pdf'
  );

  out = replaceOnce(
    out,
    `            const m = await fetch(buildApiUrl('/meta', { headBytes: 262144, offset: 0 })).then((r) => r.json());`,
    `            const m = await fetchMeta({ headBytes: 262144, offset: 0 });`,
    'mountHtmlOrPdfStage meta'
  );

  out = replaceOnce(
    out,
    `    btnReload.onclick = () => {
      if (sandboxUrl) {
        const sep = sandboxUrl.includes('?') ? '&' : '?';
        frame.src = \`\${sandboxUrl}\${sep}_t=\${Date.now()}\`;
      } else if (state.rawContent && !state.path) {
        frame.srcdoc = injectSrcdocCspMeta(state.rawContent);
      }
    };

    toolsEl.append(sandboxBadge, vpSeg, modeSeg, btnReload);

    if (state.rawContent && !state.path) {
      frame.srcdoc = injectSrcdocCspMeta(state.rawContent);
      srcPane.textContent = state.rawContent;
    } else if (state.sandboxUrl) {`,
    `    btnReload.onclick = () => {
      if (isPostMessageTransport && state.path) {
        void fetchStreamText({ bypassCache: true })
          .then((freshHtml) => {
            if (freshHtml) {
              state.textBuffer = freshHtml;
              srcPane.textContent = freshHtml;
              frame.srcdoc = injectSrcdocCspMeta(freshHtml);
            }
          })
          .catch(() => {});
      } else if (sandboxUrl) {
        const sep = sandboxUrl.includes('?') ? '&' : '?';
        frame.src = \`\${sandboxUrl}\${sep}_t=\${Date.now()}\`;
      } else if (state.rawContent && !state.path) {
        frame.srcdoc = injectSrcdocCspMeta(state.rawContent);
      }
    };

    toolsEl.append(sandboxBadge, vpSeg, modeSeg, btnReload);

    if (state.rawContent && !state.path) {
      frame.srcdoc = injectSrcdocCspMeta(state.rawContent);
      srcPane.textContent = state.rawContent;
    } else if (isPostMessageTransport) {
      const showSandboxFail = () => {
        frame.removeAttribute('src');
        frame.removeAttribute('srcdoc');
        const errBox = el('div', 'wb-empty', tr('loadError'));
        frameWrap.replaceChildren(errBox);
      };
      const loadRemoteHtml =
        state.textBuffer && !state.truncated
          ? Promise.resolve(state.textBuffer)
          : fetchStreamText();
      loadRemoteHtml
        .then((htmlTxt) => {
          if (htmlTxt) {
            state.textBuffer = htmlTxt;
            srcPane.textContent = htmlTxt;
            frame.srcdoc = injectSrcdocCspMeta(htmlTxt);
          } else {
            showSandboxFail();
          }
        })
        .catch(() => {
          showSandboxFail();
        });
    } else if (state.sandboxUrl) {`,
    'mountHtmlOrPdfStage srcdoc'
  );

  // 7. mountTableStage, mountFontStage, mountPlainTextStage
  out = replaceOnce(
    out,
    `        const nextMeta = await fetch(buildApiUrl('/meta', { headBytes: 262144, offset: state.nextOffset })).then((r) => r.json());
        if (nextMeta && typeof nextMeta.textSlice === 'string') {
          state.textBuffer += nextMeta.textSlice;
          state.truncated = Boolean(nextMeta.truncated);
          state.nextOffset = Number(nextMeta.nextOffset || 0);
          parsed = parseCurrentBuffer();`,
    `        const nextMeta = await fetchMeta({ headBytes: 262144, offset: state.nextOffset });
        if (nextMeta && typeof nextMeta.textSlice === 'string') {
          state.textBuffer += nextMeta.textSlice;
          state.truncated = Boolean(nextMeta.truncated);
          state.nextOffset = Number(nextMeta.nextOffset || 0);
          parsed = parseCurrentBuffer();`,
    'mountTableStage loadMore'
  );

  out = replaceOnce(
    out,
    `    let loadedFontFace = null;
    let disposed = false;
    if (typeof FontFace === 'function' && document.fonts) {
      const face = new FontFace(familyName, \`url("\${buildApiUrl('/stream')}")\`);
      face
        .load()
        .then((loaded) => {
          if (disposed) return;
          loadedFontFace = loaded;
          document.fonts.add(loaded);
        })
        .catch(() => {
          if (disposed) return;
          setMetaPills([ext, tr('loadError')]);
          scroll.insertBefore(el('div', 'wb-empty', tr('loadError')), scroll.firstChild);
        });
    }
    return () => {
      disposed = true;
      if (loadedFontFace && document.fonts && typeof document.fonts.delete === 'function') {`,
    `    let loadedFontFace = null;
    let disposed = false;
    let revokeFontUrl = null;
    if (typeof FontFace === 'function' && document.fonts) {
      resolveStreamMediaUrl()
        .then((resolved) => {
          if (disposed) {
            resolved.revoke();
            return null;
          }
          revokeFontUrl = resolved.revoke;
          if (!resolved.url) throw new Error('Missing font URL');
          const face = new FontFace(familyName, \`url("\${resolved.url}")\`);
          return face.load();
        })
        .then((loaded) => {
          if (!loaded || disposed) return;
          loadedFontFace = loaded;
          document.fonts.add(loaded);
        })
        .catch(() => {
          if (disposed) return;
          setMetaPills([ext, tr('loadError')]);
          scroll.insertBefore(el('div', 'wb-empty', tr('loadError')), scroll.firstChild);
        });
    }
    return () => {
      disposed = true;
      if (typeof revokeFontUrl === 'function') {
        revokeFontUrl();
        revokeFontUrl = null;
      }
      if (loadedFontFace && document.fonts && typeof document.fonts.delete === 'function') {`,
    'mountFontStage FontFace'
  );

  out = replaceOnce(
    out,
    `          const nextMeta = await fetch(buildApiUrl('/meta', { headBytes: 262144, offset: state.nextOffset })).then((r) => r.json());
          if (loadSeq !== mountSeq) return;
          if (nextMeta && typeof nextMeta.textSlice === 'string') {
            state.textBuffer += nextMeta.textSlice;`,
    `          const nextMeta = await fetchMeta({ headBytes: 262144, offset: state.nextOffset });
          if (loadSeq !== mountSeq) return;
          if (nextMeta && typeof nextMeta.textSlice === 'string') {
            state.textBuffer += nextMeta.textSlice;`,
    'mountPlainTextStage loadMore'
  );

  // 8. mountCurrentResource /meta + image + svg
  out = replaceOnce(
    out,
    `    if (state.path && !state.rawContent) {
      stageEl.replaceChildren(el('div', 'wb-empty', tr('loading')));
      try {
        const res = await fetch(buildApiUrl('/meta', { headBytes: 262144, offset: 0 }));
        const meta = await res.json();
        if (seq !== loadSeq) return;
        if (!res.ok || meta?.ok === false) {
          stageEl.replaceChildren(el('div', 'wb-empty', \`\${tr('loadError')}\${meta?.error ? ': ' + meta.error : ''}\`));
          return;
        }`,
    `    if (state.path && !state.rawContent) {
      stageEl.replaceChildren(el('div', 'wb-empty', tr('loading')));
      const bypass = Boolean(state.bypassCache);
      state.bypassCache = false;
      try {
        const meta = await fetchMeta({ headBytes: 262144, offset: 0, bypassCache: bypass });
        if (seq !== loadSeq) return;
        if (!meta || meta.ok === false) {
          stageEl.replaceChildren(el('div', 'wb-empty', \`\${tr('loadError')}\${meta?.error ? ': ' + meta.error : ''}\`));
          return;
        }`,
    'mountCurrentResource meta'
  );

  out = replaceOnce(
    out,
    `    } else if (state.kind === 'image') {
      state.cleanupFn = mountPanZoomStage({ isVector: false, imgUrl: buildApiUrl('/stream') });
    } else if (state.kind === 'svg' || state.kind === 'mermaid') {
      let svgTxt = state.rawContent || state.textBuffer || '';
      if (!svgTxt && state.path && state.kind === 'svg') {
        try {
          svgTxt = await fetch(buildApiUrl('/stream')).then((r) => (r.ok ? r.text() : ''));
        } catch {}
      } else if (state.truncated && state.path && state.kind === 'svg') {
        try {
          const fullTxt = await fetch(buildApiUrl('/stream')).then((r) => (r.ok ? r.text() : ''));
          if (fullTxt) svgTxt = fullTxt;
        } catch {}
      }`,
    `    } else if (state.kind === 'image') {
      if (isPostMessageTransport) {
        const media = await resolveStreamMediaUrl();
        if (seq !== loadSeq) {
          media.revoke();
          return;
        }
        const stageCleanup = mountPanZoomStage({ isVector: false, imgUrl: media.url });
        state.cleanupFn = () => {
          try { stageCleanup?.(); } catch {}
          media.revoke();
        };
      } else {
        state.cleanupFn = mountPanZoomStage({ isVector: false, imgUrl: buildApiUrl('/stream') });
      }
    } else if (state.kind === 'svg' || state.kind === 'mermaid') {
      let svgTxt = state.rawContent || state.textBuffer || '';
      if (!svgTxt && state.path && state.kind === 'svg') {
        try {
          svgTxt = await fetchStreamText();
        } catch {}
      } else if (state.truncated && state.path && state.kind === 'svg') {
        try {
          const fullTxt = await fetchStreamText();
          if (fullTxt) svgTxt = fullTxt;
        } catch {}
      }`,
    'mountCurrentResource image/svg'
  );

  // 9. Message handler
  out = replaceOnce(
    out,
    `    const d = ev.data;
    if (!d || typeof d !== 'object') return;

    if (d.type === 'theme-change' && d.payload) {`,
    `    const d = ev.data;
    if (!d || typeof d !== 'object') return;

    if (d.__agOmniWbBridgeResp === true && d.token === state.bridgeToken && typeof d.id === 'string') {
      const pending = pendingBridgeRpc.get(d.id);
      if (pending) {
        pendingBridgeRpc.delete(d.id);
        clearTimeout(pending.timer);
        if (d.ok === false && d.transportError) {
          pending.reject(new Error(d.error || 'Workbench bridge error'));
        } else {
          pending.resolve(d.result);
        }
      }
      return;
    }

    if (d.type === 'theme-change' && d.payload) {`,
    'message handler bridge resp'
  );

  out = replaceOnce(
    out,
    `        if (!d.path || d.path === state.path) {
          state.meta = null;
          state.textBuffer = '';
          void mountCurrentResource();
        }`,
    `        if (!d.path || d.path === state.path) {
          state.meta = null;
          state.textBuffer = '';
          state.bypassCache = true;
          void mountCurrentResource();
        }`,
    'reload bypassCache'
  );

  return out;
}
