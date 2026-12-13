// Obsidian Prism — Omni SSH Remote Preview & Srcdoc Workbench Server Extensions

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const REMOTE_SSH_MAX_BYTES = 20 * 1024 * 1024;
export const REMOTE_SSH_TIMEOUT_MS = 15000;
const REMOTE_SSH_CACHE_TTL_MS = 10000;
const REMOTE_SSH_CACHE_MAX_ENTRIES = 64;
const REMOTE_SSH_CACHE_MAX_BYTES = 32 * 1024 * 1024;

export function normalizeSshHost(raw) {
  if (typeof raw !== 'string') return '';
  if (!raw || raw.length > 255 || raw.startsWith('-')) return '';
  if (!/^[a-zA-Z0-9._@:[\]-]+$/.test(raw)) return '';
  return raw;
}

export function normalizeRemotePosixPath(raw, isSensitiveFilePath) {
  if (typeof raw !== 'string') return { cleanPath: '', statusCode: 400, error: 'Missing path parameter' };
  const trimmed = raw.trim();
  if (!trimmed) return { cleanPath: '', statusCode: 400, error: 'Missing path parameter' };
  if (/[\0\r\n]/.test(trimmed) || !trimmed.startsWith('/')) {
    return { cleanPath: '', statusCode: 400, error: 'Invalid remote POSIX path' };
  }
  if (/(?:^|\/)\.\.(?:\/|$)/.test(trimmed)) {
    return { cleanPath: '', statusCode: 403, error: 'Blocked path traversal segment' };
  }
  const normalized = path.posix.normalize(trimmed);
  if (!normalized.startsWith('/') || /(?:^|\/)\.\.(?:\/|$)/.test(normalized)) {
    return { cleanPath: '', statusCode: 403, error: 'Blocked unsafe remote path' };
  }
  if (typeof isSensitiveFilePath === 'function' && isSensitiveFilePath(normalized)) {
    return { cleanPath: '', statusCode: 403, error: 'Access to sensitive file blocked' };
  }
  return { cleanPath: normalized, statusCode: 200, error: '' };
}

function sliceBufferTextSafe(rawSlice, offset, totalSize, trimIncompleteUtf8Tail) {
  const truncated = offset + rawSlice.length < totalSize;
  const safeLen = truncated ? trimIncompleteUtf8Tail(rawSlice) : rawSlice.length;
  const buffer = rawSlice.subarray(0, safeLen);
  const hasNullByte = buffer.includes(0);
  return {
    buffer,
    hasNullByte,
    truncated,
    nextOffset: offset + safeLen,
  };
}

export function initSshState(server, options = {}) {
  server.sshFetcher = typeof options.sshFetcher === 'function' ? options.sshFetcher : null;
  server._sshInFlight = new Map();
  server._sshCache = new Map();
  server._sshCacheBytes = 0;
}

export function clearSshState(server) {
  if (server._sshInFlight) server._sshInFlight.clear();
  if (server._sshCache) server._sshCache.clear();
  server._sshCacheBytes = 0;
}

