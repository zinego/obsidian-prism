// Obsidian Prism -md Palettes, Markdown Rules, and Compact UI Typography Builder (Ch1 runtime module)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.__agPrismMdPalettesCss = factory();
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const MD_PALETTES = {
    'iris-md': {
      dark: { p0: 'oklch(.226 .031 293.74)', p1: '#272139', p4: '#383443', p6: '#4d4366', p7: '#362d51', p9: '#9690a1', pc: '#9d7df2', m1: '#DDD6FE', m2: '#C4B5FD', m3: '#A78BFA' },
      light: { p0: '#f8f7f9', p1: '#edeaf4', p4: '#f0eff2', p6: '#d6d1de', p9: '#726874', pc: '#7253b9', m1: '#4C1D95', m2: '#5B21B6', m3: '#7253B9' },
    },
    'ember-md': {
      dark: { p0: '#291e1a', p1: '#39281f', p4: '#433835', p6: '#664c3f', p7: '#513728', p9: '#a59996', pc: '#f09a64', m1: '#FED7AA', m2: '#FDBA74', m3: '#FB923C' },
      light: { p0: '#f9f7f5', p1: '#f3eae5', p4: '#f1efee', p6: '#ddd2ce', p9: '#74686f', pc: '#ae552a', m1: '#7C2D12', m2: '#9A3412', m3: '#AE552A' },
    },
    'grove-md': {
      dark: { p0: '#1b2821', p1: '#21362b', p4: '#36413c', p6: '#415f4f', p7: '#2a4b39', p9: '#9da5a2', pc: '#69d69a', m1: '#BBF7D0', m2: '#86EFAC', m3: '#4ADE80' },
      light: { p0: '#f3f7f4', p1: '#e2ede7', p4: '#ecefed', p6: '#cbd5d1', p9: '#6e696f', pc: '#1b7d50', m1: '#14532D', m2: '#166534', m3: '#1B7D50' },
    },
    'ocean-md': {
      dark: { p0: '#17212b', p1: '#1e2d3b', p4: '#333b45', p6: '#405567', p7: '#293f52', p9: '#969ca6', pc: '#70b9ee', m1: '#BAE6FD', m2: '#7DD3FC', m3: '#60A5FA' },
      light: { p0: '#f5f7f8', p1: '#e4ecf2', p4: '#edeff1', p6: '#cdd4dc', p9: '#6f6873', pc: '#2672af', m1: '#12406A', m2: '#1B5688', m3: '#2672AF' },
    },
    't3-chat-md': {
      dark: { p0: '#1f1a24', p1: '#171018', p4: '#2c2631', p6: '#27242c', p7: '#362d3d', p9: '#e7d0dd', pc: '#a3004c', pf: '#f9f8fb', pg: '#fbd0e8', ph: '#9d174d', pi: '#f59e0b', m1: '#FBCFE8', m2: '#F9A8D4', m3: '#F472B6' },
      light: { p0: '#fdf7fd', p1: '#f2e1f4', p4: '#fdfafd', p6: '#eee1ed', p7: '#f1c4e6', p9: '#8d1255', pc: '#db2777', pf: '#501854', pg: '#fff', ph: '#f7086c', pi: '#f59e0b', m1: '#831843', m2: '#9D174D', m3: '#BE185D', mm: '#DB2777' },
    },
    't3-code-md': {
      dark: { p0: '#000', p1: '#000', p4: '#111', p6: '#ffffff14', p7: '#ffffff08', p9: '#a3a3a3', pc: 'oklch(57.1% .21 264)', pf: '#fff', ph: '#fb414a', bb: '#1e1e1e', m1: '#BFDBFE', m2: '#93C5FD', m3: '#60A5FA' },
      light: { m1: '#1E3A8A', m2: '#1E40AF', m3: '#1D4ED8', mm: '#2563EB' },
    },
  };

  function build() {
    const S = 'html[data-ag-cs-style]', S1 = S + ':not(#_)', P = S + '[data-ag-cs-palette$="-md"]:not(#_)';
    const N = P + ':not([data-ag-cs-theme="light"])', L = P + '[data-ag-cs-theme="light"]';
    const NL = P + ':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])', LL = NL + '[data-ag-cs-theme="light"]';
    const I = '!important', K = '--ag-prism-md-', vr = (k) => `var(${K}${k})`;
    const bodyFt = `--font-sans:'Recursive Sans Linear Static','PingFang SC','Hiragino Sans GB',-apple-system,BlinkMacSystemFont,system-ui,sans-serif${I};--font-mono:${vr('mf')}${I};--editor-font-family:${vr('mf')}${I}`;
    const ft = `${K}mf:'Recursive Mono Linear Static','PingFang SC','Sarasa Fixed SC',ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,monospace;--ag-cs-mono-stack:${vr('mf')}${I};${bodyFt}`;
    const M = `${P} :is([data-markdown-root],[data-testid="planner-response-text"],[data-testid="agent-response"],[data-testid="artifact-view"],pre .bleed-contain)`;
    const pills = '[data-testid="entity-pill"],[data-testid="resource-link"],.inline-pill';
    const cp = ':is([data-lexical-editor="true"],[data-testid="agent-input-box"],[data-testid="user-message-content"],.agy-user-bubble) :is(.inline-pill,[data-testid="quote-scope-pill"],[data-testid="entity-pill"])';
    const nb = ':not([data-ag-prism-bubble-style="prism"]):not([data-ag-prism-bubble-style="aura"])', ub = ':is([data-testid="user-message-bubble"],.agy-user-bubble)';
    const sharedBoth = [
      `--max-conversation-width:60rem${I}`,
      `--glass:var(--ag-cs-popover-bg,var(--card))${I}`,
      `--glass-border:var(--card-border)${I}`,
      `--home-glow:transparent${I}`,
      `--glass-highlight:var(--ag-cs-specular)${I}`,
      `--glass-shadow:var(--_gs)${I}`,
      `--nux-chip-shadow:var(--_cp)${I}`,
      `--onyx-frame:var(--sidebar)${I}`,
      `--onyx-well:var(--content)${I}`,
      `--onyx-raised:var(--card)${I}`,
      `--onyx-selected:var(--_ss)${I}`,
      `--onyx-key:var(--ag-cs-tonal-3)${I}`,
      `--shell-canvas:var(--sidebar)${I}`,
      `--card-edge:var(--card-border)${I}`,
      `--fg-cursor:var(--primary)${I}`,
      `--focus-ring-color:color-mix(in srgb,var(--primary) 42%,transparent)${I}`,
      `--nux-focus-ring:color-mix(in srgb,var(--primary) 52%,transparent)${I}`,
      `--focus-ring-offset-color:var(--background)${I}`,
      `--bg-selection:color-mix(in srgb,var(--primary) 24%,transparent)${I}`,
      `--link:var(${K}ml,${vr('m3')})${I}`,
    ].join(';');
    const sharedHtml = [
      `--rt-color-dark:var(--ag-cs-tonal-4)${I}`,
      `--rt-color-white:var(--foreground)${I}`,
      `--rt-color-info:#4285F4${I}`,
      `--rt-color-success:#34A853${I}`,
      `--rt-color-warning:#FBBC04${I}`,
      `--rt-color-error:#EA4335${I}`,
      `--_cv:var(--content)`,
      `--ag-cs-sidebar:var(--sidebar)`,
      `--_tb:color-mix(in srgb,var(--foreground) 3.4%,var(--card))`,
      `--_td:color-mix(in srgb,var(--foreground) 9.5%,transparent)`,
      `--_pd:var(--card-border)`,
      `--ag-cs-border-1:var(--border)`,
      `--ag-cs-border-2:var(--card-border)`,
      `--ag-cs-hover-wash:var(--_sv)`,
      `--_aw:color-mix(in srgb,var(--foreground) 9.5%,transparent)`,
      `--_fr:color-mix(in srgb,var(--primary) 38%,transparent)`,
      `--_fh:color-mix(in srgb,var(--primary) 14%,transparent)`,
      `--ag-cs-accent:var(--primary)`,
      `--_di:var(--primary)`,
      `--_he:color-mix(in srgb,var(--foreground) 5.5%,transparent)`,
      `--_tg:var(--foreground)`,
      `--_tc:var(--background)`,
      `--_s8:color-mix(in srgb,var(--foreground) 16%,transparent)`,
      `--_s9:color-mix(in srgb,var(--foreground) 30%,transparent)`,
      `--ag-cs-ripple-ink:var(--muted-foreground)`,
      `--ag-cs-ripple-wave:var(--primary)`,
      `--vscode-editor-background:var(--content)${I}`,
      `--vscode-editorGutter-background:var(--content)${I}`,
      `--vscode-sideBar-background:var(--sidebar)${I}`,
      `--vscode-panel-background:var(--background)${I}`,
      `--vscode-titleBar-activeBackground:var(--sidebar)${I}`,
      `--vscode-button-background:var(--primary)${I}`,
      `--vscode-textLink-foreground:var(--link)${I}`,
      `--editor-diff-inserted-line-background:var(--_al)${I}`,
      `--editor-diff-inserted-text-background:var(--_aw2)${I}`,
      `--editor-diff-removed-line-background:var(--_dl)${I}`,
      `--editor-diff-removed-text-background:var(--_dw2)${I}`,
      `--vscode-diffEditor-insertedLineBackground:var(--_al)${I}`,
      `--vscode-diffEditor-insertedTextBackground:var(--_aw2)${I}`,
      `--vscode-diffEditor-removedLineBackground:var(--_dl)${I}`,
      `--vscode-diffEditor-removedTextBackground:var(--_dw2)${I}`,
      `--vscode-diffEditor-diagonalFill:#94a3b81a${I}`,
      `--sash-line:var(--ag-cs-border-1)${I}`,
      `--sash-glow:color-mix(in srgb,var(--primary) 42%,transparent)${I}`,
      `--sdk-color-surface:var(--ag-cs-tonal-2)${I}`,
      `--sdk-color-canvas:var(--ag-cs-tonal-0)${I}`,
      `--sdk-toolbar-bg:var(--ag-cs-tonal-2)${I}`,
      `--sdk-sidebar-bg:var(--sidebar,var(--ag-cs-tonal-1))${I}`,
      `--sdk-primary:var(--primary)${I}`,
      `--sdk-border:var(--ag-cs-border-1)${I}`,
    ].join(';');
    const nlHost = `--background:${vr('p0')}${I};--content:${vr('p0')}${I};--shell:${vr('p0')}${I};--body-background:${vr('p0')}${I};--sidebar:${vr('p1')}${I};--sidebar-muted:color-mix(in srgb,var(--foreground) 5%,#0000)${I};--sidebar-secondary:color-mix(in srgb,var(--foreground) 8%,#0000)${I};--card:${vr('p4')}${I};--card-border:${vr('p6')}${I};--border:${vr('p6')}${I};--secondary:var(${K}p7,${vr('p1')})${I};--muted:var(${K}p7,${vr('p1')})${I};--muted-foreground:${vr('p9')}${I};--secondary-foreground:${vr('p9')}${I};--placeholder:${vr('p9')}${I};--primary:${vr('pc')}${I};--warning:var(${K}pi,#f39a1c)${I}`;
    const nlHtml = `${nlHost};--ag-cs-tonal-0:${vr('p1')};--ag-cs-tonal-1:${vr('p0')};--ag-cs-tonal-2:${vr('p4')};--ag-cs-tonal-3:color-mix(in srgb,${vr('p4')} 92%,var(--foreground));--ag-cs-tonal-4:color-mix(in srgb,${vr('p4')} 86%,var(--foreground));--_cg:${vr('p4')};--ag-cs-panel-bg:${vr('p4')};--ag-cs-popover-bg:var(--ag-cs-tonal-3);--ag-cs-pill-bg:var(${K}p7,${vr('p1')});--ag-cs-menu-bg:${vr('p4')};--ag-cs-menu-bg-l:${vr('p4')};--ag-cs-bubble:var(${K}bb,color-mix(in srgb,${vr('pc')} 14%,${vr('p0')}));--_cw:color-mix(in srgb,${vr('p4')} 72%,${vr('p0')})`;
    const llHost = `--foreground:var(${K}pf,#201722)${I};--primary-foreground:var(${K}pg,#fff6ff)${I};--error:var(${K}ph,#ef343b)${I};--success:#059669${I};--scrim:#0f172a5c${I}`;
    const r = [
      `${S1}{--app-font-scale:1${I}}`,
      `${S1}>body{font-size:12px${I};line-height:17px${I}}`,
      `${S1} :is([data-testid="overview-panel"],[data-testid^="overview-panel-row-"],[data-testid="subagent-node"],[data-testid="artifact-row"],[data-testid="side-question-panel"],[data-testid="permissions-menu"],[data-peek-surface],.floating-comment-card,.agy-toast,.toast-root,.compact-tooltip,.reactTooltipComponenttooltip){font-size:12px${I};line-height:17px${I}}`,
      `${S1} .agy-selection-pill{font-size:12px${I};line-height:16px${I};font-weight:500${I}}`,
      `${S1} [data-hover-card-popup]{font-size:12px${I};line-height:16px${I}}`,
      `${S1} :is([data-testid="overview-panel"]>div:first-child span,.agy-fastpick [role="option"] :is(.text-muted-foreground,.text-sm),[data-testid="fastpick"] [role="option"] :is(.text-muted-foreground,.text-sm)){font-size:11px${I};line-height:16px${I}}`,
      `${S1} :is(.agy-user-bubble,[data-testid="user-message-content"]){font-size:14px${I};line-height:1.65${I}}`,
      `${S1} :is([data-lexical-editor="true"],[data-testid="agent-input-box"] [data-lexical-editor="true"] p,[data-testid="agent-input-box"] p:not([data-ag-cs-placeholder]):not([data-lexical-placeholder="true"])){font-size:14px${I};line-height:22px${I}}`,
      `${S1} .surface-composer-card p[data-ag-cs-placeholder]::before{line-height:22px${I}}`,
      `${S1} .surface-composer:not(.agy-floating-composer-pill)>.surface-composer-card{padding:12px 12px 10px${I};gap:8px${I}}`,
      `${S1} .surface-composer-card :is([data-lexical-editor="true"],p[data-ag-cs-placeholder]){padding-inline:8px${I}}`,
      `${S1} [data-testid="subagent-tab-open-full-view"]{font-size:12px${I}}`,
      `${S1} :is([data-testid="worked-for-collapsible"],[data-testid="thinking-collapsible-trigger"],[data-testid="tool-group-collapsible"],[data-testid="step-plan-chip"]){font-size:12px${I};line-height:18px${I};font-weight:500${I}}`,
      `${S1} :is([data-testid="tool-group-collapsible"],[data-testid="worked-for-collapsible"])+div{--text-base:12px;font-size:12px${I};line-height:18px${I}}`,
      `${S1} :is([data-testid="model-selector-trigger"],[data-testid="permissions-selector-trigger"],[data-testid="input-box-bottom-toolbar"] button,[data-testid="location-selector-trigger"],[data-testid="project-selector-trigger"],[data-testid="branch-pill-trigger"]){font-size:12px${I};font-weight:500${I}}`,
      `${S1} :is(.ag-cs-sb-more-btn,.proceed-button){font-size:12px${I}}`,
      `${S1} ${cp}{font-size:12.5px${I};line-height:17px${I};padding:1px 6px${I};vertical-align:baseline${I}}`,
      `${S1} ${cp} .-translate-y-px{transform:none${I};vertical-align:baseline${I}}`,
      `${S1} ${cp} svg{width:13px${I};height:13px${I};vertical-align:-2px${I}}`,
      `${S1} .agy-overlay:not([data-hover-card-popup]):not([data-testid="model-selector-panel"]):not([data-ag-cs-model-overlay="1"]):not([data-testid="permissions-menu"]) :is(.agy-overlay-item,[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"],button:not(.ces-knob):not([data-testid^="permissions-"])):not(.ag-cs-ctx-item):not(.ag-cs-diff-ctx-item):not([data-ces-orch-row="1"]):not([data-testid="orchestrator-picker-row"]){font-size:12px${I};line-height:17px${I};min-height:28px${I}}`,
      `${S1} :is(.xterm,.xterm-rows){font-family:var(--ag-cs-mono-stack)${I}}`,
      `${S1} :is(#ag-live-metrics-pill,#ag-live-metrics-tooltip){display:none${I}}`,
      `${S1} .agy-overlay[data-ag-cs-model-overlay="1"]{padding:8px${I}}`,
      `${S1} [data-testid="model-selector-panel"]>div:first-child{padding-top:2px}`,
      `${S1} :is([data-testid="model-selector-trigger"]>span:not([data-testid="model-selector-icon"]):not(.ag-pp-mini-keycap),[data-testid="permissions-selector-trigger"]>span,[data-testid="model-selector-panel"] :is(.truncate,[role="menuitem"] span,[data-ces-orch-row="1"] span,[data-testid="model-selector-effort-group"],[data-testid="model-selector-effort-group"] span),.agy-overlay .truncate){overflow-x:clip${I};overflow-y:visible${I}}`,
      `${P},${P}>body{${sharedBoth}}`,
      `${P}>body:not([data-has-browser-hole="true"]){background:var(--body-background,var(--background))${I};color:var(--foreground)${I}}`,
      `${P}{${sharedHtml};${ft};${K}pc-bg:#ffffff14;${K}pc-fg:#f472b6;${K}pc-bd:#ffffff24;${K}pk-bg:#222;${K}pk-fg:#fff;${K}pk-bd:#555;${K}pk-sh:0 1.5px 0 #000;${K}pq-bg:#ffffff0a;${K}pt-bg:#ffffff0f;${K}pt-bd:#ffffff29;${K}q0:#ffffff24;${K}pp-bd:#ffffff1a;${K}pf-c:#38bdf8;${K}pf-h:#38bdf824}`,
      `${P}>body{${bodyFt}}`,
      `${L},${P}>body:is(.theme-light,.light-theme,.light){color-scheme:light${I}}`,
      `${L}{${K}pc-bg:#0000000b;${K}pc-fg:#be185d;${K}pc-bd:#00000017;${K}pk-bg:#fff;${K}pk-fg:#18181b;${K}pk-bd:#d4d4d8;${K}pk-sh:0 1.5px 0 #d4d4d8;${K}pq-bg:#00000006;${K}pt-bg:#0000000b;${K}pt-bd:#00000024;${K}q0:#0000001f;${K}pp-bd:#00000017;${K}pf-c:#0284c7;${K}pf-h:#0284c717;--_cx:0 1px 3px #0F172A0F,0 10px 26px -6px #0F172A1A,0 0 0 1px #0F172A12}`,
      `${NL}{${nlHtml}}`,
      `${NL}>body{${nlHost}}`,
      `${N}{--_cx:0 1px 2px #00000070,0 10px 28px -6px #00000080}`,
      `${N},${P}>body:not(.theme-light,.light-theme,.light){color-scheme:dark${I};--foreground:var(${K}pf,#fff6ff)${I};--primary-foreground:var(${K}pg,#201722)${I};--error:var(${K}ph,#f23b3b)${I};--success:#50A37B${I};--scrim:#09090bbd${I}}`,
      `${LL}{${llHost};--_sh:linear-gradient(176deg,#FFFFFFF5,color-mix(in srgb,var(--primary) 5%,var(--card)));--_fs:color-mix(in srgb,var(--primary) 14%,#0000);--_sb:linear-gradient(color-mix(in srgb,var(--primary) 82%,#FFF),var(--primary));--_sg:0 0 6px color-mix(in srgb,var(--primary) 40%,#0000);--ag-cs-thought-rule:color-mix(in srgb,var(--primary) 42%,#0000);--_cb:var(--primary);--_cs:0 0 8px color-mix(in srgb,var(--primary) 65%,#0000);--_na:var(--primary);--_nd:color-mix(in srgb,var(--primary) 38%,var(--muted-foreground));--_ng:0 0 0 2px color-mix(in srgb,var(--primary) 20%,#0000),0 0 8px color-mix(in srgb,var(--primary) 42%,#0000);--_s1:color-mix(in srgb,var(--primary) 46%,#0000);--_s2:color-mix(in srgb,var(--primary) 18%,#0000);--_s3:color-mix(in srgb,var(--primary) 6%,#0000);--ag-cs-run-star:var(--primary);--_rs:0 0 6px color-mix(in srgb,var(--primary) 60%,#0000);--ag-cs-run-wash:linear-gradient(90deg,color-mix(in srgb,var(--primary) 8%,#0000),color-mix(in srgb,var(--primary) 3%,#0000) 55%,#0000);--ag-cs-surface-sh:0 1px 3px #0000000F,0 10px 26px -6px #00000018,0 0 0 1px var(--border)}`,
      `${NL}>body:is(.theme-light,.light-theme,.light){${llHost}}`,
      `${LL} .agy-composer-footer>div:nth-child(1)>button[aria-haspopup="menu"]{background:var(--ag-cs-pill-bg)${I};border-color:var(--_pd)${I};color:var(--secondary-foreground)${I}}`,
      `${LL} :is(.ag-cs-home-panel,[data-testid="step-plan"]){background-image:radial-gradient(108% 52px at 50% 0,color-mix(in srgb,var(--primary) 6%,#0000),#0000 74%),var(--_fl)${I};border-color:var(--card-border)${I}}`,
      `${LL} [data-testid="model-selector-panel"] [data-testid="orchestrator-effort-bar"]{background:color-mix(in srgb,var(--primary) 5%,var(--card))${I};box-shadow:inset 0 0 0 1px var(--card-border)${I}}`,
      `${LL} :is(.ag-cs-orch-value,.ces-ag-effort-row[data-ag-orch-p] .ces-ag-effort-value){background:none${I};-webkit-text-fill-color:var(--primary)${I};color:var(--primary)${I}}`,
      `${P} [data-testid="model-selector-trigger"],${P} [data-testid="model-selector-trigger"]>span:not([data-testid="model-selector-icon"]):not(.ag-pp-mini-keycap){line-height:20px${I}}`,
      `${P} :is([data-testid="model-selector-panel"],.agy-overlay,[role="menu"],[role="listbox"]) :is(.truncate,[role="menuitem"] span,[data-ces-orch-row="1"] span){line-height:1.55${I}}`,
      `${P}[data-ag-cs-sidebar-compact="on"] [data-testid="conversation-row-sidebar"] .truncate{line-height:19px${I}}`,
      `${NL}${nb} ${ub}{border-radius:13px 13px 4px 13px${I};padding:8px 14px${I};background-color:color-mix(in srgb,var(--primary) 7%,var(--background))${I};background-image:none${I};border:1px solid color-mix(in srgb,var(--primary) 38%,transparent)${I};box-shadow:none${I}}`,
      `${NL}${nb} .agy-user-bubble-frame{border-radius:13px 13px 4px 13px${I}}`,
      `${LL}${nb} ${ub}{background-color:color-mix(in srgb,var(--primary) 4.5%,var(--background))${I};background-image:none${I};border-color:color-mix(in srgb,var(--primary) 36%,transparent)${I};box-shadow:none${I}}`,
      `${P} [data-testid="overview-panel-host"]>div{${K}opr:max(var(--overview-panel-reserve,0px),var(--overview-panel-gutter-reserve,0px))}`,
      `${P} [data-testid="conversation-view"]{--overview-panel-reserve:${vr('opr')}${I};--overview-panel-gutter-reserve:0px${I}}`,
      `${M} :is(strong,b,h5,h6){font-weight:600${I}}`,
      `${M} :is(h3,h4){font-weight:650${I}}`,
      `${M} h1{font-size:1.6em${I};font-weight:750${I};line-height:1.28${I};margin:1.25em 0 .55em${I};color:${vr('m1')}${I}}`,
      `${M} h2{font-size:1.32em${I};font-weight:700${I};line-height:1.32${I};margin:1.25em 0 .45em${I};color:${vr('m2')}${I}}`,
      `${M} h3{font-size:1.14em${I};line-height:1.38${I};margin:1.05em 0 .35em${I};color:${vr('m3')}${I}}`,
      `${M} h4{font-size:1.02em${I};margin:.85em 0 .25em${I};color:color-mix(in srgb,var(--foreground) 85%,${vr('m3')})${I}}`,
      `${M} :is(h5,h6){font-size:.9em${I};margin:.7em 0 .2em${I};color:var(--secondary-foreground)${I}}`,
      `${M} :not(pre,a,button,${pills})>code{padding:2px 5px${I};margin:0 1px${I};border-radius:5px${I};font-size:.87em${I};font-weight:500${I};background:${vr('pc-bg')}${I};color:${vr('pc-fg')}${I};border:1px solid ${vr('pc-bd')}${I}}`,
      `${M} :is(${pills}){background:0 0${I};border:0${I};box-shadow:none${I};padding:0 2px${I};border-radius:4px${I};gap:3px${I};font-size:.93em${I};font-weight:500${I};line-height:1.4${I};vertical-align:baseline${I};color:${vr('pf-c')}${I};text-decoration:none${I}}`,
      `${M} :is(${pills}):hover{background:${vr('pf-h')}${I};text-decoration:underline${I};text-underline-offset:2px}`,
      `${M} :is(${pills}) svg{width:.92em${I};height:.92em${I}}`,
      `${M} a:not(.inline-pill,[data-testid="entity-pill"],[data-testid="resource-link"]){text-decoration-color:color-mix(in srgb,currentColor 42%,transparent)${I};text-underline-offset:3px}`,
      `${M} a:not(.inline-pill,[data-testid="entity-pill"],[data-testid="resource-link"]):hover{text-decoration-color:currentColor${I}}`,
      `${M} kbd{display:inline-block;padding:.1em .42em;font-size:.82em;font-weight:600;line-height:1.25;border-radius:5px;background:${vr('pk-bg')};color:${vr('pk-fg')};border:1px solid ${vr('pk-bd')};box-shadow:${vr('pk-sh')}}`,
      `${M} blockquote{margin:.85em 0${I};padding:.55em .95em${I};border-radius:0 6px 6px 0${I};border-left:3px solid var(${K}mq,${vr('m3')})${I};background:${vr('pq-bg')}${I}}`,
      `${M} blockquote::before{display:none${I}}`,
      `${M} blockquote blockquote{background:0 0${I};opacity:.88;margin-top:.5em}`,
      `${M} blockquote p:last-child{margin-bottom:0${I}}`,
      `${M} :is(ul,ol)>li::marker{color:var(${K}mm,${vr('m3')})${I};font-weight:600}`,
      `${M} .md-table-host>.md-table-scroll{border:0${I};border-radius:0${I};background:0 0${I};box-shadow:none${I}}`,
      `${M} :is(.agy-md-table.md-table-frame,table:not(.md-table-el)){border:1px solid ${vr('q0')}${I};border-radius:8px${I};overflow:hidden}`,
      `${M} table:not(.md-table-el){margin:.75em 0${I}}`,
      `${M} table{width:100%;font-size:.92em}`,
      `${M} :is(th,td):not(:last-child){border-right:1px solid ${vr('pp-bd')}${I}}`,
      `${M} thead th{font-weight:600${I};background:${vr('pt-bg')}${I};border-bottom:1.5px solid ${vr('pt-bd')}${I};padding:.55rem .85rem${I}}`,
      `${M} tbody td{padding:.5rem .85rem${I};line-height:1.55}`,
      `${M} tbody tr:not(:last-child) td{border-bottom:1px solid ${vr('pp-bd')}${I}}`,
    ];
    for (const [name, modes] of Object.entries(MD_PALETTES)) {
      const b = `${S}[data-ag-cs-palette="${name}"]`;
      const fmt = (map) => Object.entries(map).map(([k, v]) => `${K}${k}:${v}`).join(';');
      if (modes.dark) r.push(`${b}:not([data-ag-cs-theme="light"]){${fmt(modes.dark)}}`);
      if (modes.light) r.push(`${b}[data-ag-cs-theme="light"]{${fmt(modes.light)}}`);
    }
    return r.join('');
  }

  return { build };
});
