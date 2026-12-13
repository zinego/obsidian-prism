// Per-window independent palette & MD palette registry (L0 config helper, zero side effects).
'use strict';

const MD_PALETTES = Object.freeze([
  'iris-md',
  'ember-md',
  'grove-md',
  'ocean-md',
  't3-chat-md',
  't3-code-md',
]);

const ALL_PALETTES = Object.freeze([
  'host',
  'obsidian',
  'warm',
  'claude',
  ...MD_PALETTES,
]);

const VALID_TARGET_PALETTES = new Set(ALL_PALETTES.filter((p) => p !== 'claude'));

function normalizeWindowPaletteKey(rawKey) {
  if (typeof rawKey !== 'string') return '';
  const k = rawKey.trim();
  if (!k || k.length > 128 || k === '__proto__' || k === 'constructor' || k === 'prototype') return '';
  return k;
}

function normalizeWindowPalettes(raw, strict = false) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return strict ? null : {};
  const out = {};
  for (const [rawK, rawV] of Object.entries(raw)) {
    const k = normalizeWindowPaletteKey(rawK);
    if (!k) {
      if (strict) return null;
      continue;
    }
    if (typeof rawV !== 'string') {
      if (strict) return null;
      continue;
    }
    const v = rawV === 'claude' ? 'warm' : rawV;
    if (!VALID_TARGET_PALETTES.has(v)) {
      if (strict) return null;
      continue;
    }
    out[k] = v;
  }
  return out;
}

function applyWindowPaletteUpdate(currentWindowPalettes, envKey, value) {
  const k = normalizeWindowPaletteKey(envKey);
  if (!k) return null;
  const next = normalizeWindowPalettes(currentWindowPalettes, false) || {};
  if (value === 'follow' || value === null || value === undefined || value === '') {
    delete next[k];
    return next;
  }
  if (typeof value !== 'string') return null;
  const v = value === 'claude' ? 'warm' : value;
  if (!VALID_TARGET_PALETTES.has(v)) return null;
  next[k] = v;
  return next;
}

function applyWatchSettingPayload(parsed, { readConfig, updateConfigBatch, updateConfigSetting, onWrite, log } = {}) {
  if (!parsed || typeof parsed !== 'object') return false;
  if (typeof onWrite === 'function') onWrite();
  if (parsed.action === 'patch-batch' && parsed.entries && typeof parsed.entries === 'object') {
    if (updateConfigBatch(parsed.entries)) {
      log?.(`[⚙] 批量设置已保存: ${Object.keys(parsed.entries).join(', ')}`);
      return true;
    }
    return false;
  }
  if (parsed.key === 'windowPalette' && typeof parsed.envKey === 'string') {
    const nextMap = applyWindowPaletteUpdate(readConfig()?.windowPalettes, parsed.envKey, parsed.value);
    if (nextMap && updateConfigBatch({ windowPalettes: nextMap })) {
      log?.(`[⚙] 窗口主题已保存: ${parsed.envKey} = ${JSON.stringify(parsed.value)}`);
      return true;
    }
    return false;
  }
  if (updateConfigSetting(parsed.key, parsed.value)) {
    log?.(`[⚙] 设置已保存: ${parsed.key} = ${JSON.stringify(parsed.value)}`);
    return true;
  }
  return false;
}

module.exports = {
  MD_PALETTES,
  ALL_PALETTES,
  normalizeWindowPaletteKey,
  normalizeWindowPalettes,
  applyWindowPaletteUpdate,
  applyWatchSettingPayload,
};
