/* ==========================================================================
   PIXEL GRAND PRIX — PIXEL-ART CAR SPRITES & EXPLOSION/BOOST VFX GENERATOR
   ========================================================================== */

(function () {
  window.PixelRace = window.PixelRace || {};

  // 20 vibrant 16-bit arcade paint palettes for up to 99 racers
  const CAR_PALETTES = [
    { name: 'Crimson',   main: '#ff2e4c', light: '#ff7a8c', dark: '#a60f28', stripe: '#ffffff', helmet: '#ffe047' },
    { name: 'Cobalt',    main: '#2979ff', light: '#75b0ff', dark: '#1044a6', stripe: '#ffe047', helmet: '#ffffff' },
    { name: 'Emerald',   main: '#1fd655', light: '#7aff9e', dark: '#0d7d2e', stripe: '#ffffff', helmet: '#ff3355' },
    { name: 'Sunburst',  main: '#ffd426', light: '#fff08a', dark: '#b38300', stripe: '#1a1829', helmet: '#ff2e4c' },
    { name: 'CyberCyan', main: '#00e5ff', light: '#8cf5ff', dark: '#007d94', stripe: '#ff2bd6', helmet: '#ffffff' },
    { name: 'Tangerine', main: '#ff7714', light: '#ffb366', dark: '#a84200', stripe: '#ffffff', helmet: '#00e5ff' },
    { name: 'Magenta',   main: '#ff2bd6', light: '#ff8ce9', dark: '#9c0d82', stripe: '#00f0ff', helmet: '#ffe047' },
    { name: 'Violet',    main: '#9b51ff', light: '#cba1ff', dark: '#5420a8', stripe: '#ffe047', helmet: '#ffffff' },
    { name: 'SnowWhite', main: '#f0f4ff', light: '#ffffff', dark: '#98a4c2', stripe: '#ff2e4c', helmet: '#2979ff' },
    { name: 'Obsidian',  main: '#3a3b52', light: '#6c6e8f', dark: '#191926', stripe: '#ff7714', helmet: '#ffd426' },
    { name: 'Mint',      main: '#2bffc3', light: '#9effe2', dark: '#0f9470', stripe: '#191926', helmet: '#ff2bd6' },
    { name: 'Coral',     main: '#ff5e6c', light: '#ffa3ab', dark: '#ad2634', stripe: '#ffe047', helmet: '#ffffff' },
    { name: 'Lime',      main: '#a8ff1c', light: '#d6ff8a', dark: '#5d9900', stripe: '#141422', helmet: '#ff2e4c' },
    { name: 'Sky',       main: '#3db8ff', light: '#99dcff', dark: '#176da6', stripe: '#ffffff', helmet: '#ff7714' },
    { name: 'Gold',      main: '#f5b016', light: '#ffe07d', dark: '#9c6600', stripe: '#ffffff', helmet: '#ff2e4c' },
    { name: 'Rose',      main: '#ff66b2', light: '#ffb0d9', dark: '#a82266', stripe: '#ffffff', helmet: '#00e5ff' },
    { name: 'Teal',      main: '#00b8a9', light: '#5ef2e6', dark: '#006961', stripe: '#ffd426', helmet: '#ffffff' },
    { name: 'Ruby',      main: '#d91656', light: '#ff6696', dark: '#7d062d', stripe: '#00e5ff', helmet: '#ffe047' },
    { name: 'Indigo',    main: '#536dfe', light: '#99a8ff', dark: '#2335a6', stripe: '#2bffc3', helmet: '#ffffff' },
    { name: 'Amber',     main: '#ff9e1b', light: '#ffd07a', dark: '#a85a00', stripe: '#1b1829', helmet: '#ffffff' },
  ];

  // 5 pixel car body styles (20 x 12 grid, facing RIGHT +X)
  // Legend:
  // '.' transparent, 'K' black outline, 'T' tire, 'M' main color, 'L' light highlight,
  // 'D' dark shade, 'S' stripe, 'G' glass/windshield, 'H' helmet, 'Y' headlight, 'R' taillight
  const BODY_TEMPLATES = {
    formula: [
      '....TTTT....TTT.....',
      '...KKKKKK..KKKKK....',
      '..KMMKKKKKKMMMMKK...',
      '.KDDMMLMMLLMMLMMYK..',
      'KRDDMMSSHHSSMMSSYYK.',
      'KRDDMMSSHHSSMMSSYYK.',
      'KRDDMMLMMLLMMLMMYK..',
      '..KMMKKKKKKMMMMKK...',
      '...KKKKKK..KKKKK....',
      '....TTTT....TTT.....',
    ],
    gt: [
      '...KKTTKKKKKKTTKK...',
      '..KDDMMMMMMMMMMMDK..',
      '.KRDLLLLGGMMLLLLMYK.',
      '.KRDMSSGGGMMSSSSMYYK',
      '.KRDMSSGGGGMMSSSMYYK',
      '.KRDMSSGGGGMMSSSMYYK',
      '.KRDMSSGGGMMSSSSMYYK',
      '.KRDLLLLGGMMLLLLMYK.',
      '..KDDMMMMMMMMMMMDK..',
      '...KKTTKKKKKKTTKK...',
    ],
    rally: [
      '..KKTTTKKKKKKTTTKK..',
      '.KDDMMMMMMMMMMMMMDK.',
      '.KRDMLLGGGGMMLLMMYK.',
      '.KRDMSSGGGGMMSSSMYYK',
      '.KRDMSSGGGGMMSSSMYYK',
      '.KRDMSSGGGGMMSSSMYYK',
      '.KRDMSSGGGGMMSSSMYYK',
      '.KRDMLLGGGGMMLLMMYK.',
      '.KDDMMMMMMMMMMMMMDK.',
      '..KKTTTKKKKKKTTTKK..',
    ],
    cyber: [
      '....KTTKKKKKKTTK....',
      '..KKDMMMMMMMMMMKK...',
      '.KRDSSSSGGMMMMMMMK..',
      'KRDDMLLGGGGMMLLMMYK.',
      'KRDDMLLGGGGGMMMMMYYK',
      'KRDDMLLGGGGGMMMMMYYK',
      'KRDDMLLGGGGMMLLMMYK.',
      '.KRDSSSSGGMMMMMMMK..',
      '..KKDMMMMMMMMMMKK...',
      '....KTTKKKKKKTTK....',
    ],
    muscle: [
      '...KTTTKKKKKKTTTK...',
      '.KKDDMMMMMMMMMMMDDK.',
      '.KRDMMLLGGMMLLMMMYK.',
      '.KRDMMSSGGMMSSMMMYYK',
      '.KRDMMSSGGMMSSMMMYYK',
      '.KRDMMSSGGMMSSMMMYYK',
      '.KRDMMSSGGMMSSMMMYYK',
      '.KRDMMLLGGMMLLMMMYK.',
      '.KKDDMMMMMMMMMMMDDK.',
      '...KTTTKKKKKKTTTK...',
    ],
  };

  const BODY_KEYS = Object.keys(BODY_TEMPLATES);
  const spriteCache = new Map();

  function getCarSprite(bodyKey, paletteIdx, isCharred) {
    const key = `${bodyKey}_${paletteIdx}_${isCharred ? 1 : 0}`;
    if (spriteCache.has(key)) return spriteCache.get(key);

    const grid = BODY_TEMPLATES[bodyKey] || BODY_TEMPLATES.gt;
    const pal = CAR_PALETTES[paletteIdx % CAR_PALETTES.length];
    const rows = grid.length;
    const cols = grid[0].length;

    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const colorMap = isCharred
      ? {
          K: '#09080c',
          T: '#15141c',
          M: '#3b3742',
          L: '#595361',
          D: '#221f26',
          S: '#665c66',
          G: '#292c36',
          H: '#786e75',
          Y: '#756648',
          R: '#612525',
        }
      : {
          K: '#0b0a14',
          T: '#1e1f29',
          M: pal.main,
          L: pal.light,
          D: pal.dark,
          S: pal.stripe,
          G: '#7ce8ff',
          H: pal.helmet,
          Y: '#fff494',
          R: '#ff2b44',
        };

    for (let r = 0; r < rows; r++) {
      const rowStr = grid[r];
      for (let c = 0; c < cols; c++) {
        const ch = rowStr[c];
        if (ch === '.') continue;
        ctx.fillStyle = colorMap[ch] || '#ffffff';
        ctx.fillRect(c, r, 1, 1);
      }
    }

    spriteCache.set(key, canvas);
    return canvas;
  }

  // Pre-rendered 6-frame blocky pixel explosion sprites (32x32)
  const explosionFrames = [];
  function buildExplosionFrames() {
    if (explosionFrames.length) return explosionFrames;
    const frameSpecs = [
      // Frame 0: bright flash core
      [
        { x: 10, y: 10, w: 12, h: 12, c: '#ffffff' },
        { x: 12, y: 8, w: 8, h: 16, c: '#fff699' },
        { x: 8, y: 12, w: 16, h: 8, c: '#fff699' },
      ],
      // Frame 1: expanding fireball
      [
        { x: 6, y: 8, w: 20, h: 16, c: '#ff5100' },
        { x: 8, y: 6, w: 16, h: 20, c: '#ff7b00' },
        { x: 10, y: 10, w: 12, h: 12, c: '#ffe647' },
        { x: 13, y: 13, w: 6, h: 6, c: '#ffffff' },
      ],
      // Frame 2: maximum pixel blast
      [
        { x: 4, y: 6, w: 24, h: 20, c: '#d92616' },
        { x: 6, y: 4, w: 20, h: 24, c: '#ff6600' },
        { x: 8, y: 8, w: 16, h: 16, c: '#ffba1a' },
        { x: 11, y: 11, w: 10, h: 10, c: '#fff8b0' },
        { x: 2, y: 12, w: 4, h: 6, c: '#ff6600' },
        { x: 26, y: 14, w: 4, h: 6, c: '#ff6600' },
      ],
      // Frame 3: fire + dark smoke edges
      [
        { x: 4, y: 4, w: 10, h: 10, c: '#3d3742' },
        { x: 18, y: 6, w: 10, h: 10, c: '#4c4554' },
        { x: 6, y: 18, w: 10, h: 10, c: '#3d3742' },
        { x: 16, y: 16, w: 12, h: 10, c: '#5e5666' },
        { x: 8, y: 8, w: 14, h: 14, c: '#ff5100' },
        { x: 11, y: 11, w: 8, h: 8, c: '#ffd43b' },
      ],
      // Frame 4: billowing pixel smoke
      [
        { x: 3, y: 5, w: 10, h: 10, c: '#403a47' },
        { x: 17, y: 4, w: 11, h: 11, c: '#544d5c' },
        { x: 6, y: 16, w: 11, h: 11, c: '#332e38' },
        { x: 17, y: 17, w: 10, h: 10, c: '#484252' },
        { x: 12, y: 11, w: 8, h: 8, c: '#ff6a00' },
      ],
      // Frame 5: fading puffs
      [
        { x: 2, y: 4, w: 8, h: 8, c: '#575161' },
        { x: 21, y: 5, w: 8, h: 8, c: '#45404d' },
        { x: 5, y: 20, w: 8, h: 8, c: '#45404d' },
        { x: 20, y: 20, w: 8, h: 8, c: '#575161' },
      ],
    ];

    for (const rects of frameSpecs) {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 32;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      for (const r of rects) {
        ctx.fillStyle = r.c;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      explosionFrames.push(c);
    }
    return explosionFrames;
  }

  // Draw crisp 3-frame pixel nitro boost flame behind car (in car-local coords, pointing -X)
  function drawBoostFlame(ctx, tick) {
    const f = Math.floor(tick * 24) % 3;
    const len = 10 + f * 4;
    // Outer cyan/blue plasma
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(-11 - len, -3, len, 6);
    // Mid bright orange/gold
    ctx.fillStyle = f === 1 ? '#ffd43b' : '#ff7b1c';
    ctx.fillRect(-11 - len * 0.7, -2, len * 0.7, 4);
    // Hot white core
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-14, -1, 4, 2);
  }

  // Draw pixel crown above current 1st place car
  function drawPixelCrown(ctx, x, y) {
    const cx = Math.round(x) - 5;
    const cy = Math.round(y) - 14;
    ctx.fillStyle = '#000000';
    ctx.fillRect(cx - 1, cy - 1, 12, 8);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(cx, cy + 2, 10, 4);
    ctx.fillRect(cx, cy, 2, 3);
    ctx.fillRect(cx + 4, cy - 1, 2, 4);
    ctx.fillRect(cx + 8, cy, 2, 3);
    ctx.fillStyle = '#ff3355';
    ctx.fillRect(cx + 4, cy + 3, 2, 2);
  }

  window.PixelRace.Sprites = {
    PALETTES: CAR_PALETTES,
    BODY_KEYS,
    getCarSprite,
    getExplosionFrames: buildExplosionFrames,
    drawBoostFlame,
    drawPixelCrown,
  };
})();
