// Obsidian Prism -md Palettes, Markdown Rules, and Compact UI Typography Builder (Ch1 runtime module)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.__agPrismMdPalettesCss = factory();
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const MD_KEYS = ['p0', 'p1', 'p4', 'p6', 'p7', 'p9', 'pc', 'm1', 'm2', 'm3', 'pf', 'pg', 'ph', 'pi', 'mm'];
  const MD_PALS = [
    'iris-md|oklch(.226 .031 293.74)|#272139|#383443|#4d4366|#362d51|#9690a1|#9d7df2|#DDD6FE|#C4B5FD|#A78BFA||||||#f8f7f9|#edeaf4|#f0eff2|#d6d1de|#726874|#7253b9|#4C1D95|#5B21B6|#7253B9',
    'ember-md|#291e1a|#39281f|#433835|#664c3f|#513728|#a59996|#f09a64|#FED7AA|#FDBA74|#FB923C||||||#f9f7f5|#f3eae5|#f1efee|#ddd2ce|#74686f|#ae552a|#7C2D12|#9A3412|#AE552A',
    'grove-md|#1b2821|#21362b|#36413c|#415f4f|#2a4b39|#9da5a2|#69d69a|#BBF7D0|#86EFAC|#4ADE80||||||#f3f7f4|#e2ede7|#ecefed|#cbd5d1|#6e696f|#1b7d50|#14532D|#166534|#1B7D50',
    'ocean-md|#17212b|#1e2d3b|#333b45|#405567|#293f52|#969ca6|#70b9ee|#BAE6FD|#7DD3FC|#60A5FA||||||#f5f7f8|#e4ecf2|#edeff1|#cdd4dc|#6f6873|#2672af|#12406A|#1B5688|#2672AF',
    't3-chat-md|#1f1a24|#171018|#2c2631|#27242c|#362d3d|#e7d0dd|#a3004c|#FBCFE8|#F9A8D4|#F472B6|#f9f8fb|#fbd0e8|#9d174d|#f59e0b||#fdf7fd|#f2e1f4|#fdfafd|#eee1ed|#8d1255|#db2777|#831843|#9D174D|#BE185D|#501854|#fff|#f7086c|#f59e0b|#f1c4e6|#DB2777',
    't3-code-md|#000|#000|#111|#ffffff14|#ffffff08|#a3a3a3|oklch(57.1% .21 264)|#BFDBFE|#93C5FD|#60A5FA|#fff||#fb414a|||||||||#1E3A8A|#1E40AF|#1D4ED8||||||#2563EB',
  ];

  function build() {
    const S = 'html[data-ag-cs-style]', P = S + '[data-ag-cs-palette$="-md"]';
    const N = P + ':not([data-ag-cs-theme="light"])', L = P + '[data-ag-cs-theme="light"]';
    const NL = P + ':not([data-ag-cs-palette="t3-code-md"][data-ag-cs-theme="light"])';
    const I = '!important', K = '--ag-prism-md-', vr = (k) => `var(${K}${k})`;
    const mf = `${K}mf:'Recursive Mono Linear Static','PingFang SC','Sarasa Fixed SC',ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,monospace;--ag-cs-mono-stack:${vr('mf')}${I};--font-mono:${vr('mf')}${I};--editor-font-family:${vr('mf')}${I}`;
    const ft = `--font-sans:'Recursive Sans Linear Static','PingFang SC','Hiragino Sans GB',-apple-system,BlinkMacSystemFont,system-ui,sans-serif${I};${mf}`;
    const M = `${P} :is([data-markdown-root],[data-testid="planner-response-text"],[data-testid="agent-response"],[data-testid="artifact-view"],pre .bleed-contain)`;
    const pills = '[data-testid="entity-pill"],[data-testid="resource-link"],.inline-pill';
    const r = [
      `${S}{--app-font-scale:1${I}}`,
      `${S}>body{font-size:12px${I};line-height:17px${I}}`,
      `${S} :is([data-testid="overview-panel"],[data-testid^="overview-panel-row-"],[data-testid="subagent-node"],[data-testid="artifact-row"],[data-testid="side-question-panel"],[data-testid="permissions-menu"],[data-peek-surface],.floating-comment-card,.agy-toast,.toast-root,.compact-tooltip,.reactTooltipComponenttooltip){font-size:12px${I};line-height:17px${I}}`,
      `${S} .agy-selection-pill{font-size:12px${I};line-height:16px${I};font-weight:500${I}}`,
      `${S} [data-hover-card-popup]{font-size:12px${I};line-height:16px${I}}`,
      `${S} :is([data-testid="overview-panel"]>div:first-child span,.agy-fastpick [role="option"] :is(.text-muted-foreground,.text-sm),[data-testid="fastpick"] [role="option"] :is(.text-muted-foreground,.text-sm)){font-size:11px${I};line-height:16px${I}}`,
      `${P},${P}>body{--max-conversation-width:60rem${I};--glass:var(--ag-cs-popover-bg,var(--card))${I};--glass-border:var(--card-border)${I};--home-glow:transparent${I};--glass-highlight:var(--ag-cs-specular)${I};--glass-shadow:var(--_gs)${I};--nux-chip-shadow:var(--_cp)${I};--onyx-frame:var(--border)${I};--onyx-border:var(--border)${I};--onyx-chip:var(--secondary)${I};--onyx-chip-hover:var(--ag-cs-tonal-4)${I};--onyx-key:var(--ag-cs-tonal-3)${I};--ag-cs-sidebar:var(--sidebar)${I};--_cv:var(--content)${I}}`,
      `${P}:not(#_)>body:not([data-has-browser-hole="true"]){background:var(--body-background,var(--background))${I};color:var(--foreground)${I}}`,
      `${P}:not(#_){${ft};--link:var(${K}ml,${vr('m3')})${I};${K}pc-bg:#ffffff14;${K}pc-fg:#f472b6;${K}pc-bd:#ffffff24;${K}pk-bg:#222;${K}pk-fg:#fff;${K}pk-bd:#555;${K}pk-sh:0 1.5px 0 #000;${K}pq-bg:#ffffff0a;${K}pt-bg:#ffffff0f;${K}pt-bd:#ffffff29;${K}q0:#ffffff24;${K}pp-bd:#ffffff1a;${K}pf-c:#38bdf8;${K}pf-h:#38bdf824}`,
      `${P}:not(#_)>body{${ft}}`,
      `${L}:not(#_),${P}:not(#_)>body:is(.theme-light,.light-theme,.light){color-scheme:light${I};${K}pc-bg:#0000000b;${K}pc-fg:#be185d;${K}pc-bd:#00000017;${K}pk-bg:#fff;${K}pk-fg:#18181b;${K}pk-bd:#d4d4d8;${K}pk-sh:0 1.5px 0 #d4d4d8;${K}pq-bg:#00000006;${K}pt-bg:#0000000b;${K}pt-bd:#00000024;${K}q0:#0000001f;${K}pp-bd:#00000017;${K}pf-c:#0284c7;${K}pf-h:#0284c717}`,
      `${NL},${NL}>body{--background:${vr('p0')}${I};--content:${vr('p0')}${I};--shell:${vr('p0')}${I};--body-background:${vr('p0')}${I};--sidebar:${vr('p1')}${I};--sidebar-muted:color-mix(in srgb,var(--foreground) 5%,#0000)${I};--sidebar-secondary:color-mix(in srgb,var(--foreground) 8%,#0000)${I};--card:${vr('p4')}${I};--card-border:${vr('p6')}${I};--border:${vr('p6')}${I};--secondary:var(${K}p7,${vr('p1')})${I};--muted:var(${K}p7,${vr('p1')})${I};--muted-foreground:${vr('p9')}${I};--secondary-foreground:${vr('p9')}${I};--placeholder:${vr('p9')}${I};--primary:${vr('pc')}${I};--warning:var(${K}pi,#f39a1c)${I};--ag-cs-tonal-0:${vr('p1')};--ag-cs-tonal-1:${vr('p0')};--ag-cs-tonal-2:${vr('p4')};--ag-cs-tonal-3:color-mix(in srgb,${vr('p4')} 92%,var(--foreground));--ag-cs-tonal-4:color-mix(in srgb,${vr('p4')} 86%,var(--foreground));${K}cg:${vr('p4')};--ag-cs-panel-bg:${vr('p4')};--ag-cs-popover-bg:var(--ag-cs-tonal-3);--ag-cs-pill-bg:var(${K}p7,${vr('p1')});--ag-cs-menu-bg:${vr('p4')};--ag-cs-menu-bg-l:${vr('p4')};--ag-cs-bubble:color-mix(in srgb,${vr('pc')} 14%,${vr('p0')});${K}cw:color-mix(in srgb,${vr('p4')} 72%,${vr('p0')})}`,
      `${N},${P}>body:not(.theme-light,.light-theme,.light){color-scheme:dark${I};--foreground:var(${K}pf,#fff6ff)${I};--primary-foreground:var(${K}pg,#201722)${I};--error:var(${K}ph,#f23b3b)${I};--success:#50A37B${I};--scrim:#09090bbd${I}}`,
      `${L},${P}>body:is(.theme-light,.light-theme,.light){--foreground:var(${K}pf,#201722)${I};--primary-foreground:var(${K}pg,#fff6ff)${I};--error:var(${K}ph,#ef343b)${I};--success:#059669${I};--scrim:#0f172a5c${I}}`,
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
    for (const s of MD_PALS) {
      const c = s.split('|'), b = `${S}[data-ag-cs-palette="${c[0]}"]`, d = [], l = [];
      for (let i = 0; i < MD_KEYS.length; i++) {
        if (c[1 + i]) d.push(`${K}${MD_KEYS[i]}:${c[1 + i]}`);
        if (c[16 + i]) l.push(`${K}${MD_KEYS[i]}:${c[16 + i]}`);
      }
      if (c[0] === 't3-code-md') d.push('--ag-cs-bubble:#1e1e1e');
      if (d.length) r.push(`${b}:not([data-ag-cs-theme="light"]){${d.join(';')}}`);
      if (l.length) r.push(`${b}[data-ag-cs-theme="light"]{${l.join(';')}}`);
    }
    return r.join('');
  }

  return { build };
});
