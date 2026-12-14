/* ==========================================================================
   PIXEL GRAND PRIX — MAPS & TRACK GEOMETRY + PIXEL TERRAIN RENDERER
   ========================================================================== */

(function () {
  window.PixelRace = window.PixelRace || {};

  const WORLD_W = 1200;
  const WORLD_H = 800;

  // Deterministic PRNG for consistent pixel terrain props per map
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const MAP_DEFINITIONS = [
    {
      id: 'grand-prix',
      name: L('그랑프리 서킷', 'Grand Prix Circuit'),
      enName: 'GRAND PRIX',
      desc: L('클래식 F1 아스팔트, 고속 직선과 레드/화이트 연석 시케인', 'Classic F1 tarmac with fast straights and red-and-white kerb chicanes'),
      tags: [L('밸런스', 'Balanced'), '3 LAP', L('클래식', 'Classic')],
      laps: 3,
      roadWidth: 74,
      seed: 101,
      weather: 'none',
      eventBias: { boost: 1.0, boom: 1.0, slip: 1.0 },
      theme: {
        bg: '#2c7a3b',
        bgStripe: '#266d34',
        bgAccent: '#368c46',
        runoff: '#9e8f6d',
        road: '#3d3f4d',
        roadLight: '#494c5c',
        roadDark: '#30323e',
        curbA: '#e82c42',
        curbB: '#f5f5f5',
        line: '#e8e8f0',
        particleOffTrack: ['#3ea84f', '#6b5b3e', '#266d34'],
        miniRoad: '#cfd4e6',
        miniBg: '#1b3d24',
      },
      // Classic sweeping GP loop with long bottom straight, right hairpin, top S-curves
      controlPoints: [
        [300, 650],
        [620, 665],
        [940, 645],
        [1065, 540],
        [1020, 390],
        [850, 395],
        [795, 295],
        [980, 210],
        [820, 105],
        [540, 155],
        [430, 290],
        [285, 195],
        [145, 255],
        [135, 460],
        [185, 605],
      ],
    },
    {
      id: 'neon-city',
      name: L('네온 시티 나이트', 'Neon City Night'),
      enName: 'NEON CITY',
      desc: L('사이버펑크 야간 도심 고속도로, 네온 가드레일과 초고속 부스터존', 'A cyberpunk city highway at night with neon rails and turbo boost zones'),
      tags: [L('부스터 강화', 'More boosts'), '3 LAP', L('야간', 'Night')],
      laps: 3,
      roadWidth: 74,
      seed: 202,
      weather: 'neon',
      eventBias: { boost: 1.32, boom: 1.0, slip: 0.95 },
      theme: {
        bg: '#100d24',
        bgStripe: '#151130',
        bgAccent: '#1e1842',
        runoff: '#211c3d',
        road: '#232338',
        roadLight: '#2d2d47',
        roadDark: '#191929',
        curbA: '#00f0ff',
        curbB: '#ff2bd6',
        line: '#00e5ff',
        particleOffTrack: ['#00f0ff', '#ff2bd6', '#ffe600'],
        miniRoad: '#00e5ff',
        miniBg: '#0b091a',
      },
      // Technical city street circuit with crisp chicanes and fast avenues
      controlPoints: [
        [270, 660],
        [700, 665],
        [1020, 640],
        [1060, 490],
        [910, 460],
        [910, 330],
        [1055, 270],
        [1010, 140],
        [680, 130],
        [620, 265],
        [460, 265],
        [410, 140],
        [165, 155],
        [135, 345],
        [305, 430],
        [150, 585],
      ],
    },
    {
      id: 'canyon-desert',
      name: L('캐니언 더스트', 'Canyon Dust'),
      enName: 'CANYON DUST',
      desc: L('붉은 협곡과 선인장 사막 랠리, 모래 먼지 속 거친 드리프트', 'A red canyon and cactus desert rally with rough drifts in the dust'),
      tags: [L('고속 랠리', 'Fast rally'), '3 LAP', L('사막', 'Desert')],
      laps: 3,
      roadWidth: 74,
      seed: 303,
      weather: 'dust',
      eventBias: { boost: 1.1, boom: 1.05, slip: 1.15 },
      theme: {
        bg: '#c76f3a',
        bgStripe: '#ba6330',
        bgAccent: '#d98448',
        runoff: '#8f4724',
        road: '#6e5243',
        roadLight: '#7d5f4e',
        roadDark: '#594134',
        curbA: '#f2c14e',
        curbB: '#a83c24',
        line: '#f5dca4',
        particleOffTrack: ['#e8a45f', '#c76f3a', '#f2d399'],
        miniRoad: '#f2c14e',
        miniBg: '#4d2714',
      },
      // Wide flowing canyon rally loop
      controlPoints: [
        [280, 645],
        [590, 665],
        [870, 620],
        [1060, 520],
        [1045, 335],
        [895, 225],
        [720, 290],
        [610, 165],
        [400, 130],
        [185, 175],
        [135, 315],
        [330, 415],
        [145, 555],
      ],
    },
    {
      id: 'ice-peak',
      name: L('아이스 피크 랠리', 'Ice Peak Rally'),
      enName: 'ICE PEAK',
      desc: L('눈보라와 빙판 구간이 도사리는 설원 코스 — 트랙 이탈 주의!', 'A snowfield course full of blizzards and black ice — watch for slides!'),
      tags: [L('미끄럼 강화', 'More slides'), '3 LAP', L('설원', 'Snow')],
      laps: 3,
      roadWidth: 74,
      seed: 404,
      weather: 'snow',
      eventBias: { boost: 0.95, boom: 0.95, slip: 1.42 },
      theme: {
        bg: '#cde5f5',
        bgStripe: '#bedaf0',
        bgAccent: '#e4f3fc',
        runoff: '#8ab4d6',
        road: '#4a5a73',
        roadLight: '#607494',
        roadDark: '#3b485e',
        curbA: '#38b6ff',
        curbB: '#ffffff',
        line: '#cceeff',
        icePatch: '#8ee4ff',
        particleOffTrack: ['#ffffff', '#bde8ff', '#82c8f0'],
        miniRoad: '#ffffff',
        miniBg: '#233b54',
      },
      // Twisty alpine winter rally
      controlPoints: [
        [290, 650],
        [610, 660],
        [950, 635],
        [1060, 505],
        [925, 415],
        [730, 455],
        [680, 325],
        [970, 280],
        [1010, 150],
        [720, 125],
        [490, 195],
        [335, 130],
        [150, 200],
        [140, 375],
        [315, 485],
        [155, 615],
      ],
    },
    {
      id: 'volcano-caldera',
      name: L('볼케이노 칼데라', 'Volcano Caldera'),
      enName: 'VOLCANO',
      desc: L('끓어오르는 용암 강과 화산재 지대 — 엔진 폭발 확률 상승!', 'Bubbling lava rivers and ash fields — engines blow up more often!'),
      tags: [L('폭발 강화', 'More booms'), '3 LAP', L('용암', 'Lava')],
      laps: 3,
      roadWidth: 74,
      seed: 505,
      weather: 'embers',
      eventBias: { boost: 1.15, boom: 1.38, slip: 1.05 },
      theme: {
        bg: '#261c21',
        bgStripe: '#1f161b',
        bgAccent: '#33242b',
        runoff: '#4a251c',
        road: '#332d33',
        roadLight: '#423a42',
        roadDark: '#262026',
        curbA: '#ff9500',
        curbB: '#1c181c',
        line: '#ff5e1a',
        particleOffTrack: ['#ff6a00', '#ffd000', '#594747'],
        miniRoad: '#ff9500',
        miniBg: '#1c0f12',
      },
      // Dramatic jagged caldera loop
      controlPoints: [
        [300, 655],
        [680, 660],
        [1015, 620],
        [1065, 455],
        [910, 335],
        [1055, 210],
        [855, 115],
        [640, 215],
        [520, 125],
        [260, 145],
        [140, 260],
        [255, 375],
        [140, 495],
        [195, 625],
      ],
    },
  ];

  // Closed Catmull-Rom spline interpolation
  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return [
      0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
    ];
  }

  function buildTrackGeometry(def) {
    const pts = def.controlPoints;
    const n = pts.length;
    const raw = [];
    const subSteps = 32;

    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      for (let j = 0; j < subSteps; j++) {
        raw.push(catmullRom(p0, p1, p2, p3, j / subSteps));
      }
    }

    // Compute cumulative arc length
    const cumLen = [0];
    let total = 0;
    for (let i = 1; i <= raw.length; i++) {
      const a = raw[i - 1];
      const b = raw[i % raw.length];
      total += Math.hypot(b[0] - a[0], b[1] - a[1]);
      cumLen.push(total);
    }

    // Resample to evenly spaced points (~3 world px spacing)
    const sampleCount = Math.round(total / 3);
    const samples = [];
    let seg = 0;

    for (let k = 0; k < sampleCount; k++) {
      const targetS = (k / sampleCount) * total;
      while (seg < raw.length - 1 && cumLen[seg + 1] < targetS) {
        seg++;
      }
      const segLen = cumLen[seg + 1] - cumLen[seg] || 1;
      const frac = (targetS - cumLen[seg]) / segLen;
      const a = raw[seg];
      const b = raw[(seg + 1) % raw.length];
      samples.push({
        x: a[0] + (b[0] - a[0]) * frac,
        y: a[1] + (b[1] - a[1]) * frac,
        s: targetS,
        tx: 1,
        ty: 0,
        nx: 0,
        ny: 1,
        angle: 0,
        curvature: 0,
      });
    }

    // Compute tangents, normals, angles, and local curvature
    for (let i = 0; i < sampleCount; i++) {
      const prev = samples[(i - 2 + sampleCount) % sampleCount];
      const next = samples[(i + 2) % sampleCount];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const tx = dx / len;
      const ty = dy / len;
      samples[i].tx = tx;
      samples[i].ty = ty;
      samples[i].nx = -ty;
      samples[i].ny = tx;
      samples[i].angle = Math.atan2(ty, tx);
    }

    for (let i = 0; i < sampleCount; i++) {
      const prev = samples[(i - 6 + sampleCount) % sampleCount];
      const next = samples[(i + 6) % sampleCount];
      let da = next.angle - prev.angle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      samples[i].curvature = Math.abs(da);
    }

    return {
      samples,
      totalLength: total,
      stepLen: total / sampleCount,
      sampleAt(s) {
        let wrapped = s % total;
        if (wrapped < 0) wrapped += total;
        const idxF = (wrapped / total) * sampleCount;
        const i0 = Math.floor(idxF) % sampleCount;
        const i1 = (i0 + 1) % sampleCount;
        const t = idxF - Math.floor(idxF);
        const a = samples[i0];
        const b = samples[i1];
        let da = b.angle - a.angle;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        const angle = a.angle + da * t;
        const tx = Math.cos(angle);
        const ty = Math.sin(angle);
        return {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          tx,
          ty,
          nx: -ty,
          ny: tx,
          angle,
          curvature: a.curvature + (b.curvature - a.curvature) * t,
        };
      },
    };
  }

  // Distance check against track samples (stride for speed)
  function minDistToTrack(samples, x, y) {
    let minD2 = Infinity;
    for (let i = 0; i < samples.length; i += 4) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD2) minD2 = d2;
    }
    return Math.sqrt(minD2);
  }

  // Quantized pixel rectangle helper
  function pxRect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, Math.round(w / 2) * 2, Math.round(h / 2) * 2);
  }

  // Pixel art props by map theme
  function drawPixelTree(ctx, x, y, palette) {
    pxRect(ctx, x - 6, y + 6, 14, 6, 'rgba(0,0,0,0.28)'); // shadow
    pxRect(ctx, x - 2, y + 2, 4, 8, palette.trunk);
    pxRect(ctx, x - 10, y - 8, 20, 12, palette.dark);
    pxRect(ctx, x - 8, y - 12, 16, 12, palette.mid);
    pxRect(ctx, x - 6, y - 10, 8, 6, palette.light);
  }

  function drawPixelPine(ctx, x, y) {
    pxRect(ctx, x - 8, y + 6, 16, 6, 'rgba(30,60,95,0.25)');
    pxRect(ctx, x - 2, y + 4, 4, 6, '#5c3c24');
    pxRect(ctx, x - 10, y - 2, 20, 6, '#1f5947');
    pxRect(ctx, x - 8, y - 8, 16, 6, '#277059');
    pxRect(ctx, x - 6, y - 14, 12, 6, '#308a6d');
    pxRect(ctx, x - 2, y - 18, 4, 4, '#ffffff');
    pxRect(ctx, x - 6, y - 12, 10, 2, '#eef8ff');
    pxRect(ctx, x - 8, y - 6, 12, 2, '#dff2ff');
  }

  function drawPixelCactus(ctx, x, y) {
    pxRect(ctx, x - 4, y + 8, 12, 4, 'rgba(70,28,10,0.32)');
    pxRect(ctx, x - 2, y - 10, 6, 20, '#2e7d32');
    pxRect(ctx, x - 2, y - 10, 2, 18, '#46a34a');
    pxRect(ctx, x - 8, y - 4, 6, 4, '#2e7d32');
    pxRect(ctx, x - 8, y - 10, 4, 8, '#3d9942');
    pxRect(ctx, x + 4, y - 2, 6, 4, '#2e7d32');
    pxRect(ctx, x + 6, y - 8, 4, 8, '#266929');
  }

  function drawPixelBuilding(ctx, x, y, w, h, rng) {
    pxRect(ctx, x + 4, y + 4, w, h, 'rgba(0,0,0,0.45)');
    pxRect(ctx, x, y, w, h, '#191436');
    pxRect(ctx, x, y, w, 4, rng() > 0.5 ? '#00f0ff' : '#ff2bd6');
    pxRect(ctx, x + 2, y + 4, w - 4, h - 6, '#241e4d');
    const winColors = ['#00f0ff', '#ff2bd6', '#ffe600', '#39ff7a', '#161230'];
    for (let wy = y + 8; wy < y + h - 6; wy += 8) {
      for (let wx = x + 6; wx < x + w - 6; wx += 8) {
        const c = winColors[Math.floor(rng() * winColors.length)];
        pxRect(ctx, wx, wy, 4, 4, c);
      }
    }
  }

  function drawPixelGrandstand(ctx, x, y, w, h, rng) {
    pxRect(ctx, x + 4, y + 4, w, h, 'rgba(0,0,0,0.32)');
    pxRect(ctx, x, y, w, h, '#2c2f42');
    pxRect(ctx, x, y, w, 6, '#e82c42');
    pxRect(ctx, x, y + 6, w, 4, '#f5f5f5');
    const crowdColors = ['#ff3b5c', '#ffd43b', '#00e5ff', '#ffffff', '#ff8c24', '#6bff7b'];
    for (let ry = y + 12; ry < y + h - 4; ry += 6) {
      pxRect(ctx, x + 2, ry, w - 4, 4, '#454a63');
      for (let rx = x + 4; rx < x + w - 6; rx += 6) {
        if (rng() > 0.18) {
          pxRect(ctx, rx, ry, 4, 4, crowdColors[Math.floor(rng() * crowdColors.length)]);
        }
      }
    }
  }

  function drawPixelVolcanoRock(ctx, x, y, size) {
    pxRect(ctx, x - size, y - size * 0.6, size * 2, size * 1.4, '#140f12');
    pxRect(ctx, x - size + 2, y - size * 0.6 + 2, size * 1.6, size, '#3b2b32');
    pxRect(ctx, x - size + 4, y - size * 0.6 + 2, size * 0.9, size * 0.5, '#59424b');
  }

  function drawPixelCabin(ctx, x, y) {
    pxRect(ctx, x + 4, y + 4, 28, 20, 'rgba(30,60,95,0.28)');
    pxRect(ctx, x, y, 28, 20, '#7a4928');
    pxRect(ctx, x - 2, y - 4, 32, 8, '#ffffff');
    pxRect(ctx, x + 4, y + 6, 8, 8, '#ffda59');
    pxRect(ctx, x + 16, y + 6, 8, 8, '#ffda59');
    pxRect(ctx, x + 10, y + 14, 6, 6, '#4a2914');
  }

  // Render full 1200x800 pixel-art terrain + track onto an offscreen canvas
  function renderMapCanvas(map) {
    const canvas = document.createElement('canvas');
    canvas.width = WORLD_W;
    canvas.height = WORLD_H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const { theme, roadWidth, seed, id } = map;
    const { samples } = map.geometry;
    const rng = mulberry32(seed);

    // 1. Base Pixel Terrain Pattern
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle striped mowing / terrain bands
    ctx.fillStyle = theme.bgStripe;
    if (id === 'grand-prix') {
      for (let x = 0; x < WORLD_W; x += 32) {
        ctx.fillRect(x, 0, 16, WORLD_H);
      }
    } else if (id === 'neon-city') {
      // Cyber pixel grid
      ctx.fillStyle = theme.bgStripe;
      for (let x = 0; x < WORLD_W; x += 40) ctx.fillRect(x, 0, 2, WORLD_H);
      for (let y = 0; y < WORLD_H; y += 40) ctx.fillRect(0, y, WORLD_W, 2);
    } else if (id === 'canyon-desert') {
      for (let y = 0; y < WORLD_H; y += 28) {
        ctx.fillRect(0, y, WORLD_W, 12);
      }
    } else if (id === 'ice-peak') {
      for (let i = 0; i < 65; i++) {
        pxRect(ctx, rng() * WORLD_W, rng() * WORLD_H, 40 + rng() * 80, 14 + rng() * 24, theme.bgStripe);
      }
    } else if (id === 'volcano-caldera') {
      // Glowing pixel lava pools & rivers!
      for (let i = 0; i < 16; i++) {
        const lx = rng() * WORLD_W;
        const ly = rng() * WORLD_H;
        const rw = 44 + rng() * 90;
        const rh = 24 + rng() * 52;
        pxRect(ctx, lx - 4, ly - 4, rw + 8, rh + 8, '#54180d');
        pxRect(ctx, lx, ly, rw, rh, '#d93814');
        pxRect(ctx, lx + 6, ly + 6, rw - 12, rh - 12, '#ff7b00');
        pxRect(ctx, lx + 12, ly + 10, Math.max(8, rw - 28), Math.max(6, rh - 22), '#ffe047');
      }
    }

    // Pixel terrain speckles / dithering dots
    for (let i = 0; i < 900; i++) {
      const sx = Math.floor(rng() * (WORLD_W / 4)) * 4;
      const sy = Math.floor(rng() * (WORLD_H / 4)) * 4;
      ctx.fillStyle = i % 2 === 0 ? theme.bgAccent : theme.bgStripe;
      ctx.fillRect(sx, sy, 4, 4);
    }

    // Special water / oasis features
    if (id === 'canyon-desert') {
      // Desert oasis in center-right
      pxRect(ctx, 495, 360, 150, 95, '#d4b46a');
      pxRect(ctx, 507, 370, 126, 75, '#2b9eb3');
      pxRect(ctx, 519, 382, 92, 46, '#48c6d9');
      pxRect(ctx, 535, 392, 34, 10, '#9bf0ff');
    } else if (id === 'ice-peak') {
      // Frozen lake in lower-center
      pxRect(ctx, 410, 465, 190, 95, '#72a8cf');
      pxRect(ctx, 420, 473, 170, 79, '#9be0ff');
      pxRect(ctx, 440, 490, 80, 12, '#dff7ff');
      pxRect(ctx, 490, 520, 60, 8, '#dff7ff');
    }

    // 2. Track Shoulder / Runoff Zone
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    function strokeTrackPath(width, color) {
      ctx.beginPath();
      ctx.moveTo(samples[0].x, samples[0].y);
      for (let i = 1; i < samples.length; i++) {
        ctx.lineTo(samples[i].x, samples[i].y);
      }
      ctx.closePath();
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }

    // Dark pixel outline border around runoff
    strokeTrackPath(roadWidth + 28, 'rgba(0,0,0,0.35)');
    strokeTrackPath(roadWidth + 22, theme.runoff);

    // 3. Alternating Pixel Rumble Curbs (left & right edges)
    const curbHalf = roadWidth * 0.5 + 3;
    const curbStep = 4;
    for (let i = 0; i < samples.length; i += curbStep) {
      const a = samples[i];
      const b = samples[(i + curbStep) % samples.length];
      const isA = Math.floor(i / curbStep) % 2 === 0;
      const color = isA ? theme.curbA : theme.curbB;

      // Left & right curb strips
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(a.x + a.nx * curbHalf * side, a.y + a.ny * curbHalf * side);
        ctx.lineTo(b.x + b.nx * curbHalf * side, b.y + b.ny * curbHalf * side);
        ctx.strokeStyle = '#0c0b14';
        ctx.lineWidth = 10;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(a.x + a.nx * curbHalf * side, a.y + a.ny * curbHalf * side);
        ctx.lineTo(b.x + b.nx * curbHalf * side, b.y + b.ny * curbHalf * side);
        ctx.strokeStyle = color;
        ctx.lineWidth = 7;
        ctx.stroke();
      }
    }

    // 4. Asphalt Road Surface
    strokeTrackPath(roadWidth, theme.roadDark);
    strokeTrackPath(roadWidth - 4, theme.road);

    // Subtle pixel asphalt grain along road
    for (let i = 0; i < samples.length; i += 2) {
      const pt = samples[i];
      for (let k = 0; k < 2; k++) {
        const off = (rng() - 0.5) * (roadWidth - 10);
        const gx = pt.x + pt.nx * off;
        const gy = pt.y + pt.ny * off;
        ctx.fillStyle = k === 0 ? theme.roadLight : theme.roadDark;
        ctx.fillRect(Math.round(gx / 2) * 2, Math.round(gy / 2) * 2, 2, 2);
      }
    }

    // Special icy patches on Ice Peak Rally
    if (id === 'ice-peak') {
      for (let i = 40; i < samples.length; i += 95) {
        const pt = samples[i];
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.angle);
        ctx.fillStyle = 'rgba(142, 228, 255, 0.42)';
        ctx.fillRect(-26, -roadWidth * 0.38, 52, roadWidth * 0.76);
        ctx.fillStyle = 'rgba(235, 250, 255, 0.65)';
        ctx.fillRect(-16, -roadWidth * 0.25, 18, 4);
        ctx.fillRect(4, roadWidth * 0.1, 14, 4);
        ctx.restore();
      }
    }

    // Painted pixel turbo chevron zones (visual flair!)
    const chevronStep = Math.floor(samples.length / 4);
    for (let c = 1; c <= 3; c++) {
      const idx = (c * chevronStep + 30) % samples.length;
      const pt = samples[idx];
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      const chevronColor = id === 'neon-city' ? '#00f0ff' : id === 'volcano-caldera' ? '#ffae00' : '#ffe047';
      ctx.fillStyle = chevronColor;
      for (let k = -1; k <= 1; k++) {
        const ox = k * 10;
        ctx.fillRect(ox - 2, -10, 4, 4);
        ctx.fillRect(ox + 2, -6, 4, 4);
        ctx.fillRect(ox + 6, -2, 4, 4);
        ctx.fillRect(ox + 2, 2, 4, 4);
        ctx.fillRect(ox - 2, 6, 4, 4);
      }
      ctx.restore();
    }

    // Dashed pixel center line
    for (let i = 0; i < samples.length; i += 8) {
      if (i < 16 || i > samples.length - 16) continue; // keep start/finish clean
      const a = samples[i];
      const b = samples[(i + 4) % samples.length];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = theme.line;
      ctx.globalAlpha = id === 'neon-city' ? 0.65 : 0.35;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 5. Checkered Start / Finish Line
    const startPt = samples[0];
    ctx.save();
    ctx.translate(startPt.x, startPt.y);
    ctx.rotate(startPt.angle);
    const cellSize = 6;
    const rows = Math.floor(roadWidth / cellSize);
    const startY = -(rows * cellSize) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111118';
        ctx.fillRect((c - 1.5) * cellSize, startY + r * cellSize, cellSize, cellSize);
      }
    }
    ctx.restore();

    // 6. Environmental Pixel Props (strictly clear of track + runoff!)
    const clearance = roadWidth * 0.5 + 34;

    // Place grandstands for Grand Prix
    if (id === 'grand-prix') {
      const standCandidates = [
        { x: 420, y: 720, w: 150, h: 42 },
        { x: 650, y: 724, w: 150, h: 42 },
        { x: 520, y: 40, w: 140, h: 38 },
      ];
      for (const st of standCandidates) {
        if (minDistToTrack(samples, st.x + st.w / 2, st.y + st.h / 2) > clearance + 16) {
          drawPixelGrandstand(ctx, st.x, st.y, st.w, st.h, rng);
        }
      }
    }

    // Place scattered map-specific pixel scenery
    const propAttempts = id === 'neon-city' ? 140 : 190;
    for (let i = 0; i < propAttempts; i++) {
      const px = 26 + rng() * (WORLD_W - 52);
      const py = 26 + rng() * (WORLD_H - 52);
      const dist = minDistToTrack(samples, px, py);
      if (dist < clearance) continue;

      if (id === 'grand-prix') {
        drawPixelTree(ctx, px, py, {
          trunk: '#634128',
          dark: '#195424',
          mid: '#267835',
          light: '#45a852',
        });
      } else if (id === 'neon-city') {
        const bw = 28 + Math.floor(rng() * 3) * 10;
        const bh = 26 + Math.floor(rng() * 3) * 10;
        if (dist > clearance + 18) {
          drawPixelBuilding(ctx, px - bw / 2, py - bh / 2, bw, bh, rng);
        }
      } else if (id === 'canyon-desert') {
        if (rng() > 0.35) {
          drawPixelCactus(ctx, px, py);
        } else {
          pxRect(ctx, px - 10, py - 6, 20, 12, '#8f4724');
          pxRect(ctx, px - 8, py - 8, 14, 8, '#b35c32');
        }
      } else if (id === 'ice-peak') {
        if (rng() > 0.9 && dist > clearance + 20) {
          drawPixelCabin(ctx, px - 14, py - 10);
        } else {
          drawPixelPine(ctx, px, py);
        }
      } else if (id === 'volcano-caldera') {
        drawPixelVolcanoRock(ctx, px, py, 8 + Math.floor(rng() * 8));
      }
    }

    // Start/Finish Pillar Bases
    ctx.save();
    ctx.translate(startPt.x, startPt.y);
    ctx.rotate(startPt.angle);
    const pillarY = roadWidth * 0.5 + 10;
    pxRect(ctx, -6, -pillarY - 8, 12, 10, '#141222');
    pxRect(ctx, -4, -pillarY - 6, 8, 6, '#e82c42');
    pxRect(ctx, -6, pillarY - 2, 12, 10, '#141222');
    pxRect(ctx, -4, pillarY, 8, 6, '#e82c42');
    ctx.restore();

    return canvas;
  }

  // Build map objects lazily / at startup
  const MAPS = MAP_DEFINITIONS.map((def) => {
    const geometry = buildTrackGeometry(def);
    const mapObj = {
      ...def,
      worldW: WORLD_W,
      worldH: WORLD_H,
      geometry,
      _canvas: null,
      getCanvas() {
        if (!this._canvas) {
          this._canvas = renderMapCanvas(this);
        }
        return this._canvas;
      },
    };
    return mapObj;
  });

  // Draw crisp minimap or lobby thumbnail
  function drawMapThumbnail(targetCanvas, map, opts) {
    const ctx = targetCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const w = targetCanvas.width;
    const h = targetCanvas.height;

    if (opts && opts.fullDetail) {
      ctx.drawImage(map.getCanvas(), 0, 0, w, h);
      return;
    }

    ctx.fillStyle = map.theme.miniBg;
    ctx.fillRect(0, 0, w, h);

    const sx = w / WORLD_W;
    const sy = h / WORLD_H;
    const samples = map.geometry.samples;

    ctx.beginPath();
    ctx.moveTo(samples[0].x * sx, samples[0].y * sy);
    for (let i = 4; i < samples.length; i += 4) {
      ctx.lineTo(samples[i].x * sx, samples[i].y * sy);
    }
    ctx.closePath();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = (opts && opts.lineWidth ? opts.lineWidth : 6) + 2;
    ctx.stroke();

    ctx.strokeStyle = map.theme.miniRoad;
    ctx.lineWidth = opts && opts.lineWidth ? opts.lineWidth : 6;
    ctx.stroke();

    // Start marker
    const sp = samples[0];
    ctx.fillStyle = '#ff3355';
    ctx.fillRect(Math.round(sp.x * sx) - 3, Math.round(sp.y * sy) - 3, 6, 6);
  }

  window.PixelRace.Maps = {
    WORLD_W,
    WORLD_H,
    list: MAPS,
    getById(id) {
      return MAPS.find((m) => m.id === id) || MAPS[0];
    },
    drawThumbnail: drawMapThumbnail,
  };
})();
