/* ==========================================================================
   PIXEL GRAND PRIX — UI CONTROLLER, LOBBY, LIVE HUD & RESULTS PODIUM
   ========================================================================== */

(function () {
  window.PixelRace = window.PixelRace || {};
  document.documentElement.dataset.k = 'Q2h1YmJ5ZWR17J2YIOyggOyekeusvOyeheuLiOuLpC4=';

  const SAMPLE_NAMES = L([
    '민수', '지영', '철수', '영희', '도윤', '서연', '하준', '지아',
    '시우', '서윤', '예준', '하은', '주원', '민서', '지호', '수아',
    '유준', '다은', '현우', '채원', '건우', '소율', '우진', '예린',
    '선우', '윤서', '연우', '지유', '준서', '채은', '은우', '하린',
    '이준', '수빈', '정우', '가은', '승현', '나은', '태윤', '예은',
    '유찬', '시은', '진우', '서현', '재윤', '아린', '시윤', '지원',
    '호진', '유진', '태양', '하늘', '바다', '별이', '초코', '라떼',
    '모카', '치즈', '망고', '피치', '레몬', '키위', '자몽', '체리',
    '포도', '딸기', '수박', '메론', '사과', '바나나', '도넛', '쿠키',
    '마카롱', '와플', '푸딩', '젤리', '캔디', '버거', '피자', '치킨',
    '라멘', '우동', '초밥', '타코', '카레', '김밥', '떡볶이', '순대',
    '호떡', '붕어빵', '번개', '폭풍', '혜성', '로켓', '터보', '니트로',
    '드리프트', '챔피언', '레전드',
  ], [
    'Liam', 'Olivia', 'Noah', 'Emma', 'Oliver', 'Ava', 'Elijah', 'Sophia',
    'James', 'Mia', 'Lucas', 'Amelia', 'Mason', 'Harper', 'Ethan', 'Evelyn',
    'Logan', 'Ella', 'Jack', 'Chloe', 'Leo', 'Grace', 'Henry', 'Zoe',
    'Owen', 'Lily', 'Wyatt', 'Nora', 'Caleb', 'Ruby', 'Ryan', 'Hazel',
    'Isaac', 'Aria', 'Nathan', 'Layla', 'Dylan', 'Stella', 'Max', 'Ivy',
    'Sam', 'Luna', 'Finn', 'Rosie', 'Theo', 'Maya', 'Eli', 'Willow',
    'Jade', 'Toby', 'Iris', 'Ben', 'Sunny', 'Sky', 'Ocean', 'Star',
    'Cocoa', 'Latte', 'Mocha', 'Cheese', 'Mango', 'Peach', 'Lemon', 'Kiwi',
    'Grape', 'Cherry', 'Plum', 'Berry', 'Melon', 'Apple', 'Banana', 'Donut',
    'Cookie', 'Macaron', 'Waffle', 'Pudding', 'Jelly', 'Candy', 'Burger', 'Pizza',
    'Nugget', 'Noodle', 'Taco', 'Sushi', 'Curry', 'Pretzel', 'Bagel', 'Muffin',
    'Pancake', 'Thunder', 'Storm', 'Comet', 'Rocket', 'Turbo', 'Nitro', 'Drift',
    'Champ', 'Legend', 'Blaze',
  ]);

  const MAX_RACERS = 99;

  const state = {
    selectedMapId: window.PixelRace.Maps.list[0].id,
    winMode: 'first',
    pickCount: 1,
    duration: 60,
    chaos: 'high',
    speedMult: 1,
    labelMode: 'all',
    labelSize: (() => { try { return localStorage.getItem('race-label-size') || 'L'; } catch (e) { return 'L'; } })(),
    crtOn: false,
    sfxOn: true,
    bgmOn: true,
    participants: [],
    lastResult: null,
    lobbyPreviewRaf: null,
    lobbyDemoCars: [],
    bannerTimeout: null,
  };

  // DOM Cache
  const $ = (id) => document.getElementById(id);

  function formatTime(sec) {
    if (sec == null || !isFinite(sec)) return '--:--.-';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const t = Math.floor((sec * 10) % 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Parse newline and/or comma separated entries (max 99)
  function parseParticipantsInput(rawText) {
    const tokens = rawText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const exceeded = tokens.length > MAX_RACERS;
    const clipped = tokens.slice(0, MAX_RACERS);

    const palettes = window.PixelRace.Sprites.PALETTES;
    const bodies = window.PixelRace.Sprites.BODY_KEYS;

    const list = clipped.map((name, idx) => ({
      id: `r_${idx}_${name}`,
      name,
      paletteIdx: idx % palettes.length,
      bodyIdx: Math.floor(idx / palettes.length + idx) % bodies.length,
    }));

    return { list, exceeded, rawCount: tokens.length };
  }

  function renderRosterPreview() {
    const raw = $('participants-input').value;
    const { list, exceeded } = parseParticipantsInput(raw);
    state.participants = list;

    const badge = $('participant-count-badge');
    badge.textContent = `${list.length} / ${MAX_RACERS}`;
    badge.classList.toggle('full', list.length === MAX_RACERS);
    badge.classList.toggle('invalid', list.length < 2);

    $('limit-warning').classList.toggle('hidden', !exceeded);

    const preview = $('roster-preview');
    const palettes = window.PixelRace.Sprites.PALETTES;
    if (list.length === 0) {
      preview.innerHTML = `<div class="muted-text" style="padding:8px;">${L('참가자를 2명 이상 입력해 주세요!', 'Enter at least 2 racers!')}</div>`;
    } else {
      const html = list
        .map((p, i) => {
          const color = palettes[p.paletteIdx % palettes.length].main;
          return `<div class="roster-chip" title="${escapeHtml(p.name)}">
            <span class="roster-swatch" style="background:${color}"></span>
            <span class="roster-num">${String(i + 1).padStart(2, '0')}</span>
            <span class="roster-name">${escapeHtml(p.name)}</span>
          </div>`;
        })
        .join('');
      preview.innerHTML = html;
    }

    state.pickCount = Math.max(1, Math.min(Math.max(1, list.length - 1), state.pickCount));
    $('pick-count-val').textContent = state.pickCount;
    $('pick-minus').disabled = state.pickCount <= 1;
    $('pick-plus').disabled = state.pickCount >= Math.max(1, list.length - 1);

    const startBtn = $('btn-start-race');
    startBtn.disabled = list.length < 2;
    const durLabel = state.duration === 60 ? L('약 1분', 'about 1 min') : L(`약 ${state.duration}초`, `about ${state.duration}s`);
    $('start-btn-sub').textContent = L(`${list.length}명 · ${state.pickCount}명 당첨 · ${durLabel}`, `${list.length} racers · pick ${state.pickCount} · ${durLabel}`);
  }

  // The roster is saved in this browser whenever the teacher edits it, and comes back on the next visit.
  // Removing picks for the next round does not overwrite it.
  const ROSTER_KEY = 'race-roster';
  function saveRoster() {
    try {
      const v = $('participants-input').value;
      if (v.trim()) localStorage.setItem(ROSTER_KEY, v);
      else localStorage.removeItem(ROSTER_KEY);
    } catch (e) { /* storage blocked */ }
  }
  function loadRoster() {
    try { return localStorage.getItem(ROSTER_KEY); } catch (e) { return null; }
  }

  function setPreset(count) {
    const names = [];
    for (let i = 0; i < count; i++) {
      names.push(SAMPLE_NAMES[i] || L(`레이서${i + 1}`, `Racer ${i + 1}`));
    }
    $('participants-input').value = count <= 12 ? names.join(', ') : names.join('\n');
    saveRoster();
    renderRosterPreview();
    window.PixelRace.Audio.playClick();
  }

  // =========================================================================
  // MAP SELECTOR & ANIMATED PIXEL LOBBY PREVIEW
  // =========================================================================
  function buildMapCards() {
    const container = $('map-cards');
    container.innerHTML = '';

    window.PixelRace.Maps.list.forEach((map) => {
      const btn = document.createElement('button');
      btn.className = 'map-card' + (map.id === state.selectedMapId ? ' selected' : '');
      btn.dataset.mapId = map.id;

      const thumb = document.createElement('canvas');
      thumb.className = 'map-card-thumb';
      thumb.width = 72;
      thumb.height = 48;
      window.PixelRace.Maps.drawThumbnail(thumb, map, { lineWidth: 4 });

      const info = document.createElement('div');
      info.className = 'map-card-info';
      info.innerHTML = `
        <div class="map-card-title">${escapeHtml(map.name)}</div>
        <div class="map-card-sub">${escapeHtml(map.tags.join(' · '))}</div>
      `;

      btn.appendChild(thumb);
      btn.appendChild(info);
      btn.addEventListener('click', () => {
        state.selectedMapId = map.id;
        window.PixelRace.Audio.playClick();
        updateSelectedMapUI();
      });

      container.appendChild(btn);
    });

    updateSelectedMapUI();
  }

  function updateSelectedMapUI() {
    const map = window.PixelRace.Maps.getById(state.selectedMapId);
    document.querySelectorAll('.map-card').forEach((el) => {
      el.classList.toggle('selected', el.dataset.mapId === map.id);
    });

    $('selected-map-meta').textContent = `${map.name} (${map.laps} LAP)`;
    $('preview-map-name').textContent = L(`${map.name} — ${map.enName}`, map.name);
    $('preview-map-desc').textContent = map.desc;
    $('preview-map-tags').innerHTML = map.tags
      .map((t) => `<span class="map-tag">${escapeHtml(t)}</span>`)
      .join('');

    // Reset cute demo cars cruising in the lobby map preview
    const bodies = window.PixelRace.Sprites.BODY_KEYS;
    state.lobbyDemoCars = Array.from({ length: 8 }, (_, i) => ({
      s: (i / 8) * map.geometry.totalLength,
      lateral: ((i % 3) - 1) * 16,
      speed: 150 + (i % 4) * 28,
      paletteIdx: i * 2,
      bodyKey: bodies[i % bodies.length],
      boost: i === 0 || i === 4,
    }));
  }

  function startLobbyPreviewLoop() {
    if (state.lobbyPreviewRaf) cancelAnimationFrame(state.lobbyPreviewRaf);
    const canvas = $('lobby-map-preview');
    const ctx = canvas.getContext('2d');
    let lastTs = performance.now();

    const step = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      if ($('lobby-view').classList.contains('active')) {
        const map = window.PixelRace.Maps.getById(state.selectedMapId);
        const w = canvas.width;
        const h = canvas.height;
        const sx = w / map.worldW;
        const sy = h / map.worldH;

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(map.getCanvas(), 0, 0, w, h);

        const Sprites = window.PixelRace.Sprites;
        for (const car of state.lobbyDemoCars) {
          car.s = (car.s + car.speed * dt) % map.geometry.totalLength;
          const pt = map.geometry.sampleAt(car.s);
          const x = (pt.x + pt.nx * car.lateral) * sx;
          const y = (pt.y + pt.ny * car.lateral) * sy;

          ctx.save();
          ctx.translate(Math.round(x), Math.round(y));
          ctx.rotate(pt.angle);
          if (car.boost) {
            ctx.fillStyle = '#00e5ff';
            ctx.fillRect(-10, -2, 6, 4);
          }
          const spr = Sprites.getCarSprite(car.bodyKey, car.paletteIdx, false);
          ctx.drawImage(spr, -6, -3, 12, 6);
          ctx.restore();
        }
      }

      state.lobbyPreviewRaf = requestAnimationFrame(step);
    };
    state.lobbyPreviewRaf = requestAnimationFrame(step);
  }

  // =========================================================================
  // RACE ENGINE WIRING & LIVE HUD
  // =========================================================================
  let engine = null;

  function initEngine() {
    engine = new window.PixelRace.RaceEngine($('race-canvas'), $('minimap-canvas'), {
      onCountdown(step) {
        const banner = $('race-banner');
        const lights = $('race-banner-lights');
        const text = $('race-banner-text');
        const sub = $('race-banner-sub');
        const lamps = lights.querySelectorAll('.light-lamp');

        banner.classList.remove('hidden');
        lights.classList.remove('hidden');

        if (step > 0) {
          text.textContent = String(step);
          sub.textContent = step === 3 ? L('엔진 예열 중...', 'Warming up engines...') : step === 2 ? L('출발 준비!', 'Get ready!') : L('클러치 대기!', 'Get set!');
          lamps.forEach((lamp, i) => {
            lamp.className = 'light-lamp' + (i < 4 - step ? ' red' : '');
          });
        } else {
          text.textContent = 'GO!!';
          sub.textContent = L('전속력 질주 개시!', 'Full throttle!');
          lamps.forEach((lamp) => {
            lamp.className = 'light-lamp green';
          });
          clearTimeout(state.bannerTimeout);
          state.bannerTimeout = setTimeout(() => {
            banner.classList.add('hidden');
            lights.classList.add('hidden');
          }, 900);
        }
      },

      onBanner(title, subtitle, durationMs) {
        const banner = $('race-banner');
        const lights = $('race-banner-lights');
        lights.classList.add('hidden');
        $('race-banner-text').textContent = title;
        $('race-banner-sub').textContent = subtitle || '';
        banner.classList.remove('hidden');
        clearTimeout(state.bannerTimeout);
        state.bannerTimeout = setTimeout(() => {
          banner.classList.add('hidden');
        }, durationMs || 1800);
      },

      onRaceEvent(ev) {
        const feed = $('event-feed');
        const toast = document.createElement('div');
        toast.className = `event-toast ${ev.type}`;
        toast.innerHTML = `<span>${ev.icon}</span><span>${escapeHtml(ev.text)}</span>`;
        feed.prepend(toast);
        while (feed.children.length > 4) {
          feed.lastElementChild.remove();
        }
        setTimeout(() => {
          if (toast.parentElement) toast.remove();
        }, 3600);
      },

      onCameraModeChange(mode) {
        $('btn-cam-leader').classList.toggle('active', mode === 'leader');
        $('btn-cam-full').classList.toggle('active', mode === 'full');
        $('btn-cam-tail').classList.toggle('active', mode === 'tail');
      },

      onFollowChange(racer) {
        const banner = $('follow-banner');
        if (racer) {
          $('follow-banner-text').textContent = L('🎯 추적 중: ', '🎯 Following: ') + `#${String(racer.num).padStart(2, '0')} ${racer.name}`;
          banner.classList.remove('hidden');
        } else {
          banner.classList.add('hidden');
        }
      },

      onHudUpdate(snap) {
        $('hud-lap').textContent = `${snap.lap}/${snap.totalLaps}`;
        $('hud-time').textContent = formatTime(snap.raceTime);
        $('hud-leader-name').textContent = snap.leaderName;
        $('hud-progress-fill').style.width = `${Math.round(snap.progress * 100)}%`;
        updateLeaderboard(snap);
      },

      onRaceFinished(result) {
        state.lastResult = result;
        showResultsModal(result);
      },
    });

    window.addEventListener('resize', () => {
      if ($('race-view').classList.contains('active')) {
        engine.resize();
      }
    });
  }

  function updateLeaderboard(snap) {
    const listEl = $('leaderboard-list');
    const query = ($('leaderboard-search').value || '').trim().toLowerCase();
    const rows = snap.standings;

    const statusIcon = (st) => {
      if (st === 'boost') return '🚀';
      if (st === 'boom') return '💥';
      if (st === 'slip') return '🌀';
      if (st === 'finished') return '🏁';
      return '';
    };

    const html = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (query && !r.name.toLowerCase().includes(query)) continue;

      const pct = Math.min(100, Math.max(0, Math.round((r.s / snap.totalRaceDist) * 100)));
      const classes = ['lb-row'];
      if (r.rank === 1) classes.push('rank-1');
      else if (r.rank === 2) classes.push('rank-2');
      else if (r.rank === 3) classes.push('rank-3');
      if (r.finished) classes.push('finished');
      if (r.id === snap.followRacerId) classes.push('followed');

      html.push(
        `<div class="${classes.join(' ')}" data-racer-id="${escapeHtml(r.id)}">
          <span class="lb-rank">${r.rank}</span>
          <span class="lb-color" style="background:${r.colorHex}"></span>
          <span class="lb-name">${escapeHtml(r.name)}</span>
          <span class="lb-status">${statusIcon(r.state)}</span>
          <span class="lb-pct">${r.finished ? 'FIN' : pct + '%'}</span>
        </div>`
      );
    }
    listEl.innerHTML = html.join('');
  }

  function modeLabel(winMode, n) {
    if (winMode === 'last') return n === 1 ? L('💀 꼴찌 당첨', '💀 Last place') : L(`💀 하위 ${n}명`, `💀 Bottom ${n}`);
    return n === 1 ? L('🏆 1등 우승', '🏆 Winner') : L(`🏆 상위 ${n}명`, `🏆 Top ${n}`);
  }

  function pickedOf(result) {
    const n = result.pickCount || 1;
    return result.winMode === 'last' ? result.standings.slice(-n).reverse() : result.standings.slice(0, n);
  }

  const LABEL_SIZES = { M: 1.1, L: 1.5, XL: 2.1 };
  function applyLabelSize() {
    if (!LABEL_SIZES[state.labelSize]) state.labelSize = 'L';
    const names = L({ M: '글자:보통', L: '글자:크게', XL: '글자:아주 크게' }, { M: 'Aa M', L: 'Aa L', XL: 'Aa XL' });
    $('btn-label-size').textContent = names[state.labelSize];
    $('race-view').dataset.labelSize = state.labelSize;
    if (engine) engine.setLabelScale(LABEL_SIZES[state.labelSize]);
  }

  function launchRace() {
    if (state.participants.length < 2) return;
    window.PixelRace.Audio.playClick();

    const map = window.PixelRace.Maps.getById(state.selectedMapId);
    $('lobby-view').classList.remove('active');
    $('race-view').classList.add('active');
    $('results-modal').classList.add('hidden');
    $('event-feed').innerHTML = '';
    $('follow-banner').classList.add('hidden');

    $('hud-map-name').textContent = map.name;
    $('hud-mode-pill').textContent = modeLabel(state.winMode, state.pickCount);
    $('hud-leader-label').textContent = state.winMode === 'last' ? 'LAST' : '1ST';
    $('sidebar-racers-count').textContent = L(`${state.participants.length}명`, `${state.participants.length}`);

    engine.setLabelMode(state.labelMode);
    applyLabelSize();
    engine.startRace({
      mapId: state.selectedMapId,
      participants: state.participants,
      winMode: state.winMode,
      pickCount: state.pickCount,
      duration: state.duration,
      chaos: state.chaos,
      speedMult: state.speedMult,
    });
  }

  function returnToLobby() {
    window.PixelRace.Audio.playClick();
    engine.stop();
    $('results-modal').classList.add('hidden');
    $('race-view').classList.remove('active');
    $('lobby-view').classList.add('active');
    renderRosterPreview();
  }

  // =========================================================================
  // RESULTS / PODIUM MODAL
  // =========================================================================
  function createCarPreviewCanvas(bodyKey, paletteIdx) {
    const c = document.createElement('canvas');
    c.className = 'podium-car-canvas';
    c.width = 60;
    c.height = 36;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const spr = window.PixelRace.Sprites.getCarSprite(bodyKey, paletteIdx, false);
    ctx.drawImage(spr, 4, 5, 52, 26);
    return c;
  }

  function showResultsModal(result) {
    const { standings, winMode, map, totalRaceDist } = result;
    const isLastMode = winMode === 'last';
    const pickedList = pickedOf(result);
    const picked = pickedList[0];
    const pickedIds = new Set(pickedList.map((r) => r.id));
    const n = pickedList.length;

    $('results-mode-badge').textContent = isLastMode
      ? (n === 1 ? '💀 LAST PLACE PICKED' : `💀 BOTTOM ${n} PICKED`)
      : (n === 1 ? '🏆 GRAND PRIX WINNER' : `🏆 TOP ${n} PICKED`);
    $('results-headline').textContent = n === 1
      ? (isLastMode
        ? L(`💀 ${picked.name} 꼴찌 당첨!`, `💀 ${picked.name} came last!`)
        : L(`🏆 ${picked.name} 1등 우승!`, `🏆 ${picked.name} wins!`))
      : (isLastMode ? L(`💀 하위 ${n}명 당첨!`, `💀 Bottom ${n} picked!`) : L(`🏆 상위 ${n}명 당첨!`, `🏆 Top ${n} picked!`));
    const pickedEl = $('results-picked');
    pickedEl.innerHTML = n === 1 ? '' : pickedList
      .map((r) => `<span class="picked-chip"><span class="roster-swatch" style="background:${r.colorHex}"></span>#${r.rank} ${escapeHtml(r.name)}</span>`)
      .join('');
    pickedEl.classList.toggle('hidden', n === 1);
    $('results-subline').textContent = L(`${map.name} · 참가자 ${standings.length}명 · 경기 시간 ${formatTime(result.raceTime)}`, `${map.name} · ${standings.length} racers · Race time ${formatTime(result.raceTime)}`);

    // Build Podium
    const podium = $('podium-section');
    podium.innerHTML = '';

    if (isLastMode) {
      for (const lr of pickedList.slice(0, 3)) {
        const slot = document.createElement('div');
        slot.className = 'podium-slot podium-last';
        const carWrap = document.createElement('div');
        carWrap.className = 'podium-car-wrap';
        carWrap.appendChild(createCarPreviewCanvas(lr.bodyKey, lr.paletteIdx));
        slot.appendChild(carWrap);
        const nameEl = document.createElement('div');
        nameEl.className = 'podium-name';
        nameEl.textContent = lr.name;
        slot.appendChild(nameEl);
        slot.insertAdjacentHTML('beforeend', `<div class="podium-time">RANK #${lr.rank}</div><div class="podium-block">PICKED!</div>`);
        podium.appendChild(slot);
      }
    } else {
      // Display order: 2nd (left), 1st (center), 3rd (right)
      const order = [
        { idx: 1, cls: 'podium-2', label: '2ND' },
        { idx: 0, cls: 'podium-1', label: '1ST' },
        { idx: 2, cls: 'podium-3', label: '3RD' },
      ];
      for (const item of order) {
        const r = standings[item.idx];
        if (!r) continue;
        const slot = document.createElement('div');
        slot.className = `podium-slot ${item.cls}`;
        const carWrap = document.createElement('div');
        carWrap.className = 'podium-car-wrap';
        carWrap.appendChild(createCarPreviewCanvas(r.bodyKey, r.paletteIdx));
        slot.appendChild(carWrap);

        const timeText = r.finished
          ? formatTime(r.finishTime)
          : `${Math.min(99, Math.round((r.s / totalRaceDist) * 100))}%`;

        const nameEl = document.createElement('div');
        nameEl.className = 'podium-name';
        nameEl.textContent = r.name;

        const timeEl = document.createElement('div');
        timeEl.className = 'podium-time';
        timeEl.textContent = timeText;

        const blockEl = document.createElement('div');
        blockEl.className = 'podium-block';
        blockEl.textContent = item.label;

        slot.appendChild(nameEl);
        slot.appendChild(timeEl);
        slot.appendChild(blockEl);
        podium.appendChild(slot);
      }
    }

    // Fun Event Awards
    const topBoost = standings.reduce((a, b) => (b.stats.boosts > a.stats.boosts ? b : a), standings[0]);
    const topBoom = standings.reduce((a, b) => (b.stats.booms > a.stats.booms ? b : a), standings[0]);
    const topSlip = standings.reduce((a, b) => (b.stats.slips > a.stats.slips ? b : a), standings[0]);

    $('awards-row').innerHTML = `
      <div class="award-card">
        <div class="award-title">${L('🚀 니트로 폭주족', '🚀 Nitro Maniac')}</div>
        <div class="award-winner">${escapeHtml(topBoost.name)}</div>
        <div class="award-stat">${L(`부스터 ${topBoost.stats.boosts}회`, `${topBoost.stats.boosts} boosts`)}</div>
      </div>
      <div class="award-card">
        <div class="award-title">${L('💥 오늘의 폭발왕', '💥 Boom King of the Day')}</div>
        <div class="award-winner">${escapeHtml(topBoom.name)}</div>
        <div class="award-stat">${L(`폭발 ${topBoom.stats.booms}회`, `${topBoom.stats.booms} booms`)}</div>
      </div>
      <div class="award-card">
        <div class="award-title">${L('🌀 오프로드 드리프트왕', '🌀 Off-road Drift King')}</div>
        <div class="award-winner">${escapeHtml(topSlip.name)}</div>
        <div class="award-stat">${L(`트랙 이탈 ${topSlip.stats.slips}회`, `${topSlip.stats.slips} slides`)}</div>
      </div>
    `;

    // Full 1~99 Standings Table
    const tbody = $('results-tbody');
    tbody.innerHTML = standings
      .map((r) => {
        const isWinner = pickedIds.has(r.id);
        const pct = Math.min(100, Math.max(0, Math.round((r.s / totalRaceDist) * 100)));
        const rec = r.finished ? formatTime(r.finishTime) : `${pct}%`;
        return `<tr class="${isWinner ? 'winner-row' : ''}">
          <td><strong>#${r.rank}</strong></td>
          <td>
            <div class="res-name-cell">
              <span class="roster-swatch" style="background:${r.colorHex}"></span>
              <span>${escapeHtml(r.name)}</span>
            </div>
          </td>
          <td>${rec}</td>
          <td>${r.stats.boosts}</td>
          <td>${r.stats.booms}</td>
          <td>${r.stats.slips}</td>
        </tr>`;
      })
      .join('');

    $('btn-eliminate-winner').disabled = state.participants.length - n < 2;
    $('results-modal').classList.remove('hidden');
  }

  // =========================================================================
  // SYNCED TOGGLES (CRT / SFX / BGM)
  // =========================================================================
  function syncToggleButtons() {
    document.body.classList.toggle('crt-on', state.crtOn);
    document.body.classList.toggle('crt-off', !state.crtOn);

    $('btn-lobby-crt').textContent = `CRT: ${state.crtOn ? 'ON' : 'OFF'}`;
    $('btn-lobby-crt').classList.toggle('active', state.crtOn);
    $('btn-race-crt').classList.toggle('active', state.crtOn);

    $('btn-lobby-sfx').textContent = `SFX: ${state.sfxOn ? 'ON' : 'OFF'}`;
    $('btn-lobby-sfx').classList.toggle('active', state.sfxOn);
    $('btn-race-sfx').classList.toggle('active', state.sfxOn);

    $('btn-lobby-bgm').textContent = `BGM: ${state.bgmOn ? 'ON' : 'OFF'}`;
    $('btn-lobby-bgm').classList.toggle('active', state.bgmOn);
    $('btn-race-bgm').classList.toggle('active', state.bgmOn);
  }

  function bindEvents() {
    // Participants textarea
    $('participants-input').addEventListener('input', () => {
      saveRoster();
      renderRosterPreview();
    });

    // Preset buttons
    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => setPreset(Number(btn.dataset.preset)));
    });

    // Shuffle / Dedupe / Clear
    $('btn-shuffle').addEventListener('click', () => {
      const names = state.participants.map((p) => p.name);
      for (let i = names.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [names[i], names[j]] = [names[j], names[i]];
      }
      $('participants-input').value = names.join('\n');
      saveRoster();
      renderRosterPreview();
      window.PixelRace.Audio.playClick();
    });

    $('btn-dedupe').addEventListener('click', () => {
      const seen = new Set();
      const unique = [];
      for (const p of state.participants) {
        if (!seen.has(p.name)) {
          seen.add(p.name);
          unique.push(p.name);
        }
      }
      $('participants-input').value = unique.join('\n');
      saveRoster();
      renderRosterPreview();
      window.PixelRace.Audio.playClick();
    });

    $('btn-clear').addEventListener('click', () => {
      $('participants-input').value = '';
      saveRoster();
      renderRosterPreview();
      window.PixelRace.Audio.playClick();
    });

    // Pick count stepper
    const stepPick = (d) => {
      state.pickCount += d;
      renderRosterPreview();
      window.PixelRace.Audio.playClick();
    };
    $('pick-minus').addEventListener('click', () => stepPick(-1));
    $('pick-plus').addEventListener('click', () => stepPick(1));

    // Segmented settings
    document.querySelectorAll('.segmented').forEach((group) => {
      const key = group.dataset.setting;
      group.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          group.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          const val = btn.dataset.value;
          state[key] = key === 'duration' ? Number(val) : val;
          renderRosterPreview();
          window.PixelRace.Audio.playClick();
        });
      });
    });

    // CRT / SFX / BGM buttons (both lobby & race HUD)
    const toggleCrt = () => {
      state.crtOn = !state.crtOn;
      syncToggleButtons();
      window.PixelRace.Audio.playClick();
    };
    const toggleSfx = () => {
      state.sfxOn = !state.sfxOn;
      window.PixelRace.Audio.setSfx(state.sfxOn);
      syncToggleButtons();
      window.PixelRace.Audio.playClick();
    };
    const toggleBgm = () => {
      state.bgmOn = !state.bgmOn;
      window.PixelRace.Audio.setBgm(state.bgmOn);
      if (state.bgmOn && engine && engine.phase === 'racing') {
        window.PixelRace.Audio.startBgm(engine.finalLapAnnounced);
      }
      syncToggleButtons();
      window.PixelRace.Audio.playClick();
    };

    $('btn-lobby-crt').addEventListener('click', toggleCrt);
    $('btn-race-crt').addEventListener('click', toggleCrt);
    $('btn-lobby-sfx').addEventListener('click', toggleSfx);
    $('btn-race-sfx').addEventListener('click', toggleSfx);
    $('btn-lobby-bgm').addEventListener('click', toggleBgm);
    $('btn-race-bgm').addEventListener('click', toggleBgm);

    // Start & Navigation
    $('btn-start-race').addEventListener('click', launchRace);
    $('btn-back-lobby').addEventListener('click', returnToLobby);
    $('btn-restart-race').addEventListener('click', launchRace);

    // Camera controls
    $('btn-cam-leader').addEventListener('click', () => {
      engine.setCameraMode('leader');
      window.PixelRace.Audio.playClick();
    });
    $('btn-cam-full').addEventListener('click', () => {
      engine.setCameraMode('full');
      window.PixelRace.Audio.playClick();
    });
    $('btn-cam-tail').addEventListener('click', () => {
      engine.setCameraMode('tail');
      window.PixelRace.Audio.playClick();
    });
    $('btn-unfollow').addEventListener('click', () => {
      engine.followRacer(null);
      window.PixelRace.Audio.playClick();
    });
    $('minimap-box').addEventListener('click', () => {
      engine.setCameraMode(engine.cameraMode === 'full' ? 'leader' : 'full');
      window.PixelRace.Audio.playClick();
    });

    // Label mode toggle
    $('btn-label-size').addEventListener('click', () => {
      const order = ['M', 'L', 'XL'];
      state.labelSize = order[(order.indexOf(state.labelSize) + 1) % order.length];
      try { localStorage.setItem('race-label-size', state.labelSize); } catch (e) { /* private mode */ }
      applyLabelSize();
      window.PixelRace.Audio.playClick();
    });

    $('btn-labels').addEventListener('click', () => {
      const order = ['all', 'smart', 'off'];
      const labels = L({ smart: '이름:스마트', all: '이름:전체', off: '이름:숨김' }, { smart: 'Names: smart', all: 'Names: all', off: 'Names: off' });
      const next = order[(order.indexOf(state.labelMode) + 1) % order.length];
      state.labelMode = next;
      $('btn-labels').textContent = labels[next];
      engine.setLabelMode(next);
      window.PixelRace.Audio.playClick();
    });

    // Speed toggle (1x / 2x)
    $('btn-speed').addEventListener('click', () => {
      state.speedMult = state.speedMult === 1 ? 2 : 1;
      $('btn-speed').textContent = `${state.speedMult}x`;
      $('btn-speed').classList.toggle('active', state.speedMult === 2);
      engine.setSpeedMult(state.speedMult);
      window.PixelRace.Audio.playClick();
    });

    // Leaderboard row click to follow racer
    $('leaderboard-list').addEventListener('click', (e) => {
      const row = e.target.closest('.lb-row');
      if (!row) return;
      const id = row.dataset.racerId;
      if (engine.followRacerId === id) {
        engine.followRacer(null);
      } else {
        engine.followRacer(id);
      }
      window.PixelRace.Audio.playClick();
    });

    // Results modal actions
    $('btn-rematch').addEventListener('click', launchRace);
    $('btn-results-lobby').addEventListener('click', returnToLobby);
    $('btn-eliminate-winner').addEventListener('click', () => {
      if (!state.lastResult) return;
      const pickedIds = new Set(pickedOf(state.lastResult).map((r) => r.id));
      const remaining = state.participants.filter((p) => !pickedIds.has(p.id)).map((p) => p.name);
      if (remaining.length < 2) return;
      $('participants-input').value = remaining.join('\n');
      renderRosterPreview();
      launchRace();
    });
  }

  // Bootstrap App
  function init() {
    buildMapCards();
    initEngine();
    bindEvents();
    syncToggleButtons();
    applyLabelSize();

    // Saved roster from an earlier visit, or a friendly 12-racer example so the user can start immediately
    $('participants-input').value = loadRoster() ||
      L('민수, 지영, 철수, 영희\n도윤, 서연, 하준, 지아\n시우, 서윤, 예준, 하은', 'Liam, Olivia, Noah, Emma\nOliver, Ava, Elijah, Sophia\nJames, Mia, Lucas, Amelia');
    renderRosterPreview();
    startLobbyPreviewLoop();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
