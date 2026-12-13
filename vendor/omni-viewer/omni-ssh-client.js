// Obsidian Prism — Omni SSH Authority, Remote Aux Workbench & Native Markdown Protection
(function (root) {
  'use strict';
  const ext = (root.__agPrismOmniExt = root.__agPrismOmniExt || {});

  const ALL_I18N_ROWS = {
    omniOpenBuiltin: ['在右侧面板打开', '在右側面板開啟', 'Open in Side Pane', '右パネルで開く', '오른쪽 패널에서 열기', 'Abrir en panel lateral', 'Ouvrir dans le panneau latéral', 'Im Seitenbereich öffnen', 'Yan panelde aç'],
    omniOpenPreview: ['在右侧检视台预览', '在右側檢視台預覽', 'Preview in Workbench', 'ワークベンチでプレビュー', '워크벤치에서 미리보기', 'Previsualizar en Workbench', 'Aperçu dans Workbench', 'In Workbench vorschauen', 'Çalışma alanında önizle'],
    omniOpenExternal: ['使用系统默认程序打开', '使用系統預設程式開啟', 'Open in Default App', '既定のアプリで開く', '기본 앱으로 열기', 'Abrir en app predeterminada', 'Ouvrir avec l’app par défaut', 'In Standard-App öffnen', 'Varsayılan uygulamada aç'],
    omniOpenBrowser: ['在系统浏览器中打开', '在系統瀏覽器中開啟', 'Open in System Browser', '標準ブラウザで開く', '시스템 브라우저에서 열기', 'Abrir en el navegador', 'Ouvrir dans le navigateur', 'Im Systembrowser öffnen', 'Sistem tarayıcısında aç'],
    omniRevealFolder: ['在文件夹中显示', '在資料夾中顯示', 'Reveal in Folder', 'フォルダに表示', '폴더에서 보기', 'Mostrar en carpeta', 'Afficher dans le dossier', 'Im Ordner anzeigen', 'Klasörde göster'],
    omniInsertMention: ['作为 @引用 填入输入框', '作為 @引用 填入輸入框', 'Insert as @Mention', '@参照として入力欄へ挿入', '@멘션으로 입력창에 삽입', 'Insertar como @mención', 'Insérer comme @mention', 'Als @Erwähnung einfügen', '@Bahsetme olarak ekle'],
    omniCopyLink: ['复制链接地址', '複製連結位址', 'Copy Link URL', 'リンクURLをコピー', '링크 URL 복사', 'Copiar enlace', 'Copier le lien', 'Link-URL kopieren', 'Bağlantı adresini kopyala'],
    omniCopyAbsPath: ['复制绝对路径', '複製絕對路徑', 'Copy Absolute Path', '絶対パスをコピー', '절대 경로 복사', 'Copiar ruta absoluta', 'Copier le chemin absolu', 'Absoluten Pfad kopieren', 'Mutlak yolu kopyala'],
    omniCopyRelPath: ['复制相对路径', '複製相對路徑', 'Copy Relative Path', '相対パスをコピー', '상대 경로 복사', 'Copiar ruta relativa', 'Copier le chemin relatif', 'Relativen Pfad kopieren', 'Göreli yolu kopyala'],
    omniCopyText: ['复制文本', '複製文字', 'Copy Text', 'テキストをコピー', '텍스트 복사', 'Copiar texto', 'Copier le texte', 'Text kopieren', 'Metni kopyala'],
    omniZoomDiagram: ['放大查看图表', '放大檢視圖表', 'Zoom Diagram', '図を拡大表示', '다이어그램 확대', 'Ampliar diagrama', 'Agrandir le diagramme', 'Diagramm vergrößern', 'Diyagramı yakınlaştır'],
    omniViewWorkbench: ['检视台视图', '檢視台檢視', 'Workbench View', 'プレビュー表示', '워크벤치 보기', 'Vista Workbench', 'Vue Workbench', 'Workbench-Ansicht', 'Çalışma alanı görünümü'],
    omniViewRaw: ['原始视图', '原始檢視', 'Raw View', 'ソース表示', '원본 보기', 'Vista sin formato', 'Vue brute', 'Rohansicht', 'Ham görünüm'],
    omniViewPreview: ['预览', '預覽', 'Preview', 'プレビュー', '미리보기', 'Vista previa', 'Aperçu', 'Vorschau', 'Önizleme'],
    omniViewSource: ['源码', '原始碼', 'Source', 'ソース', '소스', 'Código fuente', 'Code source', 'Quelltext', 'Kaynak'],
    omniSandboxIsolated: ['沙盒隔离', '沙盒隔離', 'Sandbox Isolated', 'サンドボックス隔離', '샌드박스 격리', 'Aislado en sandbox', 'Isolé en sandbox', 'Sandbox-isoliert', 'Yalıtılmış sandbox'],
    omniCopied: ['已复制', '已複製', 'Copied', 'コピー済', '복사됨', 'Copiado', 'Copié', 'Kopiert', 'Kopyalandı'],
    omniMermaidDiagram: ['Mermaid 图表', 'Mermaid 圖表', 'Mermaid Diagram', 'Mermaid 図', 'Mermaid 다이어그램', 'Diagrama Mermaid', 'Diagramme Mermaid', 'Mermaid-Diagramm', 'Mermaid Diyagramı'],
    omniMermaidSvg: ['Mermaid SVG 图表', 'Mermaid SVG 圖表', 'Mermaid SVG', 'Mermaid SVG', 'Mermaid SVG', 'Mermaid SVG', 'Mermaid SVG', 'Mermaid SVG', 'Mermaid SVG'],
    omniHintClick: ['单击', '單擊', 'Click', 'クリック', '클릭', 'Clic', 'Clic', 'Klick', 'Tıkla'],
    omniHintCtrlClick: ['Ctrl+单击', 'Ctrl+單擊', 'Ctrl+Click', 'Ctrl+クリック', 'Ctrl+클릭', 'Ctrl+Clic', 'Ctrl+Clic', 'Strg+Klick', 'Ctrl+Tıkla'],
    omniLargeAutoPreviewSkipped: ['文件较大 (>128KB)，已跳过自动预览', '檔案較大 (>128KB)，已略過自動預覽', 'Large file (>128KB), auto-preview skipped', '大きなファイル (>128KB) のため自動プレビューを省略', '대용량 파일 (>128KB), 자동 미리보기 건너뜀', 'Archivo grande (>128KB), vista previa omitida', 'Fichier volumineux (>128KB), aperçu auto ignoré', 'Große Datei (>128KB), Auto-Vorschau übersprungen', 'Büyük dosya (>128KB), otomatik önizleme atlandı'],
    omniRefresh: ['刷新', '重新整理', 'Refresh', '更新', '새로고침', 'Actualizar', 'Actualiser', 'Aktualisieren', 'Yenile'],
    omniRetry: ['重试', '重試', 'Retry', '再試行', '다시 시도', 'Reintentar', 'Réessayer', 'Erneut versuchen', 'Yeniden dene'],
    omniLoadingPreview: ['正在加载预览…', '正在載入預覽…', 'Loading preview…', 'プレビューを読み込み中…', '미리보기를 불러오는 중…', 'Cargando vista previa…', 'Chargement de l’aperçu…', 'Vorschau wird geladen…', 'Önizleme yükleniyor…'],
    omniPreviewFailed: ['预览加载失败', '預覽載入失敗', 'Failed to load preview', 'プレビューの読み込みに失敗しました', '미리보기를 불러오지 못했습니다', 'Error al cargar la vista previa', 'Échec du chargement de l’aperçu', 'Vorschau konnte nicht geladen werden', 'Önizleme yüklenemedi'],
    omniRemoteOpenHint: ['此远程文件类型暂不支持内联预览，请在系统浏览器中查看。', '此遠端檔案類型暫不支援內嵌預覽，請在系統瀏覽器中檢視。', 'Inline preview is not available for this remote file type. Open it in your system browser.', 'このリモートファイル形式はインラインプレビューに対応していません。システムブラウザで開いてください。', '이 원격 파일 형식은 인라인 미리보기를 지원하지 않습니다. 시스템 브라우저에서 여세요.', 'La vista previa integrada no está disponible para este tipo de archivo remoto. Ábrelo en el navegador.', 'L’aperçu intégré n’est pas disponible pour ce type de fichier distant. Ouvrez-le dans le navigateur.', 'Die Inline-Vorschau ist für diesen Remote-Dateityp nicht verfügbar. Im Systembrowser öffnen.', 'Bu uzak dosya türü için satır içi önizleme kullanılamıyor. Sistem tarayıcısında açın.'],
  };

  function decodeSshRemoteAuthority(rawAuthority) {
    let auth = String(rawAuthority || '').trim();
    if (!auth) return '';
    try { auth = decodeURIComponent(auth); } catch (_) {}
    auth = auth.trim();
    if (/^[0-9a-fA-F]+$/.test(auth) && auth.length >= 4 && auth.length % 2 === 0) {
      try {
        const jsonStr = decodeURIComponent(auth.replace(/(..)/g, '%$1'));
        const parsed = JSON.parse(jsonStr);
        if (parsed && typeof parsed === 'object') {
          const host = String(parsed.hostName || parsed.host || '').trim();
          if (host) return host;
        }
      } catch (_) {}
    }
    return auth;
  }

  const AUX_STRONG_MARKDOWN_SELECTOR = '.markdown-body, .rendered-markdown, .chat-markdown-message, [data-testid="artifact-view"], [data-testid="markdown-frontmatter"]';
  const AUX_MARKDOWN_PREVIEW_SELECTOR = `${AUX_STRONG_MARKDOWN_SELECTOR}, .prose`;
  const AUX_EMBEDDED_DESCENDANT_SELECTOR = `${AUX_MARKDOWN_PREVIEW_SELECTOR}, [data-ag-prism-omni-owned], article, blockquote, pre, code, table, p, li, img, svg`;
  const AUX_PREVIEW_LABEL_RE = /^(?:preview|预览|預覽|プレビュー|미리보기|vista previa|aperçu|vorschau|önizleme)$/i;
  const AUX_RAW_LABEL_RE = /^(?:raw|原始内容|原始数据|原始视图|原始檢視|源码|原始碼|ソース|원본|ham görünüm)$/i;
  const AUX_FILE_ATTRS = ['data-omni-aux-file', 'data-active-file-uri', 'data-file-uri', 'data-uri', 'data-file-path'];
  const AUX_DESCENDANT_ATTRS = ['data-active-file-uri', 'data-file-uri', 'data-uri'];

  function readAuxAttrFromElement(el, attrs = AUX_FILE_ATTRS) {
    if (!el || typeof el.getAttribute !== 'function') return '';
    for (const attr of attrs) {
      const val = el.getAttribute(attr);
      if (val) return val;
    }
    return '';
  }

  function createSshAuxRuntime(ctx) {
    const {
      W,
      D,
      getStateFlags,
      markNoTranslate,
      findClosest,
      firstAttr,
      readFiberFileHint,
      parseFileUriToPath,
      getBaseName,
      getStrings,
      buildViewerUrl,
      openExternalTarget,
      detectPreviewKind,
      isAutoPreviewFilePath,
      hasHostUnsupportedState,
      isAutoPreviewAuxShellBase,
      syncAuxBarUi,
      syncAllAuxLayerRects,
      unmountSingleAuxSwitch,
      mountedAuxSwitches,
      getSvgExt,
    } = ctx;

    let cachedWindowSshHost = '';
    let sshHostFetchPromise = null;
    let sshHostCooldownUntil = 0;

    function readRemoteAuthorityFromLocation() {
      try {
        const search = W?.location?.search;
        if (!search || typeof URLSearchParams !== 'function') return '';
        const auth = new URLSearchParams(search).get('remoteAuthority') || '';
        const m = /^ssh-remote(?:\+|%2B)(.+)$/i.exec(String(auth).trim());
        return m ? decodeSshRemoteAuthority(m[1]) : '';
      } catch (_) {
        return '';
      }
    }

    function isSshRemoteWindow() {
      const kind = W?.sshRemote?.kind;
      if (kind === 'local') return false;
      if (kind === 'ssh') return true;
      return Boolean(readRemoteAuthorityFromLocation());
    }

    function resolveEffectiveSshHost(explicitSshHost = '') {
      if (W?.sshRemote?.kind === 'local') return '';
      return String(explicitSshHost || cachedWindowSshHost || readRemoteAuthorityFromLocation() || '').trim();
    }

    async function ensureWindowSshHost() {
      if (W?.sshRemote?.kind === 'local') return '';
      if (cachedWindowSshHost) return cachedWindowSshHost;
      if (W?.sshRemote && W.sshRemote.kind === 'ssh' && typeof W.sshRemote.getState === 'function') {
        if (sshHostFetchPromise) return sshHostFetchPromise;
        if (Date.now() < sshHostCooldownUntil) return readRemoteAuthorityFromLocation();
        sshHostFetchPromise = (async () => {
          try {
            const st = await W.sshRemote.getState();
            const host = String(st?.currentHost || st?.connectedHosts?.[0] || st?.connected?.[0]?.host || '').trim();
            if (host) { cachedWindowSshHost = host; return host; }
          } catch (_) {}
          const fallback = readRemoteAuthorityFromLocation();
          if (fallback) { cachedWindowSshHost = fallback; return fallback; }
          sshHostCooldownUntil = Date.now() + 2000;
          return '';
        })().finally(() => { sshHostFetchPromise = null; });
        return sshHostFetchPromise;
      }
      const fallback = readRemoteAuthorityFromLocation();
      if (fallback) { cachedWindowSshHost = fallback; return fallback; }
      return '';
    }

    function buildStreamUrl(meta, filePath, explicitSshHost = '') {
      if (!meta || !meta.baseUrl || !meta.token || !filePath) return '';
      const base = String(meta.baseUrl).replace(/\/+$/, '');
      const sshHost = resolveEffectiveSshHost(explicitSshHost);
      let url = `${base}/stream?token=${encodeURIComponent(meta.token)}&path=${encodeURIComponent(filePath)}`;
      if (sshHost) url += `&ssh=${encodeURIComponent(sshHost)}`;
      return url;
    }

    function findAuxPaneContainer(el) {
      if (!el || el.nodeType !== 1) return null;
      let cur = el, lastInside = el;
      for (let depth = 0; depth < 4 && cur && cur.nodeType === 1; depth += 1, cur = cur.parentElement) {
        if (cur === D?.body || cur === D?.documentElement) break;
        const tid = String(cur.getAttribute?.('data-testid') || '');
        if (tid === 'aux-pane-split' || tid.includes('split') || tid === 'conversation-view' || tid === 'overview-panel-host' || cur.tagName === 'ASIDE') break;
        lastInside = cur;
        if (String(cur.parentElement?.getAttribute?.('data-testid') || '') === 'aux-pane-split') return cur;
      }
      return lastInside;
    }

    function hasNativePreviewRawBar(el) {
      const pane = findAuxPaneContainer(el);
      if (!pane || typeof pane.querySelectorAll !== 'function') return false;
      const controls = pane.querySelectorAll('button, [role="tab"], [role="button"]') || [];
      const byParent = new Map();
      for (const ctrl of controls) {
        if (findClosest(ctrl, '[data-ag-prism-omni-owned]')) continue;
        const bar = ctrl.parentElement;
        if (!bar) continue;
        let state = byParent.get(bar);
        if (!state) { state = { count: 0, preview: false, raw: false }; byParent.set(bar, state); }
        state.count += 1;
        if (state.count > 6) continue;
        const txt = String(ctrl.textContent || '').trim();
        if (AUX_PREVIEW_LABEL_RE.test(txt)) state.preview = true;
        else if (AUX_RAW_LABEL_RE.test(txt)) state.raw = true;
      }
      for (const st of byParent.values()) {
        if (st.count <= 6 && st.preview && st.raw) return true;
      }
      return false;
    }

    function isShellInsideMarkdownContent(el) {
      if (!el || el.nodeType !== 1) return false;
      const mdAnc = findClosest(el, AUX_STRONG_MARKDOWN_SELECTOR);
      return Boolean(mdAnc && !findClosest(mdAnc, '[data-ag-prism-omni-owned]'));
    }

    function shellContainsMarkdownContent(el, selector = AUX_MARKDOWN_PREVIEW_SELECTOR) {
      if (!el || el.nodeType !== 1) return false;
      if (typeof el.matches === 'function' && el.matches(selector)) return true;
      const mdNodes = el.querySelectorAll?.(selector) || [];
      for (const node of mdNodes) {
        if (!findClosest(node, '[data-ag-prism-omni-owned]')) return true;
      }
      return false;
    }

    function isNativeMarkdownPreviewHost(el) {
      if (!el || el.nodeType !== 1) return false;
      if (isShellInsideMarkdownContent(el)) return true;
      if (shellContainsMarkdownContent(el, AUX_MARKDOWN_PREVIEW_SELECTOR)) return true;
      return hasNativePreviewRawBar(el);
    }

    function extractOwnAuxFileRef(viewEl) {
      if (!viewEl) return '';
      const directAttr = firstAttr(viewEl, AUX_FILE_ATTRS);
      if (directAttr) return directAttr;
      const fromSelfFiber = readFiberFileHint(viewEl, 20);
      if (fromSelfFiber) return fromSelfFiber;
      let anc = viewEl.parentElement;
      for (let depth = 0; depth < 4 && anc && anc.nodeType === 1; depth += 1, anc = anc.parentElement) {
        if (anc === D?.body || anc === D?.documentElement) break;
        const ancTid = String(anc.getAttribute?.('data-testid') || '');
        if (ancTid === 'aux-pane-split' || ancTid === 'conversation-view' || ancTid === 'overview-panel-host' || anc.tagName === 'ASIDE') break;
        const ancAttr = readAuxAttrFromElement(anc, AUX_FILE_ATTRS);
        if (ancAttr) return ancAttr;
      }
      if (viewEl.parentElement && viewEl.parentElement !== D?.body && viewEl.parentElement !== D?.documentElement) {
        const fromParentFiber = readFiberFileHint(viewEl.parentElement, 20);
        if (fromParentFiber) return fromParentFiber;
      }
      return '';
    }

    function extractDescendantAuxFileRef(viewEl) {
      if (!viewEl) return '';
      const subNodes = viewEl.querySelectorAll?.('[data-active-file-uri], [data-file-uri], [data-uri]') || [];
      for (const subNode of subNodes) {
        if (findClosest(subNode, AUX_EMBEDDED_DESCENDANT_SELECTOR)) continue;
        const subAttr = readAuxAttrFromElement(subNode, AUX_DESCENDANT_ATTRS);
        if (subAttr) return subAttr;
      }
      if (viewEl.firstElementChild && !findClosest(viewEl.firstElementChild, AUX_EMBEDDED_DESCENDANT_SELECTOR)) {
        const fromChildFiber = readFiberFileHint(viewEl.firstElementChild, 10);
        if (fromChildFiber) return fromChildFiber;
      }
      return '';
    }

    function extractAuxFileRef(viewEl) {
      return extractOwnAuxFileRef(viewEl) || extractDescendantAuxFileRef(viewEl);
    }

    function isAutoPreviewShellProtected(shell) {
      if (!isAutoPreviewAuxShellBase(shell)) return false;
      if (isShellInsideMarkdownContent(shell)) return false;
      const ownRef = extractOwnAuxFileRef(shell);
      if (ownRef) {
        const { filePath: ownPath } = parseFileUriToPath(ownRef);
        if (!isAutoPreviewFilePath(ownPath)) return false;
        if (shellContainsMarkdownContent(shell, AUX_STRONG_MARKDOWN_SELECTOR)) return false;
        return true;
      }
      if (isNativeMarkdownPreviewHost(shell)) return false;
      const descRef = extractDescendantAuxFileRef(shell);
      if (!descRef) return false;
      return isAutoPreviewFilePath(parseFileUriToPath(descRef).filePath);
    }

    function isNativeMarkdownPreviewHostForReconcile(hostEl, viewEl, curPath) {
      if (isShellInsideMarkdownContent(hostEl) || isShellInsideMarkdownContent(viewEl)) return true;
      if (shellContainsMarkdownContent(hostEl, AUX_STRONG_MARKDOWN_SELECTOR)) return true;
      const ownRef = extractOwnAuxFileRef(hostEl) || extractOwnAuxFileRef(viewEl);
      if (!ownRef && isNativeMarkdownPreviewHost(hostEl)) return true;
      if (curPath && !isAutoPreviewFilePath(curPath) && isNativeMarkdownPreviewHost(hostEl)) return true;
      return false;
    }

    function reconcileCheckMarkdown(rec, hostUnsupported, curPath) {
      if (!hostUnsupported && isNativeMarkdownPreviewHostForReconcile(rec.hostEl, rec.viewEl, curPath)) {
        unmountSingleAuxSwitch(rec);
        return true;
      }
      return false;
    }

    function cleanupInlinePreview(rec) {
      if (!rec) return;
      if (typeof rec.inlineCleanup === 'function') {
        try { rec.inlineCleanup(); } catch (_) {}
        rec.inlineCleanup = null;
      }
      if (rec.inlineEl) {
        try { rec.inlineEl.remove?.(); } catch (_) {}
        rec.inlineEl = null;
      }
    }

    function purgeOrphanedAuxMounts(scopeEl) {
      const rootEl = scopeEl || D;
      if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
      const ownedNodes = new Set();
      for (const rec of mountedAuxSwitches) {
        if (rec.viewEl) ownedNodes.add(rec.viewEl);
        if (rec.hostEl) ownedNodes.add(rec.hostEl);
        if (rec.layer) ownedNodes.add(rec.layer);
        if (rec.bar) ownedNodes.add(rec.bar);
        if (rec.iframe) ownedNodes.add(rec.iframe);
        if (rec.inlineEl) ownedNodes.add(rec.inlineEl);
      }
      for (const el of rootEl.querySelectorAll('[data-omni-aux-mounted]')) {
        if (ownedNodes.has(el)) continue;
        el.removeAttribute('data-omni-aux-mounted');
        for (const ch of Array.from(el.children || [])) {
          if (ownedNodes.has(ch)) continue;
          if (ch.hasAttribute?.('data-ag-prism-omni-owned')) {
            try { ch.remove?.(); } catch (_) {}
          } else if (ch.style && ch.style.display === 'none') {
            ch.style.display = '';
          }
        }
      }
      for (const sel of ['[data-testid="ag-omni-aux-layer"]', '[data-testid="ag-omni-aux-switcher"]', '[data-testid="ag-omni-aux-iframe"]', '[data-testid="ag-omni-aux-inline-preview"]', '[data-testid="ag-omni-aux-error-status"]']) {
        for (const el of rootEl.querySelectorAll(sel)) {
          if (!ownedNodes.has(el)) {
            try { el.remove?.(); } catch (_) {}
          }
        }
      }
    }

    async function mountRemoteAuxWorkbench(rec, { filePath, kind, sshHost, meta, seq }) {
      const svgExt = getSvgExt();
      cleanupInlinePreview(rec);
      if (rec.iframe) {
        try { rec.iframe.remove?.(); } catch (_) {}
        rec.iframe = null;
      }
      const targetLayer = rec.layer || rec.hostEl;
      for (const stale of Array.from(targetLayer.querySelectorAll?.('[data-testid="ag-omni-aux-iframe"]') || [])) {
        try { stale.remove?.(); } catch (_) {}
      }

      const viewerUrl = meta?.baseUrl && meta?.token ? buildViewerUrl(meta, { filePath, kind, sshHost }) : filePath;
      const isDisposed = () =>
        getStateFlags().destroyed ||
        !rec.hostEl?.isConnected ||
        !mountedAuxSwitches.has(rec) ||
        rec.activeMode !== 'workbench' ||
        rec.filePath !== filePath ||
        seq !== rec.gen;

      const mounted = await svgExt.mountWorkbenchSrcdocIframe({
        container: targetLayer,
        filePath,
        kind,
        title: getBaseName(filePath),
        sshHost,
        viewerUrl,
        isDisposed,
        className: 'ag-omni-aux-overlay',
        testId: 'ag-omni-aux-iframe',
      });
      if (isDisposed()) {
        if (mounted && typeof mounted.cleanup === 'function') mounted.cleanup();
        return;
      }
      if (mounted && mounted.ok) {
        rec.iframe = mounted.iframe;
        rec.inlineCleanup = mounted.cleanup;
        syncAllAuxLayerRects();
        return;
      }

      const s = getStrings();
      const errSurface = markNoTranslate(D.createElement('div'));
      errSurface.className = 'ag-omni-aux-status';
      errSurface.setAttribute('data-testid', 'ag-omni-aux-error-status');
      errSurface.setAttribute('data-ag-prism-omni-owned', '1');
      const msgEl = D.createElement('div');
      msgEl.textContent = mounted?.error ? `${s.omniPreviewFailed}: ${mounted.error}` : s.omniPreviewFailed;
      const actRow = D.createElement('div');
      actRow.className = 'ag-omni-aux-status-actions';
      const btnRetry = D.createElement('button');
      btnRetry.type = 'button'; btnRetry.className = 'ag-omni-btn';
      btnRetry.setAttribute('data-testid', 'ag-omni-aux-retry');
      btnRetry.textContent = s.omniRetry;
      btnRetry.addEventListener('click', () => {
        const nextGen = ++rec.gen;
        void mountRemoteAuxWorkbench(rec, { filePath, kind, sshHost, meta, seq: nextGen });
      });
      const btnExt = D.createElement('button');
      btnExt.type = 'button'; btnExt.className = 'ag-omni-btn';
      btnExt.setAttribute('data-testid', 'ag-omni-aux-open-external');
      btnExt.textContent = s.omniOpenBrowser;
      btnExt.addEventListener('click', () => { if (viewerUrl) void openExternalTarget(viewerUrl); });
      actRow.appendChild(btnRetry); actRow.appendChild(btnExt);
      errSurface.appendChild(msgEl); errSurface.appendChild(actRow);
      rec.inlineEl = errSurface;
      targetLayer.appendChild(errSurface);
      syncAllAuxLayerRects();
    }

    return {
      readRemoteAuthorityFromLocation,
      isSshRemoteWindow,
      resolveEffectiveSshHost,
      ensureWindowSshHost,
      buildStreamUrl,
      extractOwnAuxFileRef,
      extractDescendantAuxFileRef,
      extractAuxFileRef,
      isAutoPreviewShellProtected,
      reconcileCheckMarkdown,
      cleanupInlinePreview,
      purgeOrphanedAuxMounts,
      mountRemoteAuxWorkbench,
    };
  }

  ext.ALL_I18N_ROWS = ALL_I18N_ROWS;
  ext.decodeSshRemoteAuthority = decodeSshRemoteAuthority;
  ext.createSshAuxRuntime = createSshAuxRuntime;
  if (typeof module !== 'undefined' && module.exports) module.exports = ext;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
