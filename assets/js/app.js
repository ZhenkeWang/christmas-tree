/* ============================================================
   A Christmas tree made of light — 2026
   Vanilla canvas 2D. No dependencies, works from a static host.
   ============================================================ */
(() => {
  'use strict';

  /* ---------------- tiny helpers ---------------- */

  const $ = (sel, root = document) => root.querySelector(sel);
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutBack = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const mulberry32 = (seed) => {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const MAX_NAME = 12;
  const NAME_FAMILY = '"MaShanZheng", "STKaiti", "KaiTi", "Kaiti SC", "Songti SC", serif';
  const SCRIPT_FAMILY = '"GreatVibes", "Snell Roundhand", "Apple Chancery", "Segoe Script", cursive';
  const LATIN_FAMILY = '"Cinzel", "Times New Roman", serif';

  /* ---------------- element refs ---------------- */

  const canvas = $('#scene');
  const ctx = canvas.getContext('2d', { alpha: false });
  const body = document.body;
  const intro = $('#intro');
  const form = $('#nameForm');
  const input = $('#nameInput');
  const field = $('#field');
  const errorEl = $('#nameError');
  const igniteBtn = $('#igniteBtn');
  const stageUI = $('#stageUI');
  const stageTitle = $('#stageTitle');
  const saveBtn = $('#saveBtn');
  const shareBtn = $('#shareBtn');
  const againBtn = $('#againBtn');
  const modal = $('#posterModal');
  const posterImg = $('#posterImg');
  const posterDownload = $('#posterDownload');
  const posterClose = $('#posterClose');
  const toastEl = $('#toast');

  const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const finePointer = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);

  /* ---------------- state ---------------- */

  const state = {
    name: '',
    phase: 'intro', // 'intro' | 'lit'
    litAt: 0,
    ignite: 0,
    stageReady: false,
    burstDone: false,
    angle: 0,
    vel: 0,
    pitch: 0,
    pitchTarget: 0,
    ptr: { tx: 0, ty: 0 },
    px: 0,
    py: 0,
    drag: { active: false, id: null, lastX: 0, lastY: 0, lastT: 0, moved: 0, t0: 0 },
    bursts: [],
    modalOpen: false,
    lastFocus: null,
    posterBusy: false,
    poster: { url: null, blob: null, name: '' },
    lastT: 0,
  };

  let W = 390;
  let H = 844;
  let DPR = 1;
  let mainScene = null;
  let rafId = 0;
  let introTimer = 0;
  let resizeTimer = 0;
  let toastTimer = 0;

  /* ---------------- palettes ---------------- */

  const LEAF_COLORS = [
    { rgb: '63,230,160', w: 0.34 },
    { rgb: '47,208,143', w: 0.26 },
    { rgb: '102,232,182', w: 0.16 },
    { rgb: '255,210,122', w: 0.15 },
    { rgb: '255,230,166', w: 0.09 },
  ];
  const BULB_COLORS = [
    { rgb: '255,210,122', w: 0.34 },
    { rgb: '255,230,176', w: 0.17 },
    { rgb: '255,246,222', w: 0.15 },
    { rgb: '255,104,82', w: 0.14 },
    { rgb: '96,240,168', w: 0.12 },
    { rgb: '150,216,255', w: 0.08 },
  ];
  const ORB_COLORS = [
    { hex: '#e23a48', glow: '255,110,100', w: 0.33 },
    { hex: '#f3c068', glow: '255,214,140', w: 0.27 },
    { hex: '#fff0d2', glow: '255,240,210', w: 0.2 },
    { hex: '#1fa774', glow: '80,230,170', w: 0.14 },
    { hex: '#5a94e0', glow: '140,190,255', w: 0.06 },
  ];

  const pickWeighted = (rnd, arr) => {
    let sum = 0;
    for (let i = 0; i < arr.length; i++) sum += arr[i].w;
    let r = rnd() * sum;
    for (let i = 0; i < arr.length; i++) {
      r -= arr[i].w;
      if (r <= 0) return i;
    }
    return arr.length - 1;
  };

  /* ---------------- sprite factory ---------------- */

  const SPR = {};

  function makeGlow(rgb, size, hot) {
    hot = hot || '255,255,250';
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, 'rgba(' + hot + ',0.96)');
    grad.addColorStop(0.14, 'rgba(' + rgb + ',0.82)');
    grad.addColorStop(0.36, 'rgba(' + rgb + ',0.34)');
    grad.addColorStop(0.66, 'rgba(' + rgb + ',0.08)');
    grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function makeSoft(rgb, size, inner) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, 'rgba(' + rgb + ',' + inner + ')');
    grad.addColorStop(0.45, 'rgba(' + rgb + ',' + inner * 0.62 + ')');
    grad.addColorStop(0.78, 'rgba(' + rgb + ',' + inner * 0.18 + ')');
    grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function makeStarSprite(size, rgb, hot) {
    rgb = rgb || '255,240,200';
    hot = hot || '255,255,250';
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const r = size / 2;
    const halo = g.createRadialGradient(r, r, 0, r, r, r);
    halo.addColorStop(0, 'rgba(' + rgb + ',0.5)');
    halo.addColorStop(0.5, 'rgba(' + rgb + ',0.12)');
    halo.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, size, size);

    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, 'rgba(' + hot + ',1)');
    grad.addColorStop(0.2, 'rgba(' + rgb + ',0.94)');
    grad.addColorStop(0.55, 'rgba(' + rgb + ',0.28)');
    grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    const k = r * 0.14;
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(r, 0);
    g.quadraticCurveTo(r + k, r - k, size, r);
    g.quadraticCurveTo(r + k, r + k, r, size);
    g.quadraticCurveTo(r - k, r + k, 0, r);
    g.quadraticCurveTo(r - k, r - k, r, 0);
    g.closePath();
    g.fill();
    return c;
  }

  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mixRgb(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t),
    ];
  }
  const rgbStr = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';

  function makeOrb(hex) {
    const size = 96;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const base = hexRgb(hex);
    const white = [255, 250, 238];
    const dark = [26, 12, 6];
    const grad = g.createRadialGradient(size * 0.38, size * 0.33, size * 0.02, size * 0.5, size * 0.5, size * 0.52);
    grad.addColorStop(0, rgbStr(mixRgb(base, white, 0.82)));
    grad.addColorStop(0.18, rgbStr(mixRgb(base, white, 0.42)));
    grad.addColorStop(0.48, rgbStr(base));
    grad.addColorStop(0.8, rgbStr(mixRgb(base, dark, 0.58)));
    grad.addColorStop(1, rgbStr(mixRgb(base, dark, 0.82)));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(size / 2, size / 2, size * 0.46, 0, TAU);
    g.fill();

    // rim light, bottom-right
    g.strokeStyle = 'rgba(255,236,200,0.26)';
    g.lineWidth = size * 0.018;
    g.beginPath();
    g.arc(size / 2, size / 2, size * 0.42, 0.15, 1.55);
    g.stroke();

    // specular
    const spec = g.createRadialGradient(size * 0.34, size * 0.28, 0, size * 0.34, size * 0.28, size * 0.17);
    spec.addColorStop(0, 'rgba(255,255,250,0.95)');
    spec.addColorStop(0.4, 'rgba(255,252,240,0.45)');
    spec.addColorStop(1, 'rgba(255,250,235,0)');
    g.fillStyle = spec;
    g.beginPath();
    g.arc(size * 0.34, size * 0.28, size * 0.17, 0, TAU);
    g.fill();
    return c;
  }

  function initSprites() {
    SPR.leaf = LEAF_COLORS.map((c) => makeGlow(c.rgb, 64, '236,255,242'));
    SPR.bulb = BULB_COLORS.map((c) => makeGlow(c.rgb, 96, '255,252,240'));
    SPR.bulbCore = makeGlow('255,240,205', 64, '255,255,252');
    SPR.orb = ORB_COLORS.map((c) => makeOrb(c.hex));
    SPR.orbGlow = ORB_COLORS.map((c) => makeGlow(c.glow, 96, c.glow));
    SPR.flake = makeGlow('255,248,235', 64, '255,255,255');
    SPR.flakeSoft = makeSoft('255,246,232', 64, 0.55);
    SPR.star = makeStarSprite(64, '255,240,200', '255,255,250');
    SPR.starSmall = makeStarSprite(48, '255,246,220', '255,255,250');
    SPR.flare = makeStarSprite(96, '255,236,192', '255,252,240');
    SPR.warm = makeSoft('255,190,110', 160, 0.55);
    SPR.starGlow = makeGlow('255,204,120', 128, '255,250,235');
    SPR.auroraTeal = makeSoft('40,160,125', 160, 0.5);
    SPR.auroraWarm = makeSoft('200,150,80', 160, 0.5);
    SPR.auroraBlue = makeSoft('45,105,140', 160, 0.5);
    SPR.bokeh = [
      makeSoft('255,214,150', 128, 0.5),
      makeSoft('255,240,215', 128, 0.45),
      makeSoft('120,230,190', 128, 0.4),
      makeSoft('160,205,255', 128, 0.35),
    ];
    SPR.starDot = makeGlow('255,244,220', 32, '255,255,255');
  }

  /* ---------------- text art ---------------- */

  const scratch = document.createElement('canvas').getContext('2d');

  function fitTitleSize(text, family, weight, base, maxW, spacingRatio) {
    let size = base;
    const glyphs = Array.from(text);
    for (let i = 0; i < 7; i++) {
      scratch.font = weight + ' ' + size + 'px ' + family;
      let w = 0;
      for (let j = 0; j < glyphs.length; j++) w += scratch.measureText(glyphs[j]).width;
      w += spacingRatio * size * Math.max(0, glyphs.length - 1);
      if (w <= maxW) break;
      size *= (maxW / w) * 0.994;
    }
    return Math.max(16, Math.floor(size * 10) / 10);
  }

  function buildTextArt(text, opts) {
    const family = opts.family;
    const weight = opts.weight || 400;
    const size = opts.size;
    const spacing = opts.spacing || 0;
    const pr = opts.pr || 1.5;
    const glyphs = Array.from(text);
    const font = weight + ' ' + size + 'px ' + family;

    scratch.font = font;
    const items = glyphs.map((ch) => {
      const m = scratch.measureText(ch);
      return {
        ch,
        adv: m.width,
        asc: m.actualBoundingBoxAscent || 0,
        desc: m.actualBoundingBoxDescent || 0,
      };
    });
    let advW = 0;
    for (let i = 0; i < items.length; i++) advW += items[i].adv;
    advW += spacing * Math.max(0, items.length - 1);
    const ascent = Math.max(size * 0.72, ...items.map((it) => it.asc));
    const descent = Math.max(size * 0.22, ...items.map((it) => it.desc));
    const padX = size * 0.55;
    const padTop = size * 0.6;
    const padBottom = size * 0.55;
    const w = Math.ceil(advW + padX * 2);
    const h = Math.ceil(ascent + descent + padTop + padBottom);
    const baselineY = padTop + ascent;

    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * pr));
    c.height = Math.max(1, Math.round(h * pr));
    const g = c.getContext('2d');
    g.scale(pr, pr);

    const drawRun = (target, x0, baseY, mode) => {
      target.font = font;
      target.textAlign = 'left';
      target.textBaseline = 'alphabetic';
      let cx = x0;
      for (let i = 0; i < items.length; i++) {
        if (mode === 'stroke') target.strokeText(items[i].ch, cx, baseY);
        else target.fillText(items[i].ch, cx, baseY);
        cx += items[i].adv + spacing;
      }
    };

    // 1) dark depth copy, slightly lower — gives the lettering a lifted, 3D feel
    g.fillStyle = 'rgba(52,26,6,0.92)';
    drawRun(g, padX, baselineY + size * 0.06, 'fill');

    // 2) warm halo + gold gradient fill
    const gold = g.createLinearGradient(0, baselineY - ascent, 0, baselineY + descent);
    gold.addColorStop(0, '#fffbea');
    gold.addColorStop(0.16, '#ffedbc');
    gold.addColorStop(0.36, '#f8ce80');
    gold.addColorStop(0.52, '#e2a64e');
    gold.addColorStop(0.66, '#b9792f');
    gold.addColorStop(0.82, '#f2cd84');
    gold.addColorStop(1, '#d59c48');
    g.save();
    g.shadowColor = 'rgba(255,188,92,0.68)';
    g.shadowBlur = size * 0.36 * pr;
    g.shadowOffsetY = size * 0.05 * pr;
    g.fillStyle = gold;
    drawRun(g, padX, baselineY, 'fill');
    g.restore();
    g.fillStyle = gold;
    drawRun(g, padX, baselineY, 'fill');

    // 3) foil shading (top light, bottom bronze) clipped to the glyphs
    const hc = document.createElement('canvas');
    hc.width = c.width;
    hc.height = c.height;
    const hg = hc.getContext('2d');
    hg.scale(pr, pr);
    hg.fillStyle = '#ffffff';
    drawRun(hg, padX, baselineY, 'fill');
    hg.globalCompositeOperation = 'source-in';
    const foil = hg.createLinearGradient(0, baselineY - ascent, 0, baselineY + descent);
    foil.addColorStop(0, 'rgba(255,255,255,0.8)');
    foil.addColorStop(0.18, 'rgba(255,255,255,0.2)');
    foil.addColorStop(0.42, 'rgba(255,255,255,0)');
    foil.addColorStop(0.72, 'rgba(86,42,8,0.22)');
    foil.addColorStop(1, 'rgba(42,20,4,0.5)');
    hg.fillStyle = foil;
    hg.fillRect(0, 0, w, h);
    g.drawImage(hc, 0, 0, w, h);

    // 4) fine glint around the edges
    g.save();
    g.strokeStyle = 'rgba(255,247,220,0.34)';
    g.lineWidth = Math.max(0.7, size * 0.011);
    drawRun(g, padX, baselineY, 'stroke');
    g.restore();

    const temp = document.createElement('canvas');
    temp.width = c.width;
    temp.height = c.height;

    return {
      canvas: c,
      temp,
      w,
      h,
      contentW: advW,
      padX,
      baselineY,
      ascent,
      descent,
      pr,
      seed: ((text.length * 37 + size * 0.13) % 1 + 1) % 1,
    };
  }

  function fitTextSize(text, family, weight, base, maxW, spacingRatio) {
    return fitTitleSize(text, family, weight, base, maxW, spacingRatio);
  }

  function buildTitleArts(name, L, opts) {
    opts = opts || {};
    const pr = opts.pr || 1.5;
    const nameSpacingRatio = 0.04;
    const nameSize = fitTextSize(name, NAME_FAMILY, 400, L.nameBase, L.nameMaxW, nameSpacingRatio);
    const nameArt = buildTextArt(name, {
      family: NAME_FAMILY,
      weight: 400,
      size: nameSize,
      spacing: nameSize * nameSpacingRatio,
      pr,
    });

    const scriptText = 'Merry Christmas';
    const scriptSpacingRatio = 0.006;
    const scriptSize = fitTextSize(scriptText, SCRIPT_FAMILY, 400, L.scriptBase, L.scriptMaxW, scriptSpacingRatio);
    const scriptArt = buildTextArt(scriptText, {
      family: SCRIPT_FAMILY,
      weight: 400,
      size: scriptSize,
      spacing: scriptSize * scriptSpacingRatio,
      pr,
    });

    // sparkles drifting around the lettering
    const rnd = mulberry32(0xC0FFEE + name.length * 131);
    const sparkles = [];
    const addSparkles = (art, baseline, key, n) => {
      const left = L.tcx - art.contentW / 2;
      const right = L.tcx + art.contentW / 2;
      const top = baseline - art.ascent;
      const bottom = baseline + art.descent;
      const sideMax = Math.min(38, L.W * 0.075);
      for (let i = 0; i < n; i++) {
        let x;
        let y;
        if (i < n * 0.55) {
          const leftSide = i % 2 === 0;
          x = (leftSide ? left : right) + (leftSide ? -1 : 1) * (6 + rnd() * sideMax);
          y = top + rnd() * (bottom - top);
        } else {
          x = L.tcx + (rnd() * 2 - 1) * Math.min(art.contentW * 0.6, L.W * 0.42);
          y = top - 8 - rnd() * Math.min(28, L.H * 0.032);
        }
        sparkles.push({
          x: clamp(x, 12, L.W - 12),
          y: clamp(y, 12, L.H - 12),
          size: 5 + rnd() * 9,
          ph: rnd() * TAU,
          sp: 0.7 + rnd() * 1.7,
          a: 0.42 + rnd() * 0.52,
          key,
        });
      }
    };
    addSparkles(nameArt, L.nameBaseline, 'nameP', 5);
    addSparkles(scriptArt, L.scriptBaseline, 'scriptP', 8);

    return { name: nameArt, script: scriptArt, sparkles, nameSize, scriptSize };
  }

  /* ---------------- layout ---------------- */

  function computeLayout(width, height, safeTop, safeBottom) {
    const landscape = width / height >= 1.15;
    const compact = landscape && height < 580;
    const st = clamp(safeTop || 0, 0, height * 0.12);
    const sb = clamp(safeBottom || 0, 0, height * 0.12);
    const L = { W: width, H: height, landscape, compact, st, sb };

    if (compact) {
      // Phone in landscape: tree on the left, lettering + toolbar on the right.
      L.cx = width * 0.26;
      L.tcx = width * 0.74;
      L.baseY = height * 0.9;
      L.treeH = Math.min(height * 0.72, width * 0.4);
      L.baseR = Math.min(width * 0.16, L.treeH * 0.38, 150);
      L.nameBase = Math.min(height * 0.155, width * 0.07, 80);
      L.scriptBase = Math.min(height * 0.13, width * 0.068, 76);
      L.nameBaseline = height * 0.4;
      L.scriptBaseline = height * 0.63;
      L.nameMaxW = Math.max(160, width * 0.52 - 36);
      L.scriptMaxW = L.nameMaxW;
    } else if (landscape) {
      L.cx = width / 2;
      L.tcx = width / 2;
      L.baseY = height * 0.638;
      L.treeH = Math.min(height * 0.5, width * 0.86, 620);
      L.baseR = Math.min(width * 0.23, L.treeH * 0.46, 285);
      L.nameBase = Math.min(width * 0.07, height * 0.1, 104);
      L.scriptBase = Math.min(width * 0.075, height * 0.115, 118);
      L.scriptBaseline = Math.min(height * 0.867 - sb, height - sb - 110 - 0.16 * L.scriptBase);
      L.nameBaseline = L.scriptBaseline - 0.72 * L.scriptBase - 0.12 * L.nameBase - 10;
      L.nameMaxW = width * 0.78;
      L.scriptMaxW = width * 0.8;
    } else {
      L.cx = width / 2;
      L.tcx = width / 2;
      L.baseY = height * 0.655;
      L.treeH = Math.min(height * 0.52, width * 1.06);
      L.baseR = Math.min(width * 0.335, L.treeH * 0.4);
      L.nameBaseline = height * 0.752;
      L.scriptBaseline = height * 0.872;
      L.nameBase = Math.min(width * 0.135, height * 0.068, 108);
      L.scriptBase = Math.min(width * 0.13, height * 0.08, 124);
      L.nameMaxW = width * 0.86;
      L.scriptMaxW = width * 0.86;

      // 给刘海屏 / 底部指示条让位：标题上移，树略缩，避免被 Home 条和工具栏压住
      if (sb > 0 || st > 0) {
        const lift = sb * 0.96;
        L.baseY -= lift * 0.75;
        L.nameBaseline -= lift;
        L.scriptBaseline -= lift;
      }
    }

    if (!L.compact) {
      // 保证星星顶部始终留在安全区下方
      const minTop = st + 8;
      const starTop = L.baseY - 1.23 * L.treeH;
      if (starTop < minTop) L.treeH = Math.max(120, L.treeH - (minTop - starTop) / 1.23);
    }

    L.camD = Math.max(L.treeH * 1.9, L.baseR * 4.5, 300);
    return L;
  }

  /* ---------------- backgrounds ---------------- */

  function buildBackground(L, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(L.W * dpr));
    c.height = Math.max(1, Math.round(L.H * dpr));
    const g = c.getContext('2d');
    g.scale(dpr, dpr);

    const lg = g.createLinearGradient(0, 0, 0, L.H);
    lg.addColorStop(0, '#03120f');
    lg.addColorStop(0.45, '#061c17');
    lg.addColorStop(0.8, '#031310');
    lg.addColorStop(1, '#010706');
    g.fillStyle = lg;
    g.fillRect(0, 0, L.W, L.H);

    // emerald halo behind the tree
    const hx = L.cx;
    const hy = L.baseY - L.treeH * 0.44;
    const hr = Math.max(L.W, L.H) * 0.64;
    const rg = g.createRadialGradient(hx, hy, 0, hx, hy, hr);
    rg.addColorStop(0, 'rgba(32,120,90,0.5)');
    rg.addColorStop(0.34, 'rgba(17,68,53,0.34)');
    rg.addColorStop(0.68, 'rgba(7,30,24,0.14)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, L.W, L.H);

    // warm pool near the ground
    const gy = L.baseY + L.baseR * 0.12;
    const gr = Math.max(L.baseR * 4.2, L.W * 0.52);
    const gg = g.createRadialGradient(hx, gy, 0, hx, gy, gr);
    gg.addColorStop(0, 'rgba(120,84,34,0.3)');
    gg.addColorStop(0.45, 'rgba(56,42,20,0.14)');
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gg;
    g.fillRect(0, 0, L.W, L.H);

    // a whisper of haze at the horizon
    const hz = g.createLinearGradient(0, L.baseY - L.H * 0.12, 0, L.H);
    hz.addColorStop(0, 'rgba(8,26,21,0)');
    hz.addColorStop(0.55, 'rgba(6,22,18,0.32)');
    hz.addColorStop(1, 'rgba(1,6,5,0.62)');
    g.fillStyle = hz;
    g.fillRect(0, 0, L.W, L.H);
    return c;
  }

  function buildVignette(L, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(L.W * dpr));
    c.height = Math.max(1, Math.round(L.H * dpr));
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const cx = L.W / 2;
    const cy = L.H * 0.46;
    const r0 = Math.min(L.W, L.H) * 0.3;
    const r1 = Math.hypot(L.W, L.H) * 0.62;
    const rg = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.62, 'rgba(0,0,0,0)');
    rg.addColorStop(0.86, 'rgba(0,0,0,0.26)');
    rg.addColorStop(1, 'rgba(0,0,0,0.58)');
    g.fillStyle = rg;
    g.fillRect(0, 0, L.W, L.H);
    return c;
  }

  /* ---------------- field: everything that lives in the scene ---------------- */

  function buildField(L) {
    const rnd = mulberry32(0x5EED2026);
    const u = L.treeH / 480;
    const field = { items: [], wires: [], snow: [], snowBig: [], stars: [], bokeh: [], dust: [] };

    // --- foliage: tiny glowing needles forming the cone (with interior volume)
    for (let i = 0; i < 640; i++) {
      const t = clamp(1 - Math.pow(rnd(), 0.72), 0.015, 0.975);
      const theta = rnd() * TAU;
      const interior = rnd() < 0.36;
      const rMul = interior ? 0.3 + rnd() * 0.58 : 0.9 + rnd() * 0.2;
      const r = L.baseR * Math.pow(1 - t, 1.14) * rMul;
      const y = -t * L.treeH + (rnd() - 0.5) * L.treeH * 0.012;
      const ci = pickWeighted(rnd, LEAF_COLORS);
      const spark = rnd() < 0.075;
      const size = (interior ? 0.7 + rnd() * 0.8 : 1.1 + rnd() * 1.3) * u * (spark ? 1.8 : 1);
      field.items.push({
        kind: 'leaf',
        x: Math.sin(theta) * r,
        y,
        z: Math.cos(theta) * r,
        spr: SPR.leaf[ci],
        size,
        a: (interior ? 0.22 : 0.34) + rnd() * 0.32,
        ph: rnd() * TAU,
        sp: 0.6 + rnd() * 1.6,
        th: rnd() * 0.3,
        t,
        spark,
      });
    }

    // --- light bulbs: four helical strings + a light scatter
    const strands = [
      { turns: 3.15, off: 0.4 },
      { turns: 2.8, off: TAU * 0.25 + 0.2 },
      { turns: 3.35, off: TAU * 0.5 + 0.6 },
      { turns: 2.95, off: TAU * 0.75 + 0.1 },
    ];
    const addBulb = (t, theta, rMul, sizeMul) => {
      const r = L.baseR * Math.pow(1 - t, 1.14) * rMul;
      const ci = pickWeighted(rnd, BULB_COLORS);
      const size = (2.3 + rnd() * 1.9) * u * (sizeMul || 1);
      field.items.push({
        kind: 'bulb',
        x: Math.sin(theta) * r,
        y: -t * L.treeH + (rnd() - 0.5) * 5 * u,
        z: Math.cos(theta) * r,
        spr: SPR.bulb[ci],
        size,
        a: 0.6 + rnd() * 0.3,
        ph: rnd() * TAU,
        sp: 1.1 + rnd() * 2.2,
        th: 0.04 + rnd() * 0.64,
        t,
        flare: rnd() < 0.24,
      });
    };
    for (let k = 0; k < strands.length; k++) {
      const sd = strands[k];
      const n = 42;
      for (let j = 0; j < n; j++) {
        const t = 0.045 + (j / (n - 1)) * 0.915 + (rnd() - 0.5) * 0.006;
        const theta = sd.off + t * sd.turns * TAU + (rnd() - 0.5) * 0.08;
        addBulb(t, theta, 1.015, 1);
      }
    }
    for (let i = 0; i < 16; i++) {
      addBulb(0.1 + rnd() * 0.82, rnd() * TAU, 0.96 + rnd() * 0.08, 0.86);
    }

    // --- ornaments: glass baubles scattered on the cone
    for (let i = 0; i < 38; i++) {
      const t = 0.05 + Math.pow(rnd(), 1.28) * 0.82;
      const theta = rnd() * TAU;
      const rMul = 1.02 + rnd() * 0.03;
      const r = L.baseR * Math.pow(1 - t, 1.14) * rMul;
      const ci = pickWeighted(rnd, ORB_COLORS);
      const size = (6.2 + rnd() * 5.8) * u * (t < 0.25 ? 1.08 : 1);
      field.items.push({
        kind: 'orb',
        x: Math.sin(theta) * r,
        y: -t * L.treeH,
        z: Math.cos(theta) * r,
        spr: SPR.orb[ci],
        glow: SPR.orbGlow[ci],
        size,
        th: 0.08 + rnd() * 0.4,
        ph: rnd() * TAU,
        sp: 0.7 + rnd() * 0.9,
      });
    }

    // --- thin golden wire spirals
    for (let k = 0; k < 4; k++) {
      const turns = 3.6 + k * 0.35;
      const off = k * (TAU / 4) + 0.35;
      const pts = [];
      const n = 72;
      for (let j = 0; j <= n; j++) {
        const t = 0.035 + (j / n) * 0.935;
        const theta = off + t * turns * TAU;
        const r = L.baseR * Math.pow(1 - t, 1.14) * 1.012;
        pts.push({ x: Math.sin(theta) * r, y: -t * L.treeH, z: Math.cos(theta) * r, t });
      }
      field.wires.push({ pts, phase: rnd() * TAU });
    }

    // --- snow
    const ws = clamp(L.W / 390, 1, 2.0);
    for (let i = 0; i < 78; i++) {
      const ed = rnd();
      field.snow.push({
        x0: rnd(),
        y0: rnd(),
        sp: 0.018 + 0.05 * ed,
        sw: 0.5 + 1.6 * rnd(),
        amp: 0.012 + 0.035 * rnd(),
        size: (0.85 + 1.5 * ed) * ws,
        a: 0.32 + 0.55 * ed,
        depth: 0.4 + 0.6 * rnd(),
        ph: rnd() * TAU,
        drift: (rnd() - 0.5) * 0.03,
      });
    }
    for (let i = 0; i < 10; i++) {
      field.snowBig.push({
        x0: rnd(),
        y0: rnd(),
        sp: 0.012 + 0.022 * rnd(),
        sw: 0.3 + 0.5 * rnd(),
        amp: 0.015 + 0.03 * rnd(),
        size: (3.4 + 3.6 * rnd()) * ws,
        a: 0.1 + 0.12 * rnd(),
        depth: 0.7 + 0.3 * rnd(),
        ph: rnd() * TAU,
        drift: (rnd() - 0.5) * 0.02,
      });
    }

    // --- far stars
    const ss = clamp(L.W / 390, 0.8, 1.6);
    for (let i = 0; i < 86; i++) {
      field.stars.push({
        x: rnd(),
        y: rnd() * 0.82,
        r: (0.5 + 1.2 * Math.pow(rnd(), 1.5)) * ss,
        a: 0.3 + 0.6 * rnd(),
        ph: rnd() * TAU,
        sp: 0.5 + 1.8 * rnd(),
        warm: rnd() < 0.35,
      });
    }

    // --- bokeh
    for (let i = 0; i < 13; i++) {
      field.bokeh.push({
        x: rnd(),
        y: rnd(),
        d: (38 + 130 * rnd()) * clamp(L.W / 390, 0.8, 1.6),
        a: 0.045 + 0.075 * rnd(),
        ci: Math.floor(rnd() * 4),
        ph: rnd() * TAU,
        sp: 0.15 + 0.35 * rnd(),
        dx: (rnd() - 0.5) * 0.05,
        dy: (rnd() - 0.5) * 0.04,
      });
    }

    // --- gold dust rising around the tree
    for (let i = 0; i < 26; i++) {
      field.dust.push({
        nx: rnd() * 2 - 1,
        off: rnd(),
        sp: 0.014 + 0.03 * rnd(),
        sw: 0.4 + 0.9 * rnd(),
        ph: rnd() * TAU,
        tw: 1.2 + 2.6 * rnd(),
        size: (0.7 + 1.4 * rnd()) * u,
        a: 0.25 + 0.5 * rnd(),
      });
    }

    return field;
  }

  /* ---------------- scene assembly ---------------- */

  function makeScene(width, height, name, opts) {
    opts = opts || {};
    const dpr = opts.dpr || 1;
    const L = computeLayout(width, height, opts.safeTop || 0, opts.safeBottom || 0);
    const field = buildField(L);
    L.field = field;
    const bg = buildBackground(L, dpr);
    const vig = buildVignette(L, dpr);
    const arts = name ? buildTitleArts(name, L, { pr: opts.artPR || 1.5 }) : null;
    return { W: width, H: height, L, field, bg, vig, arts, name };
  }

  /* ---------------- projection ---------------- */

  function makeView(view) {
    return {
      ya: view.ya,
      pi: view.pi,
      px: view.px || 0,
      py: view.py || 0,
      cy: Math.cos(view.ya),
      sy: Math.sin(view.ya),
      cp: Math.cos(view.pi),
      sp: Math.sin(view.pi),
    };
  }

  function projectP(x, y, z, L, V, out) {
    const x1 = x * V.cy - z * V.sy;
    const z1 = x * V.sy + z * V.cy;
    const y1 = y * V.cp - z1 * V.sp;
    const z2 = y * V.sp + z1 * V.cp;
    const f = L.camD / (L.camD - z2);
    out.sx = L.cx + x1 * f;
    out.sy = L.baseY + y1 * f;
    out.sz = z2;
    out.sf = f;
    return out;
  }

  /* ---------------- drawing: atmosphere ---------------- */

  function drawAurora(c, scene, env, V) {
    const L = scene.L;
    const t = env.time;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const s = Math.max(L.W, L.H);
    c.globalAlpha = 0.26;
    c.drawImage(
      SPR.auroraTeal,
      L.W * (0.18 + 0.06 * Math.sin(t * 0.05)) - s * 0.5,
      L.H * (0.26 + 0.04 * Math.cos(t * 0.07)) - s * 0.5,
      s,
      s
    );
    c.globalAlpha = 0.18;
    c.drawImage(
      SPR.auroraWarm,
      L.W * (0.86 + 0.04 * Math.cos(t * 0.045)) - s * 0.46,
      L.H * (0.72 + 0.03 * Math.sin(t * 0.06)) - s * 0.46,
      s * 0.92,
      s * 0.92
    );
    c.globalAlpha = 0.14;
    c.drawImage(
      SPR.auroraBlue,
      L.W * (0.72 + 0.05 * Math.sin(t * 0.04 + 1.7)) - s * 0.42,
      L.H * (0.12 + 0.03 * Math.cos(t * 0.055 + 0.6)) - s * 0.42,
      s * 0.84,
      s * 0.84
    );
    c.restore();
  }

  function drawStars(c, scene, env, V) {
    const L = scene.L;
    const t = env.time;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < L.field.stars.length; i++) {
      const s = L.field.stars[i];
      const tw = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
      const d = s.r * 7;
      c.globalAlpha = clamp(s.a * tw, 0, 1);
      c.drawImage(SPR.starDot, s.x * L.W - d / 2 + V.px * 6, s.y * L.H - d / 2 + V.py * 4, d, d);
    }
    c.restore();
  }

  function drawBokeh(c, scene, env, V) {
    const L = scene.L;
    const t = env.time;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < L.field.bokeh.length; i++) {
      const b = L.field.bokeh[i];
      const x = (b.x + Math.sin(t * b.sp + b.ph) * 0.02 + b.dx) * L.W + V.px * 18;
      const y = (b.y + Math.cos(t * b.sp * 0.8 + b.ph) * 0.018 + b.dy) * L.H + V.py * 12;
      c.globalAlpha = clamp(b.a * (0.72 + 0.28 * Math.sin(t * b.sp * 1.3 + b.ph)), 0, 1);
      c.drawImage(SPR.bokeh[b.ci], x - b.d / 2, y - b.d / 2, b.d, b.d);
    }
    c.restore();
  }

  function drawGround(c, scene, env, V) {
    const L = scene.L;
    const ign = env.ignite;
    if (ign <= 0.002) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.translate(L.cx, L.baseY + L.baseR * 0.08);
    c.scale(1, 0.3);
    const R = L.baseR * 2.7;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, 'rgba(255,204,128,' + 0.26 * ign + ')');
    g.addColorStop(0.32, 'rgba(140,200,160,' + 0.1 * ign + ')');
    g.addColorStop(0.62, 'rgba(70,120,95,' + 0.05 * ign + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, R, 0, TAU);
    c.fill();
    c.restore();
  }

  function drawTreeGlow(c, scene, env, V) {
    const L = scene.L;
    const ign = env.ignite;
    if (ign <= 0.002) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.2 * ign;
    const d = L.treeH * 1.45;
    c.drawImage(SPR.auroraTeal, L.cx - d / 2, L.baseY - L.treeH * 0.6 - d / 2, d, d);
    c.globalAlpha = 0.1 * ign;
    const d2 = L.treeH * 0.8;
    c.drawImage(SPR.warm, L.cx - d2 / 2, L.baseY - L.treeH * 0.36 - d2 / 2, d2, d2);
    c.restore();
  }

  /* ---------------- drawing: tree ---------------- */

  function drawWires(c, scene, env, V) {
    const L = scene.L;
    const ign = env.ignite;
    if (ign <= 0.01) return;
    const t = env.time;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const p0 = { sx: 0, sy: 0, sz: 0, sf: 1 };
    const p1 = { sx: 0, sy: 0, sz: 0, sf: 1 };
    for (let k = 0; k < L.field.wires.length; k++) {
      const wire = L.field.wires[k];
      const pts = wire.pts;
      const gate = smoothstep(0, 0.34, ign);

      // faint wide under-glow, one path
      c.beginPath();
      for (let j = 0; j < pts.length; j++) {
        projectP(pts[j].x, pts[j].y, pts[j].z, L, V, p0);
        if (j === 0) c.moveTo(p0.sx, p0.sy);
        else c.lineTo(p0.sx, p0.sy);
      }
      c.strokeStyle = 'rgba(255,212,138,' + 0.055 * gate + ')';
      c.lineWidth = 3.6;
      c.stroke();

      // bright segments, depth-shaded
      for (let j = 0; j < pts.length - 1; j++) {
        projectP(pts[j].x, pts[j].y, pts[j].z, L, V, p0);
        projectP(pts[j + 1].x, pts[j + 1].y, pts[j + 1].z, L, V, p1);
        const dep = clamp((p0.sz + L.baseR * 1.15) / (L.baseR * 2.3), 0, 1);
        const tw = 0.72 + 0.28 * Math.sin(t * 1.2 + pts[j].t * 9 + wire.phase);
        const topFade = 0.34 + 0.66 * smoothstep(0.94, 0.62, pts[j].t);
        c.globalAlpha = clamp((0.1 + 0.3 * dep) * tw * gate * topFade, 0, 1);
        c.strokeStyle = 'rgb(255,214,140)';
        c.lineWidth = (0.85 + 0.5 * dep) * Math.max(0.85, p0.sf);
        c.beginPath();
        c.moveTo(p0.sx, p0.sy);
        c.lineTo(p1.sx, p1.sy);
        c.stroke();
      }
    }
    c.restore();
  }

  function drawItems(c, scene, env, V, list) {
    const L = scene.L;
    const t = env.time;
    const ign = env.ignite;
    const items = L.field.items;
    list.length = 0;
    for (let i = 0; i < items.length; i++) {
      projectP(items[i].x, items[i].y, items[i].z, L, V, items[i]);
      list.push(items[i]);
    }
    list.sort((a, b) => a.sz - b.sz);

    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (it.kind === 'leaf') {
        const gate = smoothstep(it.th, it.th + 0.24, ign);
        if (gate <= 0.002) continue;
        const dep = clamp((it.sz + L.baseR * 1.15) / (L.baseR * 2.3), 0, 1);
        const tw = 0.55 + 0.45 * Math.sin(t * it.sp + it.ph);
        const topFade = 0.46 + 0.54 * smoothstep(0.96, 0.72, it.t);
        const d = it.size * it.sf * 8.5;
        c.globalAlpha = clamp(it.a * gate * (0.45 + 0.55 * dep) * (0.55 + 0.45 * tw) * topFade, 0, 1);
        c.drawImage(it.spr, it.sx - d / 2, it.sy - d / 2, d, d);
      } else if (it.kind === 'bulb') {
        const gate = smoothstep(it.th, it.th + 0.2, ign);
        if (gate <= 0.002) continue;
        const dep = clamp((it.sz + L.baseR * 1.15) / (L.baseR * 2.3), 0, 1);
        const tw = 0.68 + 0.32 * Math.sin(t * it.sp + it.ph);
        const flash = Math.pow(Math.max(0, Math.sin(t * it.sp * 0.5 + it.ph * 1.3)), 9);
        const wave = Math.pow(Math.max(0, Math.sin(t * 1.25 - it.t * 5.2 + it.ph * 0.25)), 14);
        const topFade = 0.4 + 0.6 * smoothstep(0.94, 0.64, it.t);
        const gd = it.size * it.sf * 12;
        c.globalAlpha = clamp((it.a * gate * (0.5 + 0.5 * dep) * (0.62 + 0.38 * tw) * 0.84 + flash * 0.14) * topFade, 0, 1);
        c.drawImage(it.spr, it.sx - gd / 2, it.sy - gd / 2, gd, gd);

        const cd = it.size * it.sf * 3.3;
        c.globalAlpha = clamp(gate * (0.72 + 0.28 * tw + 0.5 * flash + 0.55 * wave) * (0.68 + 0.32 * topFade), 0, 1);
        c.drawImage(SPR.bulbCore, it.sx - cd / 2, it.sy - cd / 2, cd, cd);

        if (it.flare) {
          const fa = gate * (0.12 + 0.8 * flash + 0.3 * wave) * (0.5 + 0.5 * dep) * topFade;
          if (fa > 0.02) {
            const fd = it.size * it.sf * (11 + 7 * flash);
            c.save();
            c.translate(it.sx, it.sy);
            c.rotate(t * 0.3 + it.ph);
            c.globalAlpha = clamp(fa, 0, 1);
            c.drawImage(SPR.flare, -fd / 2, -fd / 2, fd, fd);
            c.restore();
          }
        }
      } else {
        // ornament
        const gate = smoothstep(it.th, it.th + 0.28, ign);
        if (gate <= 0.002) continue;
        const dep = clamp((it.sz + L.baseR * 1.15) / (L.baseR * 2.3), 0, 1);
        const tw = 0.7 + 0.3 * Math.sin(t * it.sp + it.ph);
        const a = gate * (0.6 + 0.4 * dep);
        const gd = it.size * it.sf * 8;
        c.globalAlpha = clamp(0.38 * a * tw, 0, 1);
        c.drawImage(it.glow, it.sx - gd / 2, it.sy - gd / 2, gd, gd);

        c.globalCompositeOperation = 'source-over';
        const od = it.size * it.sf * 2.05;
        c.globalAlpha = clamp(a, 0, 1);
        c.drawImage(it.spr, it.sx - od / 2, it.sy - od / 2, od, od);
        c.globalCompositeOperation = 'lighter';

        if (dep > 0.55) {
          const gl = it.size * it.sf * (0.5 + 0.35 * tw);
          const gx = it.sx - it.size * it.sf * 0.34;
          const gy = it.sy - it.size * it.sf * 0.36;
          c.globalAlpha = clamp(0.5 * a * tw, 0, 1);
          c.drawImage(SPR.star, gx - gl / 2, gy - gl / 2, gl, gl);
        }
      }
    }
    c.restore();
  }

  function drawDust(c, scene, env, V) {
    const L = scene.L;
    const t = env.time;
    const ign = env.ignite;
    if (ign <= 0.01) return;
    const top = L.baseY - L.treeH * 1.12;
    const bot = L.baseY + L.baseR * 0.35;
    const span = bot - top;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < L.field.dust.length; i++) {
      const d = L.field.dust[i];
      const yy = bot - (((t * d.sp + d.off) % 1) + 1) % 1 * span;
      const xx = L.cx + d.nx * L.baseR * 2.25 + Math.sin(t * d.sw + d.ph) * 14 * (L.treeH / 480) + V.px * 8;
      const tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * d.tw + d.ph), 2);
      const size = d.size * (7 + 4 * tw);
      c.globalAlpha = clamp(d.a * tw * (0.25 + 0.75 * ign), 0, 1);
      c.drawImage(SPR.starSmall, xx - size / 2, yy - size / 2, size, size);
    }
    c.restore();
  }

  function starPath(c, outer, inner, rot) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (rot || 0) + i * (Math.PI / 5);
      const rad = i % 2 === 0 ? outer : inner;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
  }

  function drawTopper(c, scene, env, V) {
    const L = scene.L;
    const ign = env.ignite;
    const grow = clamp((ign - 0.28) / 0.6, 0, 1);
    if (grow <= 0.001) return;
    const g = easeOutBack(grow);
    const proj = { sx: 0, sy: 0, sz: 0, sf: 1 };
    projectP(0, -L.treeH * 1.035, 0, L, V, proj);
    const t = env.time;
    const pulse = 0.9 + 0.1 * Math.sin(t * 1.8) + 0.03 * Math.sin(t * 5.3);
    const R = L.treeH * 0.118 * g * pulse;

    c.save();
    c.globalCompositeOperation = 'lighter';
    let d = R * 8;
    c.globalAlpha = clamp(0.46 * g, 0, 1);
    c.drawImage(SPR.starGlow, proj.sx - d / 2, proj.sy - d / 2, d, d);

    c.save();
    c.translate(proj.sx, proj.sy);
    c.rotate(t * 0.12 + 0.3);
    c.globalAlpha = clamp(0.13 * g * pulse, 0, 1);
    d = R * 10;
    c.drawImage(SPR.flare, -d / 2, -d / 2, d, d);
    c.restore();

    c.save();
    c.translate(proj.sx, proj.sy);
    c.rotate(t * -0.18 - 0.5);
    c.globalAlpha = clamp(0.11 * g, 0, 1);
    d = R * 6.5;
    c.drawImage(SPR.star, -d / 2, -d / 2, d, d);
    c.restore();
    c.restore();

    // star body
    c.save();
    c.translate(proj.sx, proj.sy);
    c.rotate(Math.sin(t * 0.9) * 0.07);
    c.save();
    c.translate(0, R * 0.075);
    starPath(c, R * 1.0, R * 0.44);
    c.fillStyle = 'rgba(76,40,10,0.9)';
    c.fill();
    c.restore();

    const grad = c.createLinearGradient(0, -R, 0, R);
    grad.addColorStop(0, '#fffdf3');
    grad.addColorStop(0.28, '#ffecb8');
    grad.addColorStop(0.55, '#f6c26c');
    grad.addColorStop(0.8, '#db9e48');
    grad.addColorStop(1, '#a96a28');
    c.save();
    c.shadowColor = 'rgba(255,206,120,0.92)';
    c.shadowBlur = R * 0.75;
    starPath(c, R, R * 0.44);
    c.fillStyle = grad;
    c.fill();
    c.restore();
    starPath(c, R, R * 0.44);
    c.strokeStyle = 'rgba(255,248,222,0.7)';
    c.lineWidth = Math.max(1, R * 0.026);
    c.stroke();

    // facet lines
    c.save();
    c.globalAlpha = 0.35;
    c.strokeStyle = 'rgba(255,250,230,0.9)';
    c.lineWidth = Math.max(0.8, R * 0.018);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * (TAU / 5);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92);
      c.stroke();
    }
    c.restore();

    const cg = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.6);
    cg.addColorStop(0, 'rgba(255,255,250,0.95)');
    cg.addColorStop(0.4, 'rgba(255,236,190,0.35)');
    cg.addColorStop(1, 'rgba(255,220,160,0)');
    c.fillStyle = cg;
    c.beginPath();
    c.arc(0, 0, R * 0.6, 0, TAU);
    c.fill();
    c.restore();

    // orbiting sparkles
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = t * 0.55 + i * (TAU / 6);
      const rr = R * (1.25 + 0.35 * Math.sin(t * 0.8 + i * 1.7));
      const x = proj.sx + Math.cos(a) * rr * 1.25;
      const y = proj.sy + Math.sin(a) * rr * 0.72;
      const tw = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.3 + i * 1.9), 2);
      const sd = R * (0.32 + 0.22 * tw) * 2;
      c.globalAlpha = clamp(g * tw * 0.9, 0, 1);
      c.drawImage(SPR.star, x - sd / 2, y - sd / 2, sd, sd);
    }
    c.restore();
  }

  /* ---------------- drawing: snow, bursts, title ---------------- */

  function drawSnow(c, scene, env, V) {
    const L = scene.L;
    const t = env.time;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const drawOne = (f, big) => {
      let y = (f.y0 + t * f.sp) % 1;
      if (y < 0) y += 1;
      let x = (f.x0 + Math.sin(t * f.sw + f.ph) * f.amp + t * f.drift) % 1;
      if (x < 0) x += 1;
      const edge = smoothstep(0, 0.07, y) * (1 - smoothstep(0.93, 1, y));
      if (edge <= 0.001) return;
      const sx = x * L.W + V.px * L.W * 0.014 * f.depth;
      const sy = y * L.H + V.py * L.H * 0.012 * f.depth;
      const d = f.size * (big ? 7.5 : 5.4) * (0.72 + 0.5 * f.depth);
      c.globalAlpha = clamp(f.a * edge, 0, 1);
      c.drawImage(big ? SPR.flakeSoft : SPR.flake, sx - d / 2, sy - d / 2, d, d);
    };
    for (let i = 0; i < L.field.snowBig.length; i++) drawOne(L.field.snowBig[i], true);
    for (let i = 0; i < L.field.snow.length; i++) drawOne(L.field.snow[i], false);
    c.restore();
  }

  function drawBursts(c, scene, env) {
    if (!env.bursts || !env.bursts.length) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < env.bursts.length; i++) {
      const p = env.bursts[i];
      const k = clamp(p.life / p.max, 0, 1);
      const a = Math.pow(k, 0.65) * p.a;
      if (a <= 0.01) continue;
      const s = p.size * (0.5 + 0.8 * k);
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.globalAlpha = clamp(a, 0, 1);
      c.drawImage(p.spr, -s / 2, -s / 2, s, s);
      c.restore();
    }
    c.restore();
  }

  function drawArt(c, art, x, y, time, reduced) {
    if (reduced) {
      c.drawImage(art.canvas, x, y, art.w, art.h);
      return;
    }
    const tc = art.temp.getContext('2d');
    const cw = art.canvas.width;
    const ch = art.canvas.height;
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.globalCompositeOperation = 'source-over';
    tc.clearRect(0, 0, cw, ch);
    tc.drawImage(art.canvas, 0, 0);
    tc.globalCompositeOperation = 'source-atop';

    // diagonal glint sweeping across the foil lettering
    const bandW = cw * 0.3;
    const p = ((time * 0.13 + art.seed) % 1 + 1) % 1;
    const bx = -bandW + p * (cw + bandW * 2);
    const band = tc.createLinearGradient(bx - bandW, ch, bx + bandW, 0);
    band.addColorStop(0, 'rgba(255,255,240,0)');
    band.addColorStop(0.45, 'rgba(255,255,240,0.16)');
    band.addColorStop(0.5, 'rgba(255,255,240,0.86)');
    band.addColorStop(0.56, 'rgba(255,255,240,0.16)');
    band.addColorStop(1, 'rgba(255,255,240,0)');
    tc.fillStyle = band;
    tc.fillRect(0, 0, cw, ch);

    // a second, fainter glint half a cycle later
    const p2 = (p + 0.5) % 1;
    const bx2 = -bandW + p2 * (cw + bandW * 2);
    const band2 = tc.createLinearGradient(bx2 - bandW * 0.7, ch, bx2 + bandW * 0.7, 0);
    band2.addColorStop(0, 'rgba(255,255,240,0)');
    band2.addColorStop(0.5, 'rgba(255,255,240,0.34)');
    band2.addColorStop(1, 'rgba(255,255,240,0)');
    tc.fillStyle = band2;
    tc.fillRect(0, 0, cw, ch);

    tc.globalCompositeOperation = 'source-over';
    c.drawImage(art.temp, x, y, art.w, art.h);
  }

  function drawTitle(c, scene, env) {
    const L = scene.L;
    const arts = scene.arts;
    if (!arts || !env.showTitle) return;
    const t = env.time;
    const nameP = clamp(env.nameP || 0, 0, 1);
    const scriptP = clamp(env.scriptP || 0, 0, 1);
    if (nameP <= 0.001 && scriptP <= 0.001) return;

    // warm aura behind the words
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.2 * nameP;
    const d = Math.max(arts.name.contentW, arts.script.contentW) * 1.7;
    c.drawImage(SPR.warm, L.tcx - d / 2, (L.nameBaseline + L.scriptBaseline) / 2 - d * 0.5, d, d);
    c.restore();

    const drawLayer = (art, baseline, p) => {
      if (p <= 0.001) return;
      const x = L.tcx - art.contentW / 2 - art.padX;
      const y = baseline - art.baselineY;
      const cx = L.tcx;
      const cy = baseline - art.ascent * 0.35;
      const s = 0.955 + 0.045 * p;
      c.save();
      c.globalAlpha = clamp(p, 0, 1);
      c.translate(cx, cy + (1 - p) * L.H * 0.025);
      c.scale(s, s);
      c.translate(-cx, -cy);
      drawArt(c, art, x, y, t, env.reduced);
      c.restore();
    };
    drawLayer(arts.name, L.nameBaseline, nameP);
    drawLayer(arts.script, L.scriptBaseline, scriptP);

    // twinkles around the lettering
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < arts.sparkles.length; i++) {
      const s = arts.sparkles[i];
      const p = s.key === 'nameP' ? nameP : scriptP;
      if (p <= 0.001) continue;
      const tw = 0.32 + 0.68 * Math.pow(0.5 + 0.5 * Math.sin(t * s.sp + s.ph), 2);
      const size = s.size * (0.8 + 0.35 * tw) * (0.8 + 0.2 * p);
      const yy = s.y + Math.sin(t * s.sp * 0.7 + s.ph) * 4;
      c.save();
      c.translate(s.x, yy);
      c.rotate(t * s.sp * 0.3 + s.ph);
      c.globalAlpha = clamp(s.a * tw * p, 0, 1);
      c.drawImage(SPR.star, -size / 2, -size / 2, size, size);
      c.restore();
    }
    c.restore();
  }

  function drawSpaced(c, text, centerX, y, spacing) {
    const chars = Array.from(text);
    let w = 0;
    for (let i = 0; i < chars.length; i++) w += c.measureText(chars[i]).width + (i < chars.length - 1 ? spacing : 0);
    let x = centerX - w / 2;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (let i = 0; i < chars.length; i++) {
      c.fillText(chars[i], x, y);
      x += c.measureText(chars[i]).width + spacing;
    }
    return w;
  }

  function drawFooter(c, scene, env) {
    const L = scene.L;
    if (!env.footer || L.compact) return;
    const size = clamp(L.W * 0.02, 11, 23);
    const y = L.H * 0.953;
    c.save();
    c.font = '400 ' + size + 'px ' + LATIN_FAMILY;
    c.fillStyle = 'rgba(233,192,121,0.68)';
    c.shadowColor = 'rgba(0,0,0,0.55)';
    c.shadowBlur = 8;
    c.shadowOffsetY = 1;
    const tw = drawSpaced(c, '25 · 12 · 2026', L.tcx, y, size * 0.44);
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(233,192,121,0.3)';
    c.lineWidth = 1;
    const gap = size * 1.1;
    const len = Math.min(L.W * 0.1, 84);
    c.beginPath();
    c.moveTo(L.tcx - tw / 2 - gap - len, y);
    c.lineTo(L.tcx - tw / 2 - gap, y);
    c.stroke();
    c.beginPath();
    c.moveTo(L.tcx + tw / 2 + gap, y);
    c.lineTo(L.tcx + tw / 2 + gap + len, y);
    c.stroke();
    c.restore();
  }

  /* ---------------- master draw ---------------- */

  function drawScene(c, scene, env) {
    const L = scene.L;
    const V = makeView(env.view);
    c.save();
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.drawImage(scene.bg, 0, 0, L.W, L.H);
    drawAurora(c, scene, env, V);
    drawStars(c, scene, env, V);
    drawBokeh(c, scene, env, V);
    drawGround(c, scene, env, V);
    drawTreeGlow(c, scene, env, V);
    if (env.ignite > 0.002) {
      drawWires(c, scene, env, V);
      drawItems(c, scene, env, V, drawList);
      drawDust(c, scene, env, V);
      drawTopper(c, scene, env, V);
    }
    drawSnow(c, scene, env, V);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.drawImage(scene.vig, 0, 0, L.W, L.H);
    if (env.showTitle) drawTitle(c, scene, env);
    drawBursts(c, scene, env);
    if (env.footer) drawFooter(c, scene, env);
    c.restore();
  }

  const drawList = [];

  /* ---------------- poster ---------------- */

  function posterFilename(name) {
    const safe = String(name).replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '');
    return 'merry-christmas-' + (safe || 'friend') + '.png';
  }

  function createPosterCanvas(name, width, height, opts) {
    opts = opts || {};
    const pw = width || 1080;
    const ph = height || 1440;
    const c = document.createElement('canvas');
    c.width = pw;
    c.height = ph;
    const g = c.getContext('2d');
    g.fillStyle = '#020908';
    g.fillRect(0, 0, pw, ph);
    const scene = makeScene(pw, ph, name, { dpr: 1, artPR: opts.artPR || 1.6, footer: true });
    const env = {
      time: 9.6,
      ignite: 1,
      nameP: 1,
      scriptP: 1,
      showTitle: true,
      reduced: true,
      footer: true,
      view: { ya: 0.46, pi: 0.075, px: 0, py: 0 },
      bursts: [],
    };
    drawScene(g, scene, env);
    return c;
  }

  function posterBlob(name) {
    const c = createPosterCanvas(name, 1080, 1440);
    return new Promise((resolve, reject) => {
      try {
        c.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Could not encode poster'));
        }, 'image/png');
      } catch (err) {
        reject(err);
      }
    });
  }

  async function openPoster() {
    if (state.phase !== 'lit' || state.modalOpen || state.posterBusy) return;
    state.posterBusy = true;
    saveBtn.setAttribute('aria-busy', 'true');
    try {
      const blob = await posterBlob(state.name);
      showPosterModal(blob);
    } catch (err) {
      showToast('卡片生成失败了，请再试一次');
    } finally {
      state.posterBusy = false;
      saveBtn.removeAttribute('aria-busy');
    }
  }

  function showPosterModal(blob) {
    state.lastFocus = document.activeElement;
    if (state.poster.url) {
      try { URL.revokeObjectURL(state.poster.url); } catch (e) { /* noop */ }
    }
    const url = URL.createObjectURL(blob);
    state.poster = { url, blob, name: state.name };
    posterImg.src = url;
    posterImg.alt = state.name + ' 的圣诞祝福卡片';
    posterDownload.href = url;
    posterDownload.download = posterFilename(state.name);
    modal.hidden = false;
    state.modalOpen = true;
    setInert(stageUI, true);
    requestAnimationFrame(() => {
      try { posterClose.focus({ preventScroll: true }); } catch (e) { posterClose.focus(); }
    });
  }

  function closeModal(restoreFocus) {
    if (!state.modalOpen) return;
    state.modalOpen = false;
    modal.hidden = true;
    if (state.phase === 'lit' && state.stageReady) setInert(stageUI, false);
    if (state.poster.url) {
      try { URL.revokeObjectURL(state.poster.url); } catch (e) { /* noop */ }
      state.poster.url = null;
    }
    state.poster.blob = null;
    posterImg.removeAttribute('src');
    if (restoreFocus !== false) {
      const f = state.lastFocus;
      if (f && typeof f.focus === 'function') {
        try { f.focus({ preventScroll: true }); } catch (e) { /* noop */ }
      }
    }
    state.lastFocus = null;
  }

  /* ---------------- sharing ---------------- */

  function shareUrl(name) {
    try {
      if (location.protocol === 'file:') return null;
      const u = new URL(location.href);
      u.search = '';
      u.hash = '';
      u.searchParams.set('name', name);
      return u.toString();
    } catch (e) {
      return null;
    }
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  async function handleShare() {
    if (state.phase !== 'lit' || !state.name) return;
    const url = shareUrl(state.name);
    const title = state.name + ' 的圣诞树 · Merry Christmas';
    const text = '我把今夜的星光留给你，点开看看这棵只属于你的圣诞树 ✨';

    if (navigator.share) {
      try {
        let file = null;
        try {
          if (url) {
            const blob = await posterBlob(state.name);
            const f = new File([blob], posterFilename(state.name), { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [f] })) file = f;
          }
        } catch (e) { /* share link only */ }
        if (file) await navigator.share({ files: [file], title, text, url });
        else await navigator.share(url ? { title, text, url } : { title, text });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        // fall through to copy
      }
    }

    if (!url) {
      showToast('请先点「保存卡片」，把图片发给朋友吧');
      return;
    }
    const ok = await copyText(text + '\n' + url);
    if (ok) showToast('链接已复制，去微信粘贴发给朋友吧');
    else showToast('当前浏览器不支持分享，请先保存卡片再发送');
  }

  /* ---------------- toast ---------------- */

  function showToast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), ms || 2800);
  }

  /* ---------------- form & intro ---------------- */

  function cleanName(raw) {
    let s = String(raw == null ? '' : raw)
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const chars = Array.from(s);
    if (chars.length > MAX_NAME) s = chars.slice(0, MAX_NAME).join('').trim();
    return s;
  }

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.classList.add('is-visible');
    input.setAttribute('aria-invalid', 'true');
    field.classList.remove('is-shaking');
    // restart the shake
    void field.offsetWidth;
    field.classList.add('is-shaking');
  }

  function hideError() {
    errorEl.textContent = '';
    errorEl.classList.remove('is-visible');
    input.removeAttribute('aria-invalid');
    field.classList.remove('is-shaking');
  }

  function setInert(el, on) {
    if ('inert' in el) el.inert = !!on;
    if (on) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }

  function updateUrl(name) {
    try {
      const u = new URL(location.href);
      u.searchParams.set('name', name);
      u.searchParams.delete('skip');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) { /* file:// or sandboxed */ }
  }

  async function ensureFonts(name) {
    if (!document.fonts || typeof document.fonts.load !== 'function') return;
    const tasks = [];
    try {
      tasks.push(document.fonts.load('400 64px "GreatVibes"', 'Merry Christmas'));
      tasks.push(document.fonts.load('400 64px "MaShanZheng"', name || '圣诞快乐'));
      tasks.push(document.fonts.load('400 16px "Cinzel"', 'MERRY CHRISTMAS'));
    } catch (e) { /* noop */ }
    const all = Promise.all(tasks.map((p) => Promise.resolve(p).catch(() => null)));
    await Promise.race([all, new Promise((res) => setTimeout(res, 1800))]);
  }

  function startLit(name) {
    if (state.phase === 'lit') return;
    clearTimeout(introTimer);
    state.name = name;
    state.phase = 'lit';
    state.stageReady = false;
    state.burstDone = false;
    state.bursts.length = 0;
    state.ignite = 0;
    state.litAt = performance.now() / 1000 + 0.05;
    hideError();
    stageTitle.textContent = name + ' · Merry Christmas';
    document.title = name + ' 的圣诞树 · Merry Christmas';
    body.classList.add('is-lit');
    intro.classList.add('is-leaving');
    intro.setAttribute('aria-hidden', 'true');
    setInert(stageUI, true);
    stageUI.setAttribute('aria-hidden', 'true');
    if (document.activeElement === input) input.blur();
    rebuildScene();
    updateUrl(name);
    ensureFonts(name).then(() => {
      if (state.name === name && state.phase === 'lit') rebuildScene();
    });
    introTimer = setTimeout(() => {
      if (state.phase === 'lit') {
        intro.hidden = true;
        intro.classList.remove('is-leaving');
      }
    }, 1150);
  }

  function backToIntro() {
    clearTimeout(introTimer);
    closeModal(false);
    state.phase = 'intro';
    state.stageReady = false;
    state.burstDone = false;
    state.bursts.length = 0;
    state.ignite = 0;
    stageTitle.textContent = '';
    document.title = '点亮你的专属圣诞树 · Merry Christmas';
    body.classList.remove('is-lit');
    setInert(stageUI, true);
    stageUI.setAttribute('aria-hidden', 'true');
    intro.hidden = false;
    intro.removeAttribute('aria-hidden');
    intro.classList.remove('is-leaving');
    hideError();
    input.value = state.name;
    setTimeout(() => {
      if (state.phase === 'intro') {
        try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
      }
    }, 420);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.phase !== 'intro') return;
    const raw = input.value;
    if (Array.from(cleanName(raw)).length > MAX_NAME) {
      showError('名字最多 ' + MAX_NAME + ' 个字，短一点更好看');
      input.focus();
      return;
    }
    const name = cleanName(raw);
    if (!name) {
      showError('先写下名字，圣诞树才会亮起来');
      try { input.focus(); } catch (err) { /* noop */ }
      return;
    }
    startLit(name);
  });

  input.addEventListener('input', () => {
    if (errorEl.classList.contains('is-visible')) hideError();
  });

  /* ---------------- canvas interaction ---------------- */

  canvas.addEventListener('pointerdown', (e) => {
    if (state.phase !== 'lit' || state.modalOpen) return;
    if (e.button !== undefined && e.button !== 0) return;
    state.drag.active = true;
    state.drag.id = e.pointerId;
    state.drag.lastX = e.clientX;
    state.drag.lastY = e.clientY;
    state.drag.lastT = performance.now();
    state.drag.t0 = performance.now();
    state.drag.moved = 0;
    state.vel = 0;
    body.classList.add('is-dragging');
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
  });

  window.addEventListener('pointermove', (e) => {
    const w = window.innerWidth || W;
    const h = window.innerHeight || H;
    state.ptr.tx = clamp(((e.clientX / w) - 0.5) * 2, -1, 1);
    state.ptr.ty = clamp(((e.clientY / h) - 0.5) * 2, -1, 1);

    if (state.drag.active && e.pointerId === state.drag.id) {
      const now = performance.now();
      const dt = Math.max(8, now - state.drag.lastT) / 1000;
      const dx = e.clientX - state.drag.lastX;
      const dy = e.clientY - state.drag.lastY;
      state.drag.lastX = e.clientX;
      state.drag.lastY = e.clientY;
      state.drag.lastT = now;
      state.drag.moved += Math.abs(dx) + Math.abs(dy);
      state.angle += dx * 0.0072;
      const inst = (dx * 0.0072) / dt;
      state.vel = lerp(state.vel, clamp(inst, -7, 7), 0.55);
      state.pitch = clamp(state.pitch + dy * 0.0026, -0.24, 0.24);
      state.pitchTarget = state.pitch;
      e.preventDefault();
    }
  }, { passive: false });

  function endDrag(e, cancelled) {
    if (!state.drag.active || (e && e.pointerId !== state.drag.id)) return;
    const moved = state.drag.moved;
    const dur = performance.now() - state.drag.t0;
    const wasTouch = e && e.pointerType && e.pointerType !== 'mouse';
    state.drag.active = false;
    state.drag.id = null;
    body.classList.remove('is-dragging');
    if (e && e.pointerType && e.pointerType !== 'mouse') {
      state.ptr.tx = 0;
      state.ptr.ty = 0;
    }
    if (!cancelled && moved < 9 && dur < 420 && state.phase === 'lit' && !state.modalOpen && e) {
      spawnBurst(e.clientX, e.clientY, 14, 170);
    }
    if (wasTouch) {
      // nothing else; parallax resets above
    }
    try { if (e && canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
  }

  window.addEventListener('pointerup', (e) => endDrag(e, false));
  window.addEventListener('pointercancel', (e) => endDrag(e, true));

  window.addEventListener('blur', () => {
    state.ptr.tx = 0;
    state.ptr.ty = 0;
    if (state.drag.active) {
      state.drag.active = false;
      state.drag.id = null;
      body.classList.remove('is-dragging');
    }
  });

  document.addEventListener('mouseleave', () => {
    state.ptr.tx = 0;
    state.ptr.ty = 0;
  });

  function spawnBurst(x, y, count, power) {
    const sprs = [SPR.star, SPR.starSmall];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const sp = (0.3 + Math.random() * 0.95) * power;
      const life = 0.55 + Math.random() * 0.9;
      state.bursts.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - power * 0.16,
        life,
        max: life,
        size: 5 + Math.random() * 9,
        a: 0.55 + Math.random() * 0.45,
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 5,
        spr: sprs[Math.random() < 0.4 ? 1 : 0],
      });
    }
    if (state.bursts.length > 180) state.bursts.splice(0, state.bursts.length - 180);
  }

  /* ---------------- buttons & modal ---------------- */

  saveBtn.addEventListener('click', () => {
    if (state.modalOpen) return;
    openPoster();
  });

  shareBtn.addEventListener('click', () => {
    handleShare();
  });

  againBtn.addEventListener('click', () => {
    backToIntro();
  });

  posterDownload.addEventListener('click', () => {
    setTimeout(() => showToast('若没有自动保存，长按图片保存即可', 2600), 700);
  });

  posterClose.addEventListener('click', () => closeModal(true));

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal(true);
  });

  document.addEventListener('keydown', (e) => {
    if (state.modalOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal(true);
        return;
      }
      if (e.key === 'Tab') {
        const focusables = [posterDownload, posterClose];
        const idx = focusables.indexOf(document.activeElement);
        if (idx === -1) {
          e.preventDefault();
          posterClose.focus();
        } else if (e.shiftKey && idx === 0) {
          e.preventDefault();
          posterClose.focus();
        } else if (!e.shiftKey && idx === focusables.length - 1) {
          e.preventDefault();
          posterDownload.focus();
        }
      }
      return;
    }
    if (state.phase !== 'lit') return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      state.angle += dir * 0.18;
      state.vel = clamp(state.vel + dir * 0.9, -5, 5);
      e.preventDefault();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const dir = e.key === 'ArrowUp' ? -1 : 1;
      state.pitchTarget = clamp(state.pitchTarget + dir * 0.06, -0.24, 0.24);
      state.pitch = state.pitchTarget;
      e.preventDefault();
    }
  });

  /* ---------------- animation loop ---------------- */

  function rebuildScene() {
    W = Math.max(280, window.innerWidth || 390);
    H = Math.max(420, window.innerHeight || 844);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    let safeTop = 0;
    let safeBottom = 0;
    try {
      const cs = getComputedStyle(document.documentElement);
      safeTop = parseFloat(cs.getPropertyValue('--safe-top')) || 0;
      safeBottom = parseFloat(cs.getPropertyValue('--safe-bottom')) || 0;
    } catch (e) { /* noop */ }
    mainScene = makeScene(W, H, state.name, {
      dpr: DPR,
      artPR: Math.max(1.5, Math.min(2, DPR)),
      safeTop,
      safeBottom,
    });
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function frame(nowMs) {
    rafId = requestAnimationFrame(frame);
    const t = nowMs / 1000;
    const dt = state.lastT ? Math.min(0.05, Math.max(0.001, t - state.lastT)) : 0.016;
    state.lastT = t;
    if (!mainScene) return;

    const isLit = state.phase === 'lit';
    const lt = isLit ? t - state.litAt : 0;

    // ignition progress
    const target = isLit ? easeOutCubic(clamp(lt / 1.85, 0, 1)) : 0;
    state.ignite += (target - state.ignite) * (1 - Math.exp(-dt * 8));
    if (state.ignite < 0.0005) state.ignite = 0;

    // pointer parallax
    const ptx = state.drag.active ? 0 : state.ptr.tx;
    const pty = state.drag.active ? 0 : state.ptr.ty;
    const k = 1 - Math.exp(-dt * 3.6);
    state.px += (ptx - state.px) * k;
    state.py += (pty - state.py) * k;

    // auto rotation + inertia + pitch ease
    if (!state.drag.active) {
      const auto = reducedMotion ? 0.032 : 0.115;
      state.vel *= Math.exp(-2.4 * dt);
      if (Math.abs(state.vel) < 0.002) state.vel = 0;
      state.angle += (auto + state.vel) * dt;
      state.pitch += (state.pitchTarget - state.pitch) * Math.min(1, dt * 3.4);
    } else {
      state.pitchTarget = state.pitch;
    }

    // reveal timings
    const nameP = isLit ? easeOutCubic(clamp((lt - 0.95) / 0.85, 0, 1)) : 0;
    const scriptP = isLit ? easeOutCubic(clamp((lt - 1.22) / 0.95, 0, 1)) : 0;

    // UI + star burst moments
    if (isLit) {
      if (!state.stageReady && lt > 1.58) {
        state.stageReady = true;
        setInert(stageUI, false);
        stageUI.setAttribute('aria-hidden', 'false');
      }
      if (!state.burstDone && lt > 0.74) {
        state.burstDone = true;
        const V = makeView({ ya: state.angle + state.px * 0.16, pi: state.pitch + state.py * 0.055, px: state.px, py: state.py });
        const p2 = { sx: 0, sy: 0, sz: 0, sf: 1 };
        projectP(0, -mainScene.L.treeH * 1.035, 0, mainScene.L, V, p2);
        spawnBurst(p2.sx, p2.sy, 26, Math.max(150, Math.min(340, mainScene.L.treeH * 0.62)));
      }
    } else {
      state.stageReady = false;
    }

    // bursts physics
    for (let i = state.bursts.length - 1; i >= 0; i--) {
      const b = state.bursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        state.bursts.splice(i, 1);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= Math.exp(-1.9 * dt);
      b.vy = b.vy * Math.exp(-1.9 * dt) + 42 * dt;
      b.rot += b.vr * dt;
    }

    const env = {
      time: t,
      ignite: state.ignite,
      nameP,
      scriptP,
      showTitle: isLit,
      reduced: reducedMotion,
      footer: false,
      view: { ya: state.angle + state.px * 0.16, pi: state.pitch + state.py * 0.055, px: state.px, py: state.py },
      bursts: state.bursts,
    };

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawScene(ctx, mainScene, env);
  }

  /* ---------------- init ---------------- */

  function init() {
    initSprites();
    setInert(stageUI, true);
    stageUI.setAttribute('aria-hidden', 'true');

    let initialName = '';
    let skip = false;
    try {
      const params = new URLSearchParams(location.search);
      initialName = cleanName(params.get('name') || '');
      skip = params.get('skip') === '1';
    } catch (e) { /* noop */ }
    if (initialName) {
      state.name = initialName;
      input.value = initialName;
    }

    rebuildScene();
    ensureFonts(initialName || '圣诞快乐').then(() => {
      if (state.name) rebuildScene();
    });

    rafId = requestAnimationFrame(frame);

    if (initialName) {
      // 分享链接（?name=...）：直接点灯，省去再输入一次
      setTimeout(() => {
        if (state.phase === 'intro') startLit(initialName);
      }, skip ? 260 : 420);
    } else if (finePointer && !reducedMotion) {
      setTimeout(() => {
        if (state.phase === 'intro' && !state.modalOpen && document.activeElement !== input) {
          try { input.focus({ preventScroll: true }); } catch (e) { /* noop */ }
        }
      }, 900);
    }

    // debounce resize / orientation changes
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        rebuildScene();
      }, 140);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) state.lastT = 0;
    });
  }

  // small debugging / tooling surface (also used to render the share cover)
  window.__xmas = {
    start: (name) => {
      const n = cleanName(name || '朋友');
      if (n) startLit(n);
    },
    reset: () => backToIntro(),
    createPosterCanvas,
    posterDataURL: (name, w, h, type, quality) => {
      const c = createPosterCanvas(cleanName(name || '朋友'), w || 1080, h || 1440);
      return c.toDataURL(type || 'image/png', quality == null ? 0.95 : quality);
    },
    state,
  };

  init();
})();
