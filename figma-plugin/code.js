// Aurum · Sync (Noir v0.4) — локальный плагин Figma. Делает то, что не удалось через MCP на тарифе Starter (лимит вызовов):
// переменные v0.4, починка компонентов, компоненты Noir, экраны, свотчи. Собирается из scripts/build-figma-plugin.mjs — PAYLOAD подставляется из design/tokens.json.
// Установка: Figma → Plugins → Development → Import plugin from manifest… → figma-plugin/manifest.json.
/* eslint-disable */
const PAYLOAD = {"primitives":[{"name":"brand/black","value":"#000000"},{"name":"brand/ink","value":"#0B0B0D"},{"name":"brand/red","value":"#DC2F3C"},{"name":"brand/magenta","value":"#D63BC8"},{"name":"brand/violet","value":"#8B5CF6"},{"name":"brand/white","value":"#F4F4F5"},{"name":"dark/bg0","value":"#000000"},{"name":"dark/bg1","value":"#0B0B0D"},{"name":"dark/surface1","value":"#131315"},{"name":"dark/surface2","value":"#1B1B1E"},{"name":"dark/surface3","value":"#26262A"},{"name":"dark/text","value":"#F4F4F5"},{"name":"dark/text-muted","value":"#A1A1AA"},{"name":"dark/text-subtle","value":"#8B8B94"},{"name":"dark/accent","value":"#DC2F3C"},{"name":"dark/accent-hover","value":"#F0505B"},{"name":"dark/accent-fg","value":"#FFFFFF"},{"name":"dark/accent-text","value":"#FF7B84"},{"name":"dark/beige-ink","value":"#D4D4D8"},{"name":"dark/focus","value":"#FF7B84"},{"name":"dark/danger-fg","value":"#FF7B84"},{"name":"dark/warning-fg","value":"#FFAD5C"},{"name":"dark/caution-fg","value":"#E8CF5E"},{"name":"dark/ok-fg","value":"#6CD99A"},{"name":"dark/info-fg","value":"#7CB5FF"},{"name":"dark/glass-fallback","value":"#131315"},{"name":"dark/nebula-fg","value":"#B9A3FF"},{"name":"dark/plasma-fg","value":"#F07BE0"},{"name":"dark/ember-fg","value":"#FF8A6E"},{"name":"dark/comet-fg","value":"#5BD0D8"},{"name":"dark/star-fg","value":"#8FB5FF"},{"name":"dark/ink-on-fill","value":"#0B0B0D"},{"name":"light/bg0","value":"#EDEDF0"},{"name":"light/bg1","value":"#FFFFFF"},{"name":"light/surface1","value":"#FFFFFF"},{"name":"light/surface2","value":"#F4F4F6"},{"name":"light/surface3","value":"#E7E7EB"},{"name":"light/text","value":"#111114"},{"name":"light/text-muted","value":"#5C5C66"},{"name":"light/text-subtle","value":"#6B6B75"},{"name":"light/accent","value":"#D92B38"},{"name":"light/accent-hover","value":"#C0202C"},{"name":"light/accent-fg","value":"#FFFFFF"},{"name":"light/accent-text","value":"#B01F2B"},{"name":"light/beige-ink","value":"#3F3F46"},{"name":"light/focus","value":"#D92B38"},{"name":"light/danger-fg","value":"#A81C27"},{"name":"light/warning-fg","value":"#8A4B00"},{"name":"light/caution-fg","value":"#5C4D00"},{"name":"light/ok-fg","value":"#1E6B3E"},{"name":"light/info-fg","value":"#1F5AA8"},{"name":"light/glass-fallback","value":"#FFFFFF"},{"name":"light/nebula-fg","value":"#5B3FC4"},{"name":"light/plasma-fg","value":"#9E1F92"},{"name":"light/ember-fg","value":"#B33A24"},{"name":"light/comet-fg","value":"#0A6670"},{"name":"light/star-fg","value":"#2D5BB5"},{"name":"light/ink-on-fill","value":"#0B0B0D"},{"name":"category/study","value":"#FF7B84"},{"name":"category/study-ink","value":"#A81C27"},{"name":"category/personal","value":"#6CD99A"},{"name":"category/personal-ink","value":"#1E6B3E"},{"name":"category/work","value":"#7CB5FF"},{"name":"category/work-ink","value":"#1F5AA8"},{"name":"category/projects","value":"#F07BE0"},{"name":"category/projects-ink","value":"#9E1F92"},{"name":"category/health","value":"#9BD36E"},{"name":"category/health-ink","value":"#3F6B1E"},{"name":"category/finance","value":"#5BD0D8"},{"name":"category/finance-ink","value":"#0A6670"},{"name":"category/home","value":"#FFAD5C"},{"name":"category/home-ink","value":"#8A4B00"},{"name":"category/family","value":"#B9A3FF"},{"name":"category/family-ink","value":"#5B3FC4"},{"name":"category/rest","value":"#E8CF5E"},{"name":"category/rest-ink","value":"#5C4D00"},{"name":"category/other","value":"#A1A1AA"},{"name":"category/other-ink","value":"#5C5C66"},{"name":"chart/1","value":"#E14B5A"},{"name":"chart/2","value":"#3F7FE6"},{"name":"chart/3","value":"#2FA362"},{"name":"chart/4","value":"#BF4FC8"},{"name":"chart/5","value":"#1E9AA0"},{"name":"chart/6","value":"#CC7F22"},{"name":"chart/needs","value":"#3F7FE6"},{"name":"chart/wants","value":"#BF4FC8"},{"name":"chart/savings","value":"#2FA362"},{"name":"chart/income","value":"#1E9AA0"}],"dark":[{"name":"bg/0","value":"#000000","alias":"dark/bg0","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-bg-0)"},{"name":"bg/1","value":"#0B0B0D","alias":"dark/bg1","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-bg-1)"},{"name":"surface/1","value":"#131315","alias":"dark/surface1","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-surface-1)"},{"name":"surface/2","value":"#1B1B1E","alias":"dark/surface2","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-surface-2)"},{"name":"surface/3","value":"#26262A","alias":"dark/surface3","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-surface-3)"},{"name":"border/default","value":"rgba(255, 255, 255, 0.08)","alias":null,"scopes":["STROKE_COLOR"],"css":"var(--color-border)"},{"name":"border/strong","value":"rgba(255, 255, 255, 0.16)","alias":null,"scopes":["STROKE_COLOR"],"css":"var(--color-border-strong)"},{"name":"text/primary","value":"#F4F4F5","alias":"dark/text","scopes":["TEXT_FILL"],"css":"var(--color-text)"},{"name":"text/muted","value":"#A1A1AA","alias":"dark/text-muted","scopes":["TEXT_FILL"],"css":"var(--color-text-muted)"},{"name":"text/subtle","value":"#8B8B94","alias":"dark/text-subtle","scopes":["TEXT_FILL"],"css":"var(--color-text-subtle)"},{"name":"accent/default","value":"#DC2F3C","alias":"dark/accent","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-accent)"},{"name":"accent/hover","value":"#F0505B","alias":"dark/accent-hover","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-accent-hover)"},{"name":"accent/fg","value":"#FFFFFF","alias":"dark/accent-fg","scopes":["TEXT_FILL"],"css":"var(--color-accent-fg)"},{"name":"accent/soft","value":"rgba(220, 47, 60, 0.16)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-accent-soft)"},{"name":"accent/text","value":"#FF7B84","alias":"dark/accent-text","scopes":["TEXT_FILL"],"css":"var(--color-accent-text)"},{"name":"beige/ink","value":"#D4D4D8","alias":"dark/beige-ink","scopes":["TEXT_FILL"],"css":"var(--color-beige-ink)"},{"name":"ink/on-fill","value":"#0B0B0D","alias":"dark/ink-on-fill","scopes":["TEXT_FILL"],"css":"var(--color-ink-on-fill)"},{"name":"nebula/fg","value":"#B9A3FF","alias":"dark/nebula-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-nebula-fg)"},{"name":"nebula/bg","value":"rgba(139, 92, 246, 0.18)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-nebula-bg)"},{"name":"plasma/fg","value":"#F07BE0","alias":"dark/plasma-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-plasma-fg)"},{"name":"plasma/bg","value":"rgba(214, 59, 200, 0.18)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-plasma-bg)"},{"name":"ember/fg","value":"#FF8A6E","alias":"dark/ember-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-ember-fg)"},{"name":"ember/bg","value":"rgba(255, 110, 80, 0.16)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-ember-bg)"},{"name":"comet/fg","value":"#5BD0D8","alias":"dark/comet-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-comet-fg)"},{"name":"comet/bg","value":"rgba(60, 200, 210, 0.16)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-comet-bg)"},{"name":"star/fg","value":"#8FB5FF","alias":"dark/star-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-star-fg)"},{"name":"star/bg","value":"rgba(100, 150, 255, 0.16)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-star-bg)"},{"name":"focus/ring","value":"#FF7B84","alias":"dark/focus","scopes":["STROKE_COLOR"],"css":"var(--color-focus)"},{"name":"selection/bg","value":"rgba(220, 47, 60, 0.30)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-selection)"},{"name":"danger/fg","value":"#FF7B84","alias":"dark/danger-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-danger-fg)"},{"name":"danger/bg","value":"rgba(220, 47, 60, 0.18)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-danger-bg)"},{"name":"warning/fg","value":"#FFAD5C","alias":"dark/warning-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-warning-fg)"},{"name":"warning/bg","value":"rgba(255, 173, 92, 0.16)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-warning-bg)"},{"name":"caution/fg","value":"#E8CF5E","alias":"dark/caution-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-caution-fg)"},{"name":"caution/bg","value":"rgba(232, 207, 94, 0.14)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-caution-bg)"},{"name":"ok/fg","value":"#6CD99A","alias":"dark/ok-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-ok-fg)"},{"name":"ok/bg","value":"rgba(108, 217, 154, 0.14)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-ok-bg)"},{"name":"info/fg","value":"#7CB5FF","alias":"dark/info-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-info-fg)"},{"name":"info/bg","value":"rgba(124, 181, 255, 0.14)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-info-bg)"},{"name":"glass/bg","value":"rgba(19, 19, 21, 0.62)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-glass-bg)"},{"name":"glass/border","value":"rgba(255, 255, 255, 0.12)","alias":null,"scopes":["STROKE_COLOR"],"css":"var(--color-glass-border)"},{"name":"glass/fallback","value":"#131315","alias":"dark/glass-fallback","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-glass-fallback)"},{"name":"category/study","value":"#FF7B84","alias":"category/study","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-study)"},{"name":"category/study-fill","value":"#FF7B84","alias":"category/study","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-study-fill)"},{"name":"category/personal","value":"#6CD99A","alias":"category/personal","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-personal)"},{"name":"category/personal-fill","value":"#6CD99A","alias":"category/personal","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-personal-fill)"},{"name":"category/work","value":"#7CB5FF","alias":"category/work","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-work)"},{"name":"category/work-fill","value":"#7CB5FF","alias":"category/work","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-work-fill)"},{"name":"category/projects","value":"#F07BE0","alias":"category/projects","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-projects)"},{"name":"category/projects-fill","value":"#F07BE0","alias":"category/projects","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-projects-fill)"},{"name":"category/health","value":"#9BD36E","alias":"category/health","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-health)"},{"name":"category/health-fill","value":"#9BD36E","alias":"category/health","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-health-fill)"},{"name":"category/finance","value":"#5BD0D8","alias":"category/finance","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-finance)"},{"name":"category/finance-fill","value":"#5BD0D8","alias":"category/finance","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-finance-fill)"},{"name":"category/home","value":"#FFAD5C","alias":"category/home","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-home)"},{"name":"category/home-fill","value":"#FFAD5C","alias":"category/home","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-home-fill)"},{"name":"category/family","value":"#B9A3FF","alias":"category/family","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-family)"},{"name":"category/family-fill","value":"#B9A3FF","alias":"category/family","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-family-fill)"},{"name":"category/rest","value":"#E8CF5E","alias":"category/rest","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-rest)"},{"name":"category/rest-fill","value":"#E8CF5E","alias":"category/rest","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-rest-fill)"},{"name":"category/other","value":"#A1A1AA","alias":"category/other","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-other)"},{"name":"category/other-fill","value":"#A1A1AA","alias":"category/other","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-other-fill)"},{"name":"chart/1","value":"#E14B5A","alias":"chart/1","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-1)"},{"name":"chart/2","value":"#3F7FE6","alias":"chart/2","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-2)"},{"name":"chart/3","value":"#2FA362","alias":"chart/3","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-3)"},{"name":"chart/4","value":"#BF4FC8","alias":"chart/4","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-4)"},{"name":"chart/5","value":"#1E9AA0","alias":"chart/5","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-5)"},{"name":"chart/6","value":"#CC7F22","alias":"chart/6","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-6)"},{"name":"chart/needs","value":"#3F7FE6","alias":"chart/needs","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-needs)"},{"name":"chart/wants","value":"#BF4FC8","alias":"chart/wants","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-wants)"},{"name":"chart/savings","value":"#2FA362","alias":"chart/savings","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-savings)"},{"name":"chart/income","value":"#1E9AA0","alias":"chart/income","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-income)"},{"name":"chart/plan","value":"rgba(244, 244, 245, 0.28)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-plan)"},{"name":"chart/grid","value":"rgba(244, 244, 245, 0.08)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-grid)"}],"light":[{"name":"bg/0","value":"#EDEDF0","alias":"light/bg0","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-bg-0)"},{"name":"bg/1","value":"#FFFFFF","alias":"light/bg1","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-bg-1)"},{"name":"surface/1","value":"#FFFFFF","alias":"light/surface1","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-surface-1)"},{"name":"surface/2","value":"#F4F4F6","alias":"light/surface2","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-surface-2)"},{"name":"surface/3","value":"#E7E7EB","alias":"light/surface3","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-surface-3)"},{"name":"border/default","value":"rgba(17, 17, 20, 0.10)","alias":null,"scopes":["STROKE_COLOR"],"css":"var(--color-border)"},{"name":"border/strong","value":"rgba(17, 17, 20, 0.22)","alias":null,"scopes":["STROKE_COLOR"],"css":"var(--color-border-strong)"},{"name":"text/primary","value":"#111114","alias":"light/text","scopes":["TEXT_FILL"],"css":"var(--color-text)"},{"name":"text/muted","value":"#5C5C66","alias":"light/text-muted","scopes":["TEXT_FILL"],"css":"var(--color-text-muted)"},{"name":"text/subtle","value":"#6B6B75","alias":"light/text-subtle","scopes":["TEXT_FILL"],"css":"var(--color-text-subtle)"},{"name":"accent/default","value":"#D92B38","alias":"light/accent","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-accent)"},{"name":"accent/hover","value":"#C0202C","alias":"light/accent-hover","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-accent-hover)"},{"name":"accent/fg","value":"#FFFFFF","alias":"light/accent-fg","scopes":["TEXT_FILL"],"css":"var(--color-accent-fg)"},{"name":"accent/soft","value":"rgba(217, 43, 56, 0.12)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-accent-soft)"},{"name":"accent/text","value":"#B01F2B","alias":"light/accent-text","scopes":["TEXT_FILL"],"css":"var(--color-accent-text)"},{"name":"beige/ink","value":"#3F3F46","alias":"light/beige-ink","scopes":["TEXT_FILL"],"css":"var(--color-beige-ink)"},{"name":"ink/on-fill","value":"#0B0B0D","alias":"light/ink-on-fill","scopes":["TEXT_FILL"],"css":"var(--color-ink-on-fill)"},{"name":"nebula/fg","value":"#5B3FC4","alias":"light/nebula-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-nebula-fg)"},{"name":"nebula/bg","value":"rgba(139, 92, 246, 0.14)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-nebula-bg)"},{"name":"plasma/fg","value":"#9E1F92","alias":"light/plasma-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-plasma-fg)"},{"name":"plasma/bg","value":"rgba(214, 59, 200, 0.14)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-plasma-bg)"},{"name":"ember/fg","value":"#B33A24","alias":"light/ember-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-ember-fg)"},{"name":"ember/bg","value":"rgba(220, 90, 60, 0.18)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-ember-bg)"},{"name":"comet/fg","value":"#0A6670","alias":"light/comet-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-comet-fg)"},{"name":"comet/bg","value":"rgba(40, 170, 180, 0.18)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-comet-bg)"},{"name":"star/fg","value":"#2D5BB5","alias":"light/star-fg","scopes":["TEXT_FILL","STROKE_COLOR","FRAME_FILL","SHAPE_FILL"],"css":"var(--color-star-fg)"},{"name":"star/bg","value":"rgba(80, 130, 230, 0.18)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-star-bg)"},{"name":"focus/ring","value":"#D92B38","alias":"light/focus","scopes":["STROKE_COLOR"],"css":"var(--color-focus)"},{"name":"selection/bg","value":"rgba(217, 43, 56, 0.22)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-selection)"},{"name":"danger/fg","value":"#A81C27","alias":"light/danger-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-danger-fg)"},{"name":"danger/bg","value":"rgba(217, 43, 56, 0.12)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-danger-bg)"},{"name":"warning/fg","value":"#8A4B00","alias":"light/warning-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-warning-fg)"},{"name":"warning/bg","value":"rgba(255, 173, 92, 0.20)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-warning-bg)"},{"name":"caution/fg","value":"#5C4D00","alias":"light/caution-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-caution-fg)"},{"name":"caution/bg","value":"rgba(232, 207, 94, 0.24)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-caution-bg)"},{"name":"ok/fg","value":"#1E6B3E","alias":"light/ok-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-ok-fg)"},{"name":"ok/bg","value":"rgba(108, 217, 154, 0.20)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-ok-bg)"},{"name":"info/fg","value":"#1F5AA8","alias":"light/info-fg","scopes":["TEXT_FILL","STROKE_COLOR"],"css":"var(--color-info-fg)"},{"name":"info/bg","value":"rgba(124, 181, 255, 0.18)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-info-bg)"},{"name":"glass/bg","value":"rgba(255, 255, 255, 0.70)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-glass-bg)"},{"name":"glass/border","value":"rgba(17, 17, 20, 0.12)","alias":null,"scopes":["STROKE_COLOR"],"css":"var(--color-glass-border)"},{"name":"glass/fallback","value":"#FFFFFF","alias":"light/glass-fallback","scopes":["FRAME_FILL","SHAPE_FILL"],"css":"var(--color-glass-fallback)"},{"name":"category/study","value":"#A81C27","alias":"category/study-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-study)"},{"name":"category/study-fill","value":"#FF7B84","alias":"category/study","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-study-fill)"},{"name":"category/personal","value":"#1E6B3E","alias":"category/personal-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-personal)"},{"name":"category/personal-fill","value":"#6CD99A","alias":"category/personal","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-personal-fill)"},{"name":"category/work","value":"#1F5AA8","alias":"category/work-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-work)"},{"name":"category/work-fill","value":"#7CB5FF","alias":"category/work","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-work-fill)"},{"name":"category/projects","value":"#9E1F92","alias":"category/projects-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-projects)"},{"name":"category/projects-fill","value":"#F07BE0","alias":"category/projects","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-projects-fill)"},{"name":"category/health","value":"#3F6B1E","alias":"category/health-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-health)"},{"name":"category/health-fill","value":"#9BD36E","alias":"category/health","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-health-fill)"},{"name":"category/finance","value":"#0A6670","alias":"category/finance-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-finance)"},{"name":"category/finance-fill","value":"#5BD0D8","alias":"category/finance","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-finance-fill)"},{"name":"category/home","value":"#8A4B00","alias":"category/home-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-home)"},{"name":"category/home-fill","value":"#FFAD5C","alias":"category/home","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-home-fill)"},{"name":"category/family","value":"#5B3FC4","alias":"category/family-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-family)"},{"name":"category/family-fill","value":"#B9A3FF","alias":"category/family","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-family-fill)"},{"name":"category/rest","value":"#5C4D00","alias":"category/rest-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-rest)"},{"name":"category/rest-fill","value":"#E8CF5E","alias":"category/rest","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-rest-fill)"},{"name":"category/other","value":"#5C5C66","alias":"category/other-ink","scopes":["TEXT_FILL","FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-other)"},{"name":"category/other-fill","value":"#A1A1AA","alias":"category/other","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-cat-other-fill)"},{"name":"chart/1","value":"#B8202E","alias":"chart/1","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-1)"},{"name":"chart/2","value":"#0F5AC7","alias":"chart/2","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-2)"},{"name":"chart/3","value":"#137A45","alias":"chart/3","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-3)"},{"name":"chart/4","value":"#8E2E97","alias":"chart/4","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-4)"},{"name":"chart/5","value":"#008C99","alias":"chart/5","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-5)"},{"name":"chart/6","value":"#A45F0E","alias":"chart/6","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-6)"},{"name":"chart/needs","value":"#0F5AC7","alias":"chart/needs","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-needs)"},{"name":"chart/wants","value":"#8E2E97","alias":"chart/wants","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-wants)"},{"name":"chart/savings","value":"#137A45","alias":"chart/savings","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-savings)"},{"name":"chart/income","value":"#008C99","alias":"chart/income","scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-income)"},{"name":"chart/plan","value":"rgba(17, 17, 20, 0.22)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-plan)"},{"name":"chart/grid","value":"rgba(17, 17, 20, 0.08)","alias":null,"scopes":["FRAME_FILL","SHAPE_FILL","STROKE_COLOR"],"css":"var(--color-chart-grid)"}],"floats":[{"name":"space/0","value":0,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-0)"},{"name":"space/1","value":4,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-1)"},{"name":"space/2","value":8,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-2)"},{"name":"space/3","value":12,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-3)"},{"name":"space/4","value":16,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-4)"},{"name":"space/5","value":20,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-5)"},{"name":"space/6","value":24,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-6)"},{"name":"space/8","value":32,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-8)"},{"name":"space/10","value":40,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-10)"},{"name":"space/12","value":48,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-12)"},{"name":"space/16","value":64,"scopes":["GAP","WIDTH_HEIGHT"],"css":"var(--space-16)"},{"name":"radius/sm","value":8,"scopes":["CORNER_RADIUS"],"css":"var(--radius-sm)"},{"name":"radius/md","value":12,"scopes":["CORNER_RADIUS"],"css":"var(--radius-md)"},{"name":"radius/lg","value":16,"scopes":["CORNER_RADIUS"],"css":"var(--radius-lg)"},{"name":"radius/xl","value":24,"scopes":["CORNER_RADIUS"],"css":"var(--radius-xl)"},{"name":"radius/pill","value":999,"scopes":["CORNER_RADIUS"],"css":"var(--radius-pill)"},{"name":"layout/sidebar","value":264,"scopes":["WIDTH_HEIGHT"],"css":"var(--sidebar-w)"},{"name":"layout/sidebar-collapsed","value":72,"scopes":["WIDTH_HEIGHT"],"css":"var(--sidebar-w-collapsed)"},{"name":"layout/hour-height","value":56,"scopes":["WIDTH_HEIGHT"],"css":"var(--cal-hour-h)"},{"name":"layout/rail","value":76,"scopes":["WIDTH_HEIGHT"],"css":"var(--rail-w)"},{"name":"layout/list-pane","value":360,"scopes":["WIDTH_HEIGHT"],"css":"var(--list-w)"}],"typo":[{"name":"size/xs","type":"FLOAT","value":12,"scopes":["FONT_SIZE"],"css":"var(--text-xs)"},{"name":"size/sm","type":"FLOAT","value":13,"scopes":["FONT_SIZE"],"css":"var(--text-sm)"},{"name":"size/md","type":"FLOAT","value":15,"scopes":["FONT_SIZE"],"css":"var(--text-md)"},{"name":"size/lg","type":"FLOAT","value":17,"scopes":["FONT_SIZE"],"css":"var(--text-lg)"},{"name":"size/xl","type":"FLOAT","value":20,"scopes":["FONT_SIZE"],"css":"var(--text-xl)"},{"name":"size/2xl","type":"FLOAT","value":24,"scopes":["FONT_SIZE"],"css":"var(--text-2xl)"},{"name":"size/3xl","type":"FLOAT","value":30,"scopes":["FONT_SIZE"],"css":"var(--text-3xl)"},{"name":"size/4xl","type":"FLOAT","value":40,"scopes":["FONT_SIZE"],"css":"var(--text-4xl)"},{"name":"size/kpi","type":"FLOAT","value":34,"scopes":["FONT_SIZE"],"css":"var(--text-kpi)"},{"name":"family/display","type":"STRING","value":"Manrope","scopes":["FONT_FAMILY"],"css":"var(--font-display)"},{"name":"family/body","type":"STRING","value":"Inter","scopes":["FONT_FAMILY"],"css":"var(--font-body)"},{"name":"family/mono","type":"STRING","value":"JetBrains Mono","scopes":["FONT_FAMILY"],"css":"var(--font-mono)"}]};