export function attachOmniSshMethods(OmniServer, deps) {
  const {
    MAX_TEXT_SLICE_BYTES,
    DEFAULT_HEAD_BYTES,
    VIEWER_CSP,
    SANDBOX_HTML_CSP,
    MIME_BY_EXT,
    normalizeViewerLang,
    isSensitiveFilePath,
    detectPreviewKind,
    lookupMimeType,
    parseRawPathInput,
    trimIncompleteUtf8Tail,
    resolveSafeFileRealPath,
    readSafeFileSlice,
    parseHttpByteRange,
    buildFallbackViewerHtml,
  } = deps;

  const proto = OmniServer.prototype;

  proto._buildStreamHeaders = function _buildStreamHeaders(req, filePath, { isSandbox = false } = {}) {
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
    const baseHeaders = {
      'Content-Type': mime,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=0, must-revalidate',
      'Referrer-Policy': 'no-referrer',
      ...(typeof this._resolveCorsHeaders === 'function' ? this._resolveCorsHeaders(req, { isSandbox }) : {}),
      'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Range, Content-Length',
      'X-Content-Type-Options': 'nosniff',
    };
    if (isSandbox && (ext === '.html' || ext === '.htm')) {
      delete baseHeaders['X-Content-Type-Options'];
      baseHeaders['Content-Security-Policy'] = SANDBOX_HTML_CSP;
    } else if (ext === '.html' || ext === '.htm' || ext === '.xhtml' || ext === '.svg') {
      baseHeaders['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
    }
    return baseHeaders;
  };

  proto._mapSshFetchError = function _mapSshFetchError(err) {
    if (err && typeof err.statusCode === 'number') return err;
    const rawCode = err?.code;
    const exitCode = typeof rawCode === 'number' ? rawCode : Number(err?.status);
    if (exitCode === 44) {
      const e = new Error('Remote file not found');
      e.statusCode = 404;
      return e;
    }
    if (exitCode === 43) {
      const e = new Error('Remote file exceeds 20MB limit');
      e.statusCode = 413;
      return e;
    }
    if ((err?.killed && err?.signal === 'SIGTERM') || rawCode === 'ETIMEDOUT') {
      const e = new Error('SSH fetch timed out');
      e.statusCode = 504;
      return e;
    }
    const e = new Error(err?.message ? `SSH fetch failed: ${err.message}` : 'SSH fetch failed');
    e.statusCode = 502;
    return e;
  };

  proto._execSshReadFile = async function _execSshReadFile(sshHost, remotePath) {
    if (this.sshFetcher) {
      try {
        const result = await this.sshFetcher({
          sshHost,
          remotePath,
          maxBytes: REMOTE_SSH_MAX_BYTES,
          timeoutMs: REMOTE_SSH_TIMEOUT_MS,
        });
        const buf = Buffer.isBuffer(result)
          ? result
          : Buffer.isBuffer(result?.buffer)
          ? result.buffer
          : Buffer.from(result || '');
        if (buf.length > REMOTE_SSH_MAX_BYTES) {
          const e = new Error('Remote file exceeds 20MB limit');
          e.statusCode = 413;
          throw e;
        }
        return buf;
      } catch (err) {
        throw this._mapSshFetchError(err);
      }
    }

    const b64Path = Buffer.from(remotePath, 'utf8').toString('base64');
    const remoteCmd =
      "sh -c 'p=$(printf %s \"$1\" | (base64 -d 2>/dev/null || base64 -D)); [ -f \"$p\" ] || exit 44; sz=$(wc -c < \"$p\" | tr -d \" \"); [ \"$sz\" -le 20971520 ] || exit 43; cat -- \"$p\"' _ " +
      b64Path;

    return await new Promise((resolve, reject) => {
      execFile(
        'ssh',
        [
          '-T', '-n',
          '-o', 'BatchMode=yes',
          '-o', 'ConnectTimeout=5',
          '-o', 'ServerAliveInterval=5',
          '-o', 'ServerAliveCountMax=2',
          '--', sshHost, remoteCmd,
        ],
        {
          encoding: 'buffer',
          maxBuffer: REMOTE_SSH_MAX_BYTES + 65536,
          timeout: REMOTE_SSH_TIMEOUT_MS,
          windowsHide: true,
        },
        (err, stdout) => {
          if (err) return reject(this._mapSshFetchError(err));
          const buf = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout || '');
          if (buf.length > REMOTE_SSH_MAX_BYTES) {
            const e = new Error('Remote file exceeds 20MB limit');
            e.statusCode = 413;
            return reject(e);
          }
          resolve(buf);
        }
      );
    });
  };

  proto._fetchRemoteFile = async function _fetchRemoteFile(sshHost, remotePath, { bypassCache = false } = {}) {
    const key = `${sshHost}\0${remotePath}`;
    if (!bypassCache) {
      const now = Date.now();
      const cached = this._sshCache.get(key);
      if (cached) {
        if (now - cached.cachedAt < REMOTE_SSH_CACHE_TTL_MS) {
          this._sshCache.delete(key);
          this._sshCache.set(key, cached);
          return cached.buffer;
        }
        this._sshCache.delete(key);
        this._sshCacheBytes = Math.max(0, this._sshCacheBytes - cached.size);
      }
      const existing = this._sshInFlight.get(key);
      if (existing) return await existing;
    } else {
      const cached = this._sshCache.get(key);
      if (cached) {
        this._sshCache.delete(key);
        this._sshCacheBytes = Math.max(0, this._sshCacheBytes - cached.size);
      }
    }

    const promise = (async () => {
      const buf = await this._execSshReadFile(sshHost, remotePath);
      if (buf.length <= REMOTE_SSH_CACHE_MAX_BYTES) {
        const prev = this._sshCache.get(key);
        if (prev) {
          this._sshCache.delete(key);
          this._sshCacheBytes = Math.max(0, this._sshCacheBytes - prev.size);
        }
        const entry = { buffer: buf, cachedAt: Date.now(), size: buf.length };
        this._sshCache.set(key, entry);
        this._sshCacheBytes += entry.size;
        while (
          this._sshCache.size > REMOTE_SSH_CACHE_MAX_ENTRIES ||
          this._sshCacheBytes > REMOTE_SSH_CACHE_MAX_BYTES
        ) {
          const oldestKey = this._sshCache.keys().next().value;
          if (oldestKey === undefined) break;
          const oldest = this._sshCache.get(oldestKey);
          this._sshCache.delete(oldestKey);
          if (oldest) this._sshCacheBytes = Math.max(0, this._sshCacheBytes - oldest.size);
        }
      }
      return buf;
    })().finally(() => {
      if (this._sshInFlight.get(key) === promise) {
        this._sshInFlight.delete(key);
      }
    });

    if (!bypassCache) this._sshInFlight.set(key, promise);
    return await promise;
  };

  proto._serveRemoteBufferStream = function _serveRemoteBufferStream(req, res, remotePath, buf) {
    const baseHeaders = this._buildStreamHeaders(req, remotePath, { isSandbox: false });
    const rangeInfo = parseHttpByteRange(req.headers.range, buf.length);
    if (rangeInfo && rangeInfo.unsatisfiable) {
      res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${buf.length}`, 'Content-Length': 0 });
      res.end();
      return;
    }
    const isHead = req.method === 'HEAD';
    if (rangeInfo) {
      res.writeHead(206, {
        ...baseHeaders,
        'Content-Range': `bytes ${rangeInfo.start}-${rangeInfo.end}/${buf.length}`,
        'Content-Length': rangeInfo.length,
      });
      if (isHead) { res.end(); return; }
      res.end(buf.subarray(rangeInfo.start, rangeInfo.end + 1));
      return;
    }
    res.writeHead(200, { ...baseHeaders, 'Content-Length': buf.length });
    if (isHead || buf.length === 0) { res.end(); return; }
    res.end(buf);
  };

  proto._buildMetaPayload = async function _buildMetaPayload({
    path: rawPath = '',
    sshHost: rawSsh = '',
    headBytes = DEFAULT_HEAD_BYTES,
    offset = 0,
    bypassCache = false,
  } = {}) {
    let sshHost = '';
    if (rawSsh !== null && rawSsh !== undefined && String(rawSsh).trim() !== '') {
      sshHost = normalizeSshHost(rawSsh);
      if (!sshHost) return { status: 400, body: { ok: false, error: 'Invalid ssh host parameter' } };
    }

    let absPath = '';
    let sliceRes;
    if (sshHost) {
      const rp = normalizeRemotePosixPath(rawPath, isSensitiveFilePath);
      if (!rp.cleanPath) return { status: rp.statusCode, body: { ok: false, error: rp.error } };
      absPath = rp.cleanPath;
      try {
        const remoteBuf = await this._fetchRemoteFile(sshHost, absPath, { bypassCache: Boolean(bypassCache) });
        const safeOffset = Math.max(0, Number.isFinite(offset) ? Math.floor(offset) : 0);
        const safeLimit = Math.min(
          MAX_TEXT_SLICE_BYTES,
          Math.max(1, Number.isFinite(headBytes) ? Math.floor(headBytes) : DEFAULT_HEAD_BYTES)
        );
        const rawSlice = remoteBuf.subarray(safeOffset, safeOffset + safeLimit);
        const sliced = sliceBufferTextSafe(rawSlice, safeOffset, remoteBuf.length, trimIncompleteUtf8Tail);
        sliceRes = { stat: { size: remoteBuf.length, mtimeMs: 0 }, ...sliced };
      } catch (err) {
        const code = err?.statusCode || 502;
        return { status: code, body: { ok: false, error: err?.message || 'Unable to read remote file metadata' } };
      }
    } else {
      const parsed = parseRawPathInput(rawPath);
      if (parsed.blockedUnc) return { status: 403, body: { ok: false, error: 'Blocked remote UNC path' } };
      absPath = parsed.cleanPath;
      if (!absPath) return { status: 400, body: { ok: false, error: 'Missing path parameter' } };
      try {
        sliceRes = await readSafeFileSlice(absPath, offset, headBytes);
      } catch (err) {
        const code = err?.statusCode || (err?.code === 'ENOENT' ? 404 : 400);
        return { status: code, body: { ok: false, error: err?.message || 'Unable to read file metadata' } };
      }
    }

    const ext = (sshHost ? path.posix.extname(absPath) : path.extname(absPath)).toLowerCase();
    const previewKind = detectPreviewKind(absPath, MIME_BY_EXT[ext] || '');
    const forceBinary =
      previewKind === 'video' || previewKind === 'audio' || previewKind === 'pdf' || previewKind === 'font' ||
      (previewKind === 'image' && ext !== '.svg');
    const isBinary = forceBinary || sliceRes.hasNullByte;
    const mime = lookupMimeType(absPath, isBinary);

    const payload = {
      ok: true,
      path: absPath,
      name: sshHost ? path.posix.basename(absPath) : path.basename(absPath),
      ext,
      size: sliceRes.stat.size,
      mtimeMs: sliceRes.stat.mtimeMs,
      mime,
      isBinary,
      previewKind,
    };
    if (sshHost) payload.ssh = sshHost;
    if (!isBinary) {
      payload.textSlice = sliceRes.buffer.toString('utf8');
      payload.truncated = sliceRes.truncated;
      payload.nextOffset = sliceRes.nextOffset;
    }
    return { status: 200, body: payload };
  };

  proto._renderWorkbenchDocumentPayload = async function _renderWorkbenchDocumentPayload(params = {}) {
    const rawPath = String(params.path ?? params.filePath ?? '');
    const reqKind = String(params.kind || 'auto').trim().toLowerCase();
    const rawSsh = params.sshHost ?? params.ssh ?? '';
    let sshHost = '';
    if (rawSsh !== null && rawSsh !== undefined && String(rawSsh).trim() !== '') {
      sshHost = normalizeSshHost(rawSsh);
      if (!sshHost) return { ok: false, status: 400, error: 'Invalid ssh host parameter' };
    }

    let absPath = '';
    let st = null;
    let realTargetPath = '';
    if (sshHost) {
      if (rawPath) {
        const rp = normalizeRemotePosixPath(rawPath, isSensitiveFilePath);
        if (!rp.cleanPath) return { ok: false, status: rp.statusCode, error: rp.error };
        absPath = rp.cleanPath;
        try {
          const remoteBuf = await this._fetchRemoteFile(sshHost, absPath, { bypassCache: Boolean(params.bypassCache) });
          st = { size: remoteBuf.length, mtimeMs: 0 };
        } catch (err) {
          if (reqKind !== 'mermaid') {
            const code = err?.statusCode || 502;
            return { ok: false, status: code, error: err?.message || 'Remote file unavailable' };
          }
          st = null;
        }
      } else if (reqKind !== 'mermaid') {
        return { ok: false, status: 400, error: 'Missing path parameter' };
      }
    } else {
      const parsed = rawPath ? parseRawPathInput(rawPath) : { cleanPath: '', blockedUnc: false };
      if (parsed.blockedUnc) return { ok: false, status: 403, error: 'Blocked remote UNC path' };
      absPath = parsed.cleanPath;
      if (absPath) {
        try {
          const resolved = await resolveSafeFileRealPath(absPath, { allowDir: false });
          realTargetPath = resolved.realTarget;
          st = resolved.stat;
        } catch (err) {
          if (err?.statusCode === 403) return { ok: false, status: 403, error: err.message };
          st = null;
        }
        if (!st && reqKind !== 'mermaid') return { ok: false, status: 404, error: 'Target file not found' };
      } else if (reqKind !== 'mermaid') {
        return { ok: false, status: 400, error: 'Missing path parameter' };
      }
    }

    const wbMod = await this._loadWorkbenchModule();
    const mime = absPath ? lookupMimeType(absPath, false) : 'text/plain; charset=utf-8';
    let resolvedKind = reqKind;
    if (!resolvedKind || resolvedKind === 'auto') {
      resolvedKind = (wbMod && typeof wbMod.detectWorkbenchKind === 'function')
        ? (wbMod.detectWorkbenchKind(absPath, mime) || detectPreviewKind(absPath, mime))
        : detectPreviewKind(absPath, mime);
    }

    const transport = params.transport === 'postMessage' ? 'postMessage' : 'http';
    let sandboxUrl = '';
    if (transport !== 'postMessage' && !sshHost && resolvedKind === 'html' && realTargetPath && st) {
      const mountId = this._registerSandboxDir(path.dirname(realTargetPath));
      const sandboxTok = this._deriveSandboxToken(mountId);
      sandboxUrl = `${this.baseUrl}/sandbox/${sandboxTok}/${mountId}/${encodeURIComponent(path.basename(realTargetPath))}`;
    }

    const theme = params.theme === 'light' ? 'light' : 'dark';
    const rawPal = String(params.palette || 'obsidian');
    const palette = rawPal === 'warm' || rawPal === 'host' ? rawPal : 'obsidian';
    const lightPreset = params.lightPreset === 'alabaster' ? 'alabaster' : 'crystal';
    const rawAccent = String(params.accent || 'follow');
    const accent = ['follow', 'cobalt', 'iris', 'amber', 'mono'].includes(rawAccent) ? rawAccent : 'follow';
    const rawCorners = String(params.corners || 'balanced');
    const corners = ['sharp', 'balanced', 'soft'].includes(rawCorners) ? rawCorners : 'balanced';
    const lang = normalizeViewerLang(String(params.lang || 'zh-CN'));
    const sshSuffix = sshHost ? `&ssh=${encodeURIComponent(sshHost)}` : '';
    const displayName = absPath
      ? (sshHost ? path.posix.basename(absPath) : path.basename(absPath))
      : String(params.name || params.title || 'Mermaid Diagram');

    const ctx = {
      baseUrl: transport === 'postMessage' ? '' : this.baseUrl,
      port: this.port,
      token: transport === 'postMessage' ? '' : this.token,
      transport,
      bridgeToken: transport === 'postMessage' && typeof params.bridgeToken === 'string' ? params.bridgeToken : '',
      path: absPath,
      filePath: absPath,
      ssh: sshHost,
      name: displayName,
      fileName: displayName,
      ext: absPath ? (sshHost ? path.posix.extname(absPath) : path.extname(absPath)).toLowerCase() : '',
      size: st ? st.size : 0,
      mtimeMs: st ? st.mtimeMs : 0,
      mime,
      kind: resolvedKind,
      previewKind: resolvedKind,
      rawContent: typeof params.rawContent === 'string' ? params.rawContent : '',
      streamUrl:
        transport !== 'postMessage' && absPath
          ? `${this.baseUrl}/stream?token=${encodeURIComponent(this.token)}&path=${encodeURIComponent(absPath)}${sshSuffix}`
          : '',
      metaUrl:
        transport !== 'postMessage' && absPath
          ? `${this.baseUrl}/meta?token=${encodeURIComponent(this.token)}&path=${encodeURIComponent(absPath)}${sshSuffix}`
          : '',
      sandboxInitUrl:
        transport !== 'postMessage' && absPath
          ? `${this.baseUrl}/sandbox-init?token=${encodeURIComponent(this.token)}&path=${encodeURIComponent(absPath)}${sshSuffix}`
          : '',
      sandboxUrl,
      theme, palette, lightPreset,
      accent, accentTone: accent,
      corners, cornerStyle: corners,
      lang, language: lang,
      version: this.version,
    };

    const html =
      wbMod && typeof wbMod.renderWorkbenchHtml === 'function'
        ? await wbMod.renderWorkbenchHtml(ctx)
        : buildFallbackViewerHtml(ctx);
    return {
      ok: true, status: 200,
      html: String(html || ''),
      kind: resolvedKind, path: absPath, ssh: sshHost,
    };
  };

  proto.readStreamAsset = async function readStreamAsset({
    path: rawPath, sshHost: rawSshHost, maxBytes = 8 * 1024 * 1024, bypassCache = false,
  } = {}) {
    const rawLimit = Number(maxBytes);
    const safeMaxBytes = Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), REMOTE_SSH_MAX_BYTES)
      : 8 * 1024 * 1024;
    const rawSsh = rawSshHost === undefined || rawSshHost === null ? '' : String(rawSshHost).trim();

    if (rawSsh) {
      const sshHost = normalizeSshHost(rawSsh);
      if (!sshHost) return { ok: false, status: 400, error: 'Invalid ssh host parameter' };
      const rp = normalizeRemotePosixPath(rawPath, isSensitiveFilePath);
      if (!rp.cleanPath) return { ok: false, status: rp.statusCode, error: rp.error };
      try {
        const buf = await this._fetchRemoteFile(sshHost, rp.cleanPath, { bypassCache: Boolean(bypassCache) });
        if (buf.length > safeMaxBytes) return { ok: false, status: 413, error: 'File too large for inline transfer' };
        const ext = path.posix.extname(rp.cleanPath).toLowerCase();
        const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
        return { ok: true, status: 200, mime, size: buf.length, base64: buf.toString('base64'), path: rp.cleanPath, ssh: sshHost };
      } catch (err) {
        const status = err?.statusCode || 502;
        if (status === 413) return { ok: false, status: 413, error: 'File too large for inline transfer' };
        if (status === 404) return { ok: false, status: 404, error: 'Remote file not found' };
        if (status === 504) return { ok: false, status: 504, error: 'SSH fetch timed out' };
        return { ok: false, status, error: 'SSH fetch failed' };
      }
    }

    const parsed = parseRawPathInput(rawPath ?? '');
    if (parsed.blockedUnc) return { ok: false, status: 403, error: 'Blocked remote UNC path' };
    if (!parsed.cleanPath) return { ok: false, status: 400, error: 'Missing path parameter' };
    try {
      const { realTarget, stat: st } = await resolveSafeFileRealPath(parsed.cleanPath, { allowDir: false });
      if (st.size > safeMaxBytes) return { ok: false, status: 413, error: 'File too large for inline transfer' };
      const buf = await fs.promises.readFile(realTarget);
      if (buf.length > safeMaxBytes) return { ok: false, status: 413, error: 'File too large for inline transfer' };
      const ext = path.extname(realTarget).toLowerCase();
      const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
      return { ok: true, status: 200, mime, size: buf.length, base64: buf.toString('base64'), path: parsed.cleanPath, ssh: '' };
    } catch (err) {
      const status = err?.statusCode || (err?.code === 'ENOENT' ? 404 : 400);
      const safeErr = err?.statusCode ? err.message : (status === 404 ? 'Target file not found' : 'Unable to read file');
      return { ok: false, status, error: safeErr };
    }
  };

  proto._handleSshHttpRoute = async function _handleSshHttpRoute(req, res, u, pathname) {
    const rawPath = u.searchParams.get('path') || '';
    const rawSsh = u.searchParams.get('ssh') || '';

    if (pathname === '/meta') {
      const headBytes = u.searchParams.has('headBytes') ? parseInt(u.searchParams.get('headBytes'), 10) : DEFAULT_HEAD_BYTES;
      const offset = u.searchParams.has('offset') ? parseInt(u.searchParams.get('offset'), 10) : 0;
      const resMeta = await this._buildMetaPayload({ path: rawPath, sshHost: rawSsh, headBytes, offset });
      return this._sendJson(res, resMeta.status, resMeta.body);
    }

    if (pathname === '/stream') {
      const sshHost = normalizeSshHost(rawSsh);
      if (!sshHost) return this._sendJson(res, 400, { ok: false, error: 'Invalid ssh host parameter' });
      const rp = normalizeRemotePosixPath(rawPath, isSensitiveFilePath);
      if (!rp.cleanPath) return this._sendJson(res, rp.statusCode, { ok: false, error: rp.error });
      try {
        const remoteBuf = await this._fetchRemoteFile(sshHost, rp.cleanPath);
        return this._serveRemoteBufferStream(req, res, rp.cleanPath, remoteBuf);
      } catch (err) {
        const code = err?.statusCode || 502;
        return this._sendJson(res, code, { ok: false, error: err?.message || 'Remote file unavailable' });
      }
    }

    if (pathname === '/sandbox-init') {
      const sshHost = normalizeSshHost(rawSsh);
      if (!sshHost) return this._sendJson(res, 400, { ok: false, error: 'Invalid ssh host parameter' });
      const rp = normalizeRemotePosixPath(rawPath, isSensitiveFilePath);
      if (!rp.cleanPath) return this._sendJson(res, rp.statusCode, { ok: false, error: rp.error });
      return this._sendJson(res, 501, {
        ok: false,
        error: 'Sandbox directory mounting is unavailable for remote SSH files',
      });
    }

    if (pathname === '/viewer') {
      const rendered = await this._renderWorkbenchDocumentPayload({
        path: rawPath,
        kind: u.searchParams.get('kind') || 'auto',
        sshHost: rawSsh,
        name: u.searchParams.get('name') || '',
        theme: u.searchParams.get('theme') || 'dark',
        palette: u.searchParams.get('palette') || 'obsidian',
        lightPreset: u.searchParams.get('lightPreset') || 'crystal',
        accent: u.searchParams.get('accent') || 'follow',
        corners: u.searchParams.get('corners') || 'balanced',
        lang: u.searchParams.get('lang') || 'zh-CN',
        transport: 'http',
      });
      if (!rendered.ok) {
        return this._sendJson(res, rendered.status || 400, { ok: false, error: rendered.error });
      }
      const bodyBuf = Buffer.from(rendered.html, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': bodyBuf.length,
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': VIEWER_CSP,
      });
      if (req.method === 'HEAD') res.end();
      else res.end(bodyBuf);
      return true;
    }

    return null;
  };
}

export async function handleExtendedOmniRpc(server, act, rawParams = {}) {
  if (act === 'readInlineAsset') {
    return await server.readStreamAsset({
      path: rawParams.path ?? rawParams.rawPath ?? '',
      sshHost: rawParams.sshHost ?? rawParams.ssh ?? '',
      maxBytes: rawParams.maxBytes,
      bypassCache: Boolean(rawParams.bypassCache),
    });
  }

  if (act === 'renderWorkbenchDocument') {
    const rendered = await server._renderWorkbenchDocumentPayload({
      ...rawParams,
      transport: 'postMessage',
      bridgeToken: typeof rawParams.bridgeToken === 'string' ? rawParams.bridgeToken : '',
    });
    if (!rendered.ok) {
      return { ok: false, status: rendered.status || 400, error: rendered.error || 'Failed to render workbench' };
    }
    return {
      ok: true,
      html: rendered.html,
      kind: rendered.kind,
      path: rendered.path,
      ssh: rendered.ssh,
    };
  }

  if (act === 'workbenchMeta') {
    const headBytes = rawParams.headBytes !== undefined ? parseInt(rawParams.headBytes, 10) : 262144;
    const offset = rawParams.offset !== undefined ? parseInt(rawParams.offset, 10) : 0;
    const resMeta = await server._buildMetaPayload({
      path: rawParams.path ?? rawParams.rawPath ?? '',
      sshHost: rawParams.sshHost ?? rawParams.ssh ?? '',
      headBytes,
      offset,
      bypassCache: Boolean(rawParams.bypassCache),
    });
    return resMeta.body;
  }

  if (act === 'workbenchStream') {
    return await server.readStreamAsset({
      path: rawParams.path ?? rawParams.rawPath ?? '',
      sshHost: rawParams.sshHost ?? rawParams.ssh ?? '',
      maxBytes: rawParams.maxBytes ?? REMOTE_SSH_MAX_BYTES,
      bypassCache: Boolean(rawParams.bypassCache),
    });
  }

  return undefined;
}