figma.showUI(__html__, { width: 420, height: 520, themeColors: true });
const log = (text, level) => figma.ui.postMessage({ type: "log", text, level });
const done = () => figma.ui.postMessage({ type: "done" });

// ---------- helpers ----------
function toRGBA(s) {
  s = String(s).trim();
  if (s.startsWith("#")) { const h = s.slice(1); return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255, a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 }; }
  const m = s.match(/rgba?\(([^)]+)\)/); if (!m) throw new Error("bad color " + s);
  const p = m[1].split(",").map((x) => parseFloat(x));
  return { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255, a: p.length > 3 ? p[3] : 1 };
}
async function getOrCreateCollection(name, modeName) {
  const all = await figma.variables.getLocalVariableCollectionsAsync();
  let c = all.find((x) => x.name === name);
  if (!c) { c = figma.variables.createVariableCollection(name); c.renameMode(c.modes[0].modeId, modeName); }
  return c;
}
async function varIndex() {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const byId = Object.fromEntries(cols.map((c) => [c.id, c.name]));
  const idx = {};
  for (const v of await figma.variables.getLocalVariablesAsync()) idx[byId[v.variableCollectionId] + "::" + v.name] = v;
  return idx;
}
let V = null; // индекс переменных: "Color · Dark::accent/default" → Variable
const dv = (name) => { const v = V["Color · Dark::" + name]; if (!v) throw new Error("нет переменной " + name); return v; };
function paint(variable, opacity) { const p = figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", variable); return opacity == null ? p : { ...p, opacity }; }
function fill(node, name, opacity) { node.fills = [paint(dv(name), opacity)]; return node; }
function stroke(node, name, w) { node.strokes = [paint(dv(name))]; node.strokeWeight = w || 1; return node; }
const FONTS = { display: { family: "Manrope", style: "Bold" }, displaySemi: { family: "Manrope", style: "SemiBold" }, body: { family: "Inter", style: "Regular" }, medium: { family: "Inter", style: "Medium" }, semi: { family: "Inter", style: "Semi Bold" } };
async function loadFonts() { for (const f of Object.values(FONTS)) await figma.loadFontAsync(f); }
function text(chars, o) {
  o = o || {};
  const t = figma.createText();
  t.fontName = FONTS[o.font || "body"]; t.characters = chars; t.fontSize = o.size || 14;
  if (o.line) t.lineHeight = { unit: "PIXELS", value: o.line };
  if (o.caps) { t.textCase = "UPPER"; t.letterSpacing = { unit: "PERCENT", value: 6 }; }
  fill(t, o.color || "text/primary");
  if (o.width) { t.textAutoResize = "HEIGHT"; t.resize(o.width, t.height); }
  if (o.name) t.name = o.name;
  return t;
}
/** auto-layout frame. dir: 'H'|'V'. o: gap, pad [t,r,b,l] or number, fill, stroke, radius, name, align ('MIN'|'CENTER'|'MAX'), w, h (fixed), clip */
function box(dir, o) {
  o = o || {};
  const f = figma.createFrame();
  f.name = o.name || (dir === "H" ? "Row" : "Stack");
  f.layoutMode = dir === "H" ? "HORIZONTAL" : "VERTICAL";
  f.itemSpacing = o.gap == null ? 8 : o.gap;
  const p = typeof o.pad === "number" ? [o.pad, o.pad, o.pad, o.pad] : (o.pad || [0, 0, 0, 0]);
  f.paddingTop = p[0]; f.paddingRight = p[1]; f.paddingBottom = p[2]; f.paddingLeft = p[3];
  f.primaryAxisSizingMode = "AUTO"; f.counterAxisSizingMode = "AUTO";
  if (o.fill) fill(f, o.fill, o.fillOpacity); else f.fills = [];
  if (o.stroke) stroke(f, o.stroke, o.strokeW);
  if (o.radius != null) f.cornerRadius = o.radius;
  if (o.align) f.counterAxisAlignItems = o.align;
  if (o.justify) f.primaryAxisAlignItems = o.justify;
  f.clipsContent = !!o.clip;
  if (o.w || o.h) { f.resize(o.w || f.width, o.h || f.height); if (dir === "H") { f.primaryAxisSizingMode = o.w ? "FIXED" : "AUTO"; f.counterAxisSizingMode = o.h ? "FIXED" : "AUTO"; } else { f.counterAxisSizingMode = o.w ? "FIXED" : "AUTO"; f.primaryAxisSizingMode = o.h ? "FIXED" : "AUTO"; } }
  return f;
}
function fillW(node) { if (node.type === "TEXT") node.textAutoResize = "HEIGHT"; node.layoutSizingHorizontal = "FILL"; return node; }
function fillH(node) { node.layoutSizingVertical = "FILL"; return node; }
function circle(d, name, opacity) { const e = figma.createEllipse(); e.resize(d, d); fill(e, name, opacity); return e; }
function placeRight(page, node, gap) { let x = 0; for (const c of page.children) if (c !== node) x = Math.max(x, c.x + c.width); node.x = x + (gap || 120); node.y = 0; }
async function page(name) { const p = figma.root.children.find((x) => x.name === name); if (!p) throw new Error("нет страницы " + name); await figma.setCurrentPageAsync(p); return p; }
function removeByName(parent, name) { for (const c of [...parent.children]) if (c.name === name) c.remove(); }

// ---------- 1. Переменные ----------
async function stepVars() {
  const P = PAYLOAD.primitives;
  const prims = await getOrCreateCollection("Primitives", "Value");
  let idx = await varIndex(); let created = 0, updated = 0, removed = 0;
  for (const p of P) { let v = idx["Primitives::" + p.name]; if (!v) { v = figma.variables.createVariable(p.name, prims, "COLOR"); created++; } else updated++; v.setValueForMode(prims.modes[0].modeId, toRGBA(p.value)); v.scopes = []; }
  const keepP = new Set(P.map((p) => p.name));
  log(`Primitives: +${created} ~${updated}`);
  for (const [theme, title] of [["dark", "Color · Dark"], ["light", "Color · Light"]]) {
    const col = await getOrCreateCollection(title, theme === "dark" ? "Dark" : "Light");
    idx = await varIndex(); let c = 0, u = 0, a = 0;
    for (const s of PAYLOAD[theme]) {
      let v = idx[title + "::" + s.name]; if (!v) { v = figma.variables.createVariable(s.name, col, "COLOR"); c++; } else u++;
      const prim = s.alias ? idx["Primitives::" + s.alias] : null;
      if (prim) { v.setValueForMode(col.modes[0].modeId, { type: "VARIABLE_ALIAS", id: prim.id }); a++; } else v.setValueForMode(col.modes[0].modeId, toRGBA(s.value));
      v.scopes = s.scopes; v.setVariableCodeSyntax("WEB", s.css);
    }
    const keep = new Set(PAYLOAD[theme].map((s) => s.name));
    for (const v of await figma.variables.getLocalVariablesAsync()) if (v.variableCollectionId === col.id && !keep.has(v.name)) { v.remove(); removed++; }
    log(`${title}: +${c} ~${u} alias ${a}`);
  }
  for (const v of await figma.variables.getLocalVariablesAsync()) if (v.variableCollectionId === prims.id && !keepP.has(v.name)) { v.remove(); removed++; }
  const space = await getOrCreateCollection("Space", "Value"); const typo = await getOrCreateCollection("Typography", "Value");
  idx = await varIndex();
  for (const f of PAYLOAD.floats) { let v = idx["Space::" + f.name]; if (!v) v = figma.variables.createVariable(f.name, space, "FLOAT"); v.setValueForMode(space.modes[0].modeId, f.value); v.scopes = f.scopes; v.setVariableCodeSyntax("WEB", f.css); }
  for (const t of PAYLOAD.typo) { let v = idx["Typography::" + t.name]; if (!v) v = figma.variables.createVariable(t.name, typo, t.type); v.setValueForMode(typo.modes[0].modeId, t.value); v.scopes = t.scopes; v.setVariableCodeSyntax("WEB", t.css); }
  log(`Space ${PAYLOAD.floats.length} · Typography ${PAYLOAD.typo.length} · удалено устаревших ${removed}`, "ok");
  V = await varIndex();
}

// ---------- 2. Починить схлопнутые компоненты ----------
async function stepFix() {
  const p = await page("Components");
  const targets = p.findAll((n) => (n.type === "COMPONENT" || n.type === "COMPONENT_SET" || n.type === "FRAME") && ["Card / Task", "Tile / KPI", "Card / Class", "State=default", "State=now", "State=skipped"].includes(n.name) && n.height <= 12);
  let fixed = 0;
  for (const n of targets) {
    if (n.type === "COMPONENT_SET") continue;
    if (n.layoutMode === "NONE") n.layoutMode = "VERTICAL";
    n.primaryAxisSizingMode = "AUTO"; n.counterAxisSizingMode = n.layoutMode === "VERTICAL" ? "FIXED" : "AUTO";
    if (n.layoutMode === "HORIZONTAL") { n.primaryAxisSizingMode = "FIXED"; n.counterAxisSizingMode = "AUTO"; }
    for (const c of n.children) if ("layoutSizingVertical" in c && c.type !== "TEXT") { try { c.layoutSizingVertical = "HUG"; } catch (e) {} }
    fixed++;
  }
  log(`Починено ${fixed} (высота теперь по содержимому)`, "ok");
}

// ---------- 3. Компоненты Noir ----------
function avatar(catKey, initialIcon) {
  const a = box("H", { name: "Avatar / Category", w: 44, h: 44, justify: "CENTER", align: "CENTER" });
  a.fills = [paint(dv("category/" + catKey + "-fill"))]; a.cornerRadius = 22;
  const ic = figma.createRectangle(); ic.resize(18, 18); ic.cornerRadius = 4; fill(ic, "ink/on-fill"); ic.name = "Icon"; a.appendChild(ic);
  return a;
}
function rowNode(o) {
  const r = box("H", { name: "Row / List", gap: 10, pad: [8, 10, 8, 10], radius: 10, w: 340, align: "CENTER" });
  if (o.active) fill(r, "accent/default");
  r.appendChild(avatar(o.cat || "study"));
  const col = box("V", { gap: 2 }); r.appendChild(col); fillW(col);
  const top = box("H", { gap: 8, align: "BASELINE" }); col.appendChild(top); fillW(top);
  const title = text(o.title || "Название дела", { font: "semi", size: 14, color: o.active ? "accent/fg" : "text/primary", name: "Title" }); top.appendChild(title); fillW(title);
  const meta = text(o.meta || "17 сент.", { size: 11, color: o.active ? "accent/fg" : "text/subtle", name: "Meta" }); top.appendChild(meta);
  const bottom = box("H", { gap: 8, align: "CENTER" }); col.appendChild(bottom); fillW(bottom);
  const prev = text(o.preview || "Категория · превью", { size: 12.5, color: o.active ? "accent/fg" : "text/muted", name: "Preview" }); bottom.appendChild(prev); fillW(prev);
  if (o.badge) { const b = box("H", { pad: [2, 8, 2, 8], radius: 999, fill: o.active ? "accent/hover" : "danger/bg", name: "Badge" }); b.appendChild(text(o.badge, { font: "semi", size: 11, color: o.active ? "accent/fg" : "danger/fg" })); bottom.appendChild(b); }
  return r;
}
function railItem(o) {
  const it = box("V", { name: "Rail / Item", gap: 3, pad: [8, 2, 8, 2], radius: 8, w: 64, align: "CENTER" });
  if (o.active) fill(it, "accent/soft");
  const iconWrap = box("H", { name: "Icon", w: 24, h: 24, justify: "CENTER", align: "CENTER" }); const ic = figma.createRectangle(); ic.resize(20, 20); ic.cornerRadius = 5; fill(ic, o.active ? "accent/text" : "text/muted"); iconWrap.appendChild(ic); it.appendChild(iconWrap);
  if (o.badge) { const b = box("H", { name: "Badge / Count", pad: [0, 4, 0, 4], radius: 999, fill: "accent/default", h: 16, align: "CENTER" }); b.appendChild(text(String(o.badge), { font: "semi", size: 10, color: "accent/fg" })); it.appendChild(b); b.layoutPositioning = "ABSOLUTE"; b.x = 36; b.y = 2; }
  it.appendChild(text(o.label || "Раздел", { size: 10.5, color: o.active ? "accent/text" : "text/muted", name: "Label" }));
  return it;
}
function paneHeader(o) {
  const h = box("V", { name: "Pane / Header", gap: 8, pad: [12, 12, 8, 12], w: 360, fill: "bg/1" });
  const top = box("H", { gap: 8, align: "CENTER" }); h.appendChild(top); fillW(top);
  const tt = box("V", { gap: 0 }); top.appendChild(tt); fillW(tt);
  tt.appendChild(text(o.title || "Заголовок", { font: "display", size: 18, name: "Title" }));
  tt.appendChild(text(o.subtitle || "подзаголовок", { size: 12, color: "text/muted", name: "Subtitle" }));
  const plus = box("H", { name: "Button / Add", w: 32, h: 32, radius: 8, fill: "accent/default", justify: "CENTER", align: "CENTER" }); plus.appendChild(text("+", { font: "semi", size: 16, color: "accent/fg" })); top.appendChild(plus);
  if (o.search !== false) { const s = box("H", { name: "Search", gap: 8, pad: [0, 10, 0, 10], h: 36, radius: 999, fill: "surface/2", align: "CENTER" }); h.appendChild(s); fillW(s); const g = figma.createEllipse(); g.resize(14, 14); g.fills = []; stroke(g, "text/muted", 2); s.appendChild(g); s.appendChild(text(o.placeholder || "Поиск", { size: 14, color: "text/subtle" })); }
  return h;
}
function toComponent(node, name, description) { const c = figma.createComponentFromNode(node); c.name = name; if (description) c.description = description; return c; }
async function stepComponents() {
  const p = await page("Components");
  await loadFonts(); V = V || (await varIndex());
  for (const n of ["Noir · Avatar / Category", "Row / List", "Rail / Item", "Pane / Header", "Badge / Count", "Noir"]) removeByName(p, n);
  const section = box("V", { name: "Noir", gap: 40, pad: 40 }); p.appendChild(section); placeRight(p, section, 160);
  // Avatar variants by category
  const avatars = ["study", "personal", "work", "projects", "health", "finance", "home", "family", "rest", "other"].map((k) => { const a = avatar(k); const c = toComponent(a, "Category=" + k); return c; });
  const avSet = figma.combineAsVariants(avatars, section); avSet.name = "Noir · Avatar / Category"; avSet.layoutMode = "HORIZONTAL"; avSet.itemSpacing = 12; avSet.paddingTop = avSet.paddingBottom = avSet.paddingLeft = avSet.paddingRight = 12; avSet.description = "Круг цвета категории с иконкой (в коде — lucide по CategoryKey; здесь плейсхолдер). Готово → галочка, цель → метка-прицел.";
  // Row variants
  const rows = [rowNode({ title: "Деплой бота на VPS", preview: "Учёба · 1/3 подзадач", meta: "6 авг.", badge: "Просрочено 42 дня" }), rowNode({ active: true, title: "Массанабор 90 дней", preview: "Здоровье · 1/2 подзадач", meta: "31 окт.", badge: "через 44 дня" })].map((r, i) => toComponent(r, "State=" + (i ? "active" : "default")));
  const rowSet = figma.combineAsVariants(rows, section); rowSet.name = "Row / List"; rowSet.layoutMode = "VERTICAL"; rowSet.itemSpacing = 8; rowSet.paddingTop = rowSet.paddingBottom = rowSet.paddingLeft = rowSet.paddingRight = 12; rowSet.description = "Строка панели-списка (как чат в Telegram): аватар 44, заголовок, превью, справа мета и бейдж. active — красная заливка, весь текст белый (AA).";
  // Rail items
  const rails = [railItem({ label: "Мой день", badge: 3 }), railItem({ label: "Список", active: true, badge: 5 }), railItem({ label: "Календарь" })].map((r, i) => toComponent(r, "State=" + (i === 1 ? "active" : i === 0 ? "badge" : "default")));
  const railSet = figma.combineAsVariants(rails, section); railSet.name = "Rail / Item"; railSet.layoutMode = "HORIZONTAL"; railSet.itemSpacing = 12; railSet.paddingTop = railSet.paddingBottom = railSet.paddingLeft = railSet.paddingRight = 12; railSet.description = "Пункт рельсы 76px: иконка + подпись 10.5px, бейдж-счётчик красный. Активный — accent/soft + accent/text.";
  // Pane header
  const ph = toComponent(paneHeader({ title: "Список", subtitle: "5 открытых · просрочено 3", placeholder: "Поиск по делам" }), "Pane / Header", "Шапка панели-списка: заголовок, подзаголовок, кнопка +, поиск-пилюля."); section.appendChild(ph);
  // Badge / Count standalone
  const bc = box("H", { name: "Badge / Count", pad: [0, 5, 0, 5], radius: 999, fill: "accent/default", h: 16, align: "CENTER" }); bc.appendChild(text("5", { font: "semi", size: 10, color: "accent/fg" })); section.appendChild(toComponent(bc, "Badge / Count", "Счётчик на рельсе и в фильтрах."));
  log("Компоненты Noir: Avatar ×10, Row ×2, Rail ×3, Pane / Header, Badge / Count", "ok");
}

// ---------- 4. Экраны ----------
function rail(active) {
  const r = box("V", { name: "Rail", gap: 2, pad: [12, 6, 12, 6], w: 76, h: 800, fill: "bg/1", align: "CENTER" }); stroke(r, "border/default");
  const logo = box("H", { name: "Logo", w: 40, h: 40, radius: 8, fill: "accent/default", justify: "CENTER", align: "CENTER" }); logo.appendChild(text("Au", { font: "display", size: 14, color: "accent/fg" })); r.appendChild(logo);
  const items = [["Мой день", 3], ["Календарь", 0], ["Список", 5], ["Доска", 5], ["Спорт", 0], ["Финансы", 0], ["Настройки", 0]];
  for (const [label, badge] of items) r.appendChild(railItem({ label, badge, active: label === active }));
  return r;
}
function listPane(o) {
  const lp = box("V", { name: "List pane", gap: 0, w: 360, h: 800, fill: "bg/1", clip: true }); stroke(lp, "border/default");
  const ph = paneHeader(o.header); lp.appendChild(ph); fillW(ph);
  const scroll = box("V", { name: "Rows", gap: 2, pad: [4, 6, 4, 6] }); lp.appendChild(scroll); fillW(scroll);
  for (const item of o.rows) { if (item.sep) { scroll.appendChild(text(item.sep, { font: "semi", size: 11, caps: true, color: "text/subtle" })); continue; } const r = rowNode(item); scroll.appendChild(r); fillW(r); }
  return lp;
}
function hero(o) {
  const h = box("H", { name: "Hero (glass)", gap: 16, pad: [20, 24, 20, 24], radius: 16, fill: "glass/bg", stroke: "glass/border", align: "CENTER" });
  const col = box("V", { gap: 4 }); h.appendChild(col); fillW(col);
  col.appendChild(text(o.kicker || "Добрый вечер, Вячеслав", { size: 14, color: "text/muted" }));
  col.appendChild(text(o.title || "Четверг, 17 сентября", { font: "display", size: 30 }));
  col.appendChild(text(o.subtitle || "Неделя 1 · 5 пар · 3 дедлайнов на неделе", { size: 14, color: "text/muted" }));
  if (o.button) { const b = box("H", { name: "Button", pad: [8, 14, 8, 14], radius: 8, fill: "accent/default", align: "CENTER", gap: 6 }); b.appendChild(text("+ " + o.button, { font: "semi", size: 14, color: "accent/fg" })); const wrap = box("H", { pad: [8, 0, 0, 0] }); wrap.appendChild(b); col.appendChild(wrap); }
  const planet = box("H", { name: "Planet (3D CSS)", w: 140, h: 140, justify: "CENTER", align: "CENTER" }); const orb = circle(72, "nebula/fg"); planet.appendChild(orb); const ring = figma.createEllipse(); ring.resize(130, 40); ring.fills = []; stroke(ring, "plasma/fg", 5); planet.appendChild(ring); ring.layoutPositioning = "ABSOLUTE"; ring.rotation = -14; ring.x = 5; ring.y = 50; h.appendChild(planet);
  return h;
}
function kpi(label, value, hint) {
  const t = box("V", { name: "Tile / KPI", gap: 2, pad: [14, 16, 14, 16], radius: 16, fill: "surface/1", stroke: "border/default" });
  t.appendChild(text(label, { font: "semi", size: 11, caps: true, color: "text/muted" }));
  t.appendChild(text(value, { font: "display", size: 34 }));
  t.appendChild(text(hint, { size: 12, color: "text/subtle" }));
  return t;
}
function hint(tone, txt, action) {
  const h = box("H", { name: "Hint", gap: 8, pad: [8, 12, 8, 12], radius: 8, fill: tone + "/bg", align: "CENTER" });
  const t = text(txt, { size: 14, color: tone + "/fg" }); h.appendChild(t); fillW(t);
  if (action) { const b = box("H", { pad: [2, 10, 2, 10], radius: 999, stroke: tone + "/fg" }); b.appendChild(text(action, { font: "semi", size: 12, color: tone + "/fg" })); h.appendChild(b); }
  return h;
}
function contentPane(children, w) {
  const c = box("V", { name: "Content (wallpaper)", gap: 16, pad: [20, 24, 32, 24], w: w, h: 800, fill: "bg/0", clip: true });
  const glow = figma.createEllipse(); glow.resize(700, 700); glow.fills = [paint(dv("plasma/fg"), 0.22)]; glow.name = "Wallpaper glow"; c.appendChild(glow); glow.layoutPositioning = "ABSOLUTE"; glow.x = w - 420; glow.y = -200;
  for (const ch of children) { c.appendChild(ch); fillW(ch); }
  return c;
}
async function stepScreens() {
  const p = await page("Screens");
  await loadFonts(); V = V || (await varIndex());
  for (const n of ["Мой день · 1280", "Мой день · 375", "Список · 1280"]) removeByName(p, n);
  // --- Мой день 1280 ---
  const s1 = box("H", { name: "Мой день · 1280", gap: 0, w: 1280, h: 800, fill: "bg/0", clip: true }); p.appendChild(s1); placeRight(p, s1, 0);
  s1.appendChild(rail("Мой день"));
  s1.appendChild(listPane({ header: { title: "Четверг, 17 сентября", subtitle: "5 пар · 3 дедлайнов · окна 09:30, 18:50", search: false }, rows: [
    { sep: "Пары" }, { cat: "work", title: "Алгоритмы и структуры данных", preview: "Лек · Иванов Д. В. · онлайн", meta: "сейчас" }, { cat: "projects", title: "Экономика", preview: "Лек · 5219", meta: "13:10" }, { cat: "health", title: "Тренировка · День A", preview: "неделя 1 · Грудь и спина", meta: "68 мин" },
    { sep: "Дедлайны недели" }, { cat: "finance", title: "Создать финансовый план", preview: "Финансы", meta: "29 июл.", badge: "Просрочено 50 дней" }, { cat: "study", title: "Деплой бота на VPS", preview: "Учёба", meta: "6 авг.", badge: "Просрочено 42 дня" },
    { sep: "Ещё" }, { cat: "other", title: "Привычки", preview: "отметить за сегодня · изменить список" }, { cat: "other", title: "Рефлексия", preview: "дневник с мыслями" },
  ] }));
  const kpis = box("H", { name: "KPI", gap: 12 }); for (const [l, v, h] of [["Всего дел", "6", "цели + задачи"], ["Выполнено", "1 / 6", "закрытых дел"], ["Средний прогресс", "56%", "доля закрытых подзадач"], ["Просрочено", "3", "требует внимания сегодня"]]) { const k = kpi(l, v, h); kpis.appendChild(k); fillW(k); }
  const review = box("V", { name: "Вечерний обзор", gap: 12, pad: 16, radius: 16, fill: "surface/1", stroke: "border/default" }); review.appendChild(text("Вечерний обзор", { font: "display", size: 16 })); review.appendChild(text("Сделано 1 · Фокус 0 мин · Привычки 0 / 5 · Фокус дня 0 / 0", { size: 13, color: "text/muted" })); const ta = box("H", { pad: [10, 12, 10, 12], radius: 8, fill: "surface/2", stroke: "border/default" }); ta.appendChild(text("Что получилось, что мешало, что завтра первым", { size: 14, color: "text/subtle" })); review.appendChild(ta); fillW(ta);
  s1.appendChild(contentPane([hero({ button: "Новая задача" }), hint("caution", "Просрочено 3: самое старое — «Создать финансовый план». Перенеси на завтра и сделай первым.", "Перенести на завтра"), hint("info", "В работе 5 задач — больше 3 одновременно редко доходят до конца.", "Открыть доску →"), review, kpis], 844));
  // --- Мой день 375 ---
  const s2 = box("V", { name: "Мой день · 375", gap: 0, w: 375, h: 812, fill: "bg/1", clip: true }); p.appendChild(s2); placeRight(p, s2, 120);
  const lp2 = listPane({ header: { title: "Четверг, 17 сентября", subtitle: "5 пар · 3 дедлайнов", search: false }, rows: [ { sep: "Пары" }, { cat: "work", title: "Алгоритмы и структуры данных", preview: "Лек · онлайн", meta: "08:00" }, { cat: "projects", title: "Экономика", preview: "Лек · 5219", meta: "11:40" }, { sep: "Дедлайны недели" }, { cat: "finance", title: "Создать финансовый план", preview: "Финансы", meta: "29 июл.", badge: "Просрочено 50 дней" }, { cat: "study", title: "Деплой бота на VPS", preview: "Учёба", meta: "6 авг.", badge: "Просрочено 42 дня" }, { sep: "Ещё" }, { cat: "other", title: "Привычки", preview: "отметить за сегодня" }, { cat: "other", title: "Рефлексия", preview: "дневник с мыслями" } ] });
  lp2.resize(375, 740); lp2.strokes = []; s2.appendChild(lp2);
  const nav = box("H", { name: "Mobile nav (glass)", gap: 0, pad: [4, 6, 4, 6], radius: 16, fill: "glass/bg", stroke: "glass/border", justify: "SPACE_BETWEEN" }); for (const l of ["Мой день", "Календарь", "Список", "Доска", "Спорт", "Финансы"]) { const it = railItem({ label: l, active: l === "Мой день" }); it.resize(56, it.height); nav.appendChild(it); } const navWrap = box("H", { pad: [8, 12, 12, 12] }); navWrap.appendChild(nav); fillW(nav); s2.appendChild(navWrap); fillW(navWrap);
  // --- Список 1280 ---
  const s3 = box("H", { name: "Список · 1280", gap: 0, w: 1280, h: 800, fill: "bg/0", clip: true }); p.appendChild(s3); placeRight(p, s3, 120);
  s3.appendChild(rail("Список"));
  s3.appendChild(listPane({ header: { title: "Список", subtitle: "5 открытых · просрочено 3", placeholder: "Поиск по делам" }, rows: [ { cat: "study", title: "Деплой бота на VPS", preview: "Учёба · 1/3 подзадач", meta: "6 авг.", badge: "Просрочено 42 дня" }, { cat: "health", title: "Массанабор 90 дней", preview: "Здоровье · 1/2 подзадач", meta: "31 окт.", badge: "через 44 дня" }, { cat: "study", title: "Путь к AI-инженерингу", preview: "Учёба · 1/2 подзадач", meta: "1 июн.", active: true }, { cat: "finance", title: "Создать финансовый план", preview: "Финансы · 2/2 подзадач", meta: "29 июл.", badge: "Просрочено 50 дней" }, { cat: "finance", title: "Сформировать подушку для поездки", preview: "Финансы", meta: "26 авг.", badge: "Просрочено 22 дня" } ] }));
  const card = box("V", { name: "Task detail (pane)", gap: 14, pad: 20, radius: 16, fill: "surface/1", stroke: "border/default" });
  card.appendChild(text("Путь к AI-инженерингу", { font: "display", size: 22 })); card.appendChild(text("Цель · 1 из 2 подзадач · 50%", { size: 13, color: "text/muted" }));
  const fields = box("H", { gap: 12 }); for (const [l, v] of [["Статус", "В работе"], ["Приоритет", "B · важно"], ["Дедлайн", "1 июня 2027"], ["Повтор", "Не повторять"]]) { const f = box("V", { gap: 4 }); f.appendChild(text(l, { size: 11, color: "text/muted" })); const inp = box("H", { pad: [8, 10, 8, 10], radius: 8, fill: "surface/2", stroke: "border/default" }); inp.appendChild(text(v, { size: 14 })); f.appendChild(inp); fillW(inp); fields.appendChild(f); fillW(f); } card.appendChild(fields); fillW(fields);
  card.appendChild(text("Подзадачи · чек-лист", { font: "display", size: 16 }));
  for (const [t, d] of [["Пройти курс по ML", true], ["Собрать pet-проект", false]]) { const r = box("H", { gap: 10, pad: [8, 10, 8, 10], radius: 8, fill: "surface/2", align: "CENTER" }); const cb = figma.createRectangle(); cb.resize(18, 18); cb.cornerRadius = 5; if (d) fill(cb, "accent/default"); else { cb.fills = []; stroke(cb, "border/strong"); } r.appendChild(cb); r.appendChild(text(t, { size: 14, color: d ? "text/muted" : "text/primary" })); card.appendChild(r); fillW(r); }
  const links = box("H", { gap: 8 }); for (const [l, tone] of [["после · Деплой бота на VPS", "nebula"], ["часть · Массанабор 90 дней", "plasma"]]) { const c = box("H", { pad: [3, 8, 3, 8], radius: 4, fill: tone + "/bg" }); c.appendChild(text(l, { font: "semi", size: 11, color: tone + "/fg" })); links.appendChild(c); } card.appendChild(text("Связи", { font: "display", size: 16 })); card.appendChild(links);
  s3.appendChild(contentPane([card], 844));
  log("Экраны: «Мой день · 1280», «Мой день · 375», «Список · 1280»", "ok");
}

// ---------- 5. Foundations: свотчи ----------
async function stepFoundations() {
  const p = await page("Foundations");
  await loadFonts(); V = V || (await varIndex());
  removeByName(p, "Foundations · Noir");
  const root = box("V", { name: "Foundations · Noir", gap: 24, pad: 32, fill: "bg/0", radius: 16 }); p.appendChild(root); placeRight(p, root, 200);
  root.appendChild(text("Aurum Noir v0.4 — цвета (Color · Dark)", { font: "display", size: 20 }));
  const groups = { "Фон и поверхности": ["bg/0", "bg/1", "surface/1", "surface/2", "surface/3"], "Акцент": ["accent/default", "accent/hover", "accent/soft", "accent/text", "focus/ring"], "Космос": ["plasma/fg", "plasma/bg", "nebula/fg", "nebula/bg", "ember/fg", "comet/fg", "star/fg"], "Семантика": ["danger/fg", "warning/fg", "caution/fg", "ok/fg", "info/fg"], "Категории": ["category/study-fill", "category/personal-fill", "category/work-fill", "category/projects-fill", "category/health-fill", "category/finance-fill", "category/home-fill", "category/family-fill", "category/rest-fill", "category/other-fill"], "Диаграммы": ["chart/1", "chart/2", "chart/3", "chart/4", "chart/5", "chart/6"] };
  for (const [g, names] of Object.entries(groups)) {
    const row = box("V", { gap: 8 }); row.appendChild(text(g, { font: "semi", size: 11, caps: true, color: "text/muted" }));
    const sw = box("H", { gap: 8 });
    for (const n of names) { const cell = box("V", { gap: 6, align: "CENTER" }); const r = figma.createRectangle(); r.resize(72, 48); r.cornerRadius = 10; fill(r, n); stroke(r, "border/default"); cell.appendChild(r); cell.appendChild(text(n, { size: 10, color: "text/muted" })); sw.appendChild(cell); }
    row.appendChild(sw); root.appendChild(row);
  }
  log("Foundations · Noir: свотчи привязаны к переменным", "ok");
}

// ---------- runner ----------
const STEPS = { vars: stepVars, fix: stepFix, components: stepComponents, screens: stepScreens, foundations: stepFoundations };
figma.ui.onmessage = async (msg) => {
  if (msg.type !== "run") return;
  const order = msg.step === "all" ? ["vars", "fix", "components", "screens", "foundations"] : [msg.step];
  for (const s of order) {
    try { log("— " + s + " —"); await STEPS[s](); }
    catch (e) { log("Ошибка в " + s + ": " + (e && e.message ? e.message : String(e)), "err"); break; }
  }
  done();
};
