/* ==========================================================================
   PIXEL GRAND PRIX — RACING ENGINE, PHYSICS, RANDOM EVENTS & CANVAS RENDERER
   ========================================================================== */

(function () {
  window.PixelRace = window.PixelRace || {};

  const CHAOS_RATES = {
    // Expected events per racer per second (scaled slightly so 99 cars stays lively yet balanced)
    normal: { boost: 0.022, boom: 0.015, slip: 0.017 },
    high:   { boost: 0.036, boom: 0.026, slip: 0.029 },
    insane: { boost: 0.056, boom: 0.044, slip: 0.048 },
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  class RaceEngine {
    constructor(canvas, minimapCanvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.minimapCanvas = minimapCanvas;
      this.miniCtx = minimapCanvas.getContext('2d');
      this.cb = callbacks || {};

      this.skidCanvas = document.createElement('canvas');
      this.skidCanvas.width = window.PixelRace.Maps.WORLD_W;
      this.skidCanvas.height = window.PixelRace.Maps.WORLD_H;
      this.skidCtx = this.skidCanvas.getContext('2d');

      this.rafId = null;
      this.lastTs = 0;

      // Race state
      this.phase = 'idle'; // 'idle' | 'countdown' | 'racing' | 'finishing' | 'finished'
      this.map = window.PixelRace.Maps.list[0];
      this.racers = [];
      this.sortedRacers = [];
      this.particles = [];
      this.explosions = [];
      this.floatTexts = [];
      this.weatherParticles = [];

      // Settings
      this.winMode = 'first'; // 'first' | 'last'
      this.targetDuration = 60;
      this.chaosLevel = 'high';
      this.speedMult = 1;
      this.cameraMode = 'leader'; // 'leader' | 'full' | 'tail'
      this.followRacerId = null;
      this.labelMode = 'all'; // 'all' | 'smart' | 'off'
      this.labelScale = 1.5; // name tag size multiplier

      // Timers & Telemetry
      this.countdownTimer = 0;
      this.lastCountdownStep = -1;
      this.raceTime = 0;
      this.finishGraceTimer = 0;
      this.finishTriggered = false;
      this.finalLapAnnounced = false;
      this.finishedCount = 0;
      this.animTick = 0;
      this.hudTimer = 0;

      // Camera transform
      this.cam = { x: 600, y: 400, zoom: 1.8, shake: 0 };

      // Click car on canvas to follow
      this.canvas.addEventListener('click', (e) => this._handleCanvasClick(e));
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      this.canvas.height = Math.max(240, Math.floor(rect.height * dpr));
      this.dpr = dpr;
      this.viewW = rect.width;
      this.viewH = rect.height;
    }

    startRace(config) {
      this.stop();
      this.resize();

      this.map = window.PixelRace.Maps.getById(config.mapId);
      this.winMode = config.winMode || 'first';
      this.pickCount = Math.max(1, Math.min((config.participants.length || 2) - 1, Number(config.pickCount) || 1));
      this.targetDuration = Number(config.duration) || 60;
      this.chaosLevel = config.chaos || 'high';
      this.speedMult = config.speedMult || 1;
      this.cameraMode = this.winMode === 'last' ? 'tail' : 'leader';
      this.followRacerId = null;

      // Clear persistent skidmarks/scorch layer
      this.skidCtx.clearRect(0, 0, this.skidCanvas.width, this.skidCanvas.height);

      // Compute calibrated base speed so race finishes right around targetDuration (~60s)
      this.totalRaceDist = this.map.geometry.totalLength * this.map.laps;
      this.baseSpeed = this.totalRaceDist / (this.targetDuration * 1.05);

      // Build racers with randomized grid order for fair roulette
      const entries = config.participants.slice(0, 99);
      const gridOrder = entries.map((_, idx) => idx);
      for (let i = gridOrder.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [gridOrder[i], gridOrder[j]] = [gridOrder[j], gridOrder[i]];
      }

      const bodyKeys = window.PixelRace.Sprites.BODY_KEYS;
      const palettes = window.PixelRace.Sprites.PALETTES;
      const cols = entries.length <= 20 ? 3 : 4;
      const halfRoad = this.map.roadWidth * 0.5 - 10;

      this.racers = entries.map((p, idx) => {
        const gridSlot = gridOrder[idx];
        const row = Math.floor(gridSlot / cols);
        const col = gridSlot % cols;
        const laneFrac = cols === 1 ? 0 : (col / (cols - 1)) * 2 - 1;
        const lateral = laneFrac * (halfRoad * 0.85);
        // Staggered grid with a car length plus a gap between rows so nobody overlaps
        const rowGap = entries.length > 50 ? 22 : 26;
        const startS = -18 - row * rowGap - (col % 2) * rowGap * 0.5;
        const pt = this.map.geometry.sampleAt(startS);

        return {
          id: p.id,
          num: idx + 1,
          name: p.name,
          paletteIdx: p.paletteIdx % palettes.length,
          colorHex: palettes[p.paletteIdx % palettes.length].main,
          bodyKey: bodyKeys[p.bodyIdx % bodyKeys.length],
          s: startS,
          lateral,
          laneTarget: lateral,
          laneTimer: 1 + Math.random() * 2,
          speed: 0,
          x: pt.x + pt.nx * lateral,
          y: pt.y + pt.ny * lateral,
          angle: pt.angle,
          spinAngle: 0,
          spinVel: 0,
          state: 'normal', // 'normal' | 'boost' | 'boom' | 'slip' | 'finished'
          stateTimer: 0,
          eventCooldown: 2.2 + Math.random() * 3.5,
          slipDir: 1,
          slipDepth: 0,
          // Smooth random pace waves (fair zero-mean per racer!)
          wavePhaseA: Math.random() * Math.PI * 2,
          wavePhaseB: Math.random() * Math.PI * 2,
          waveFreqA: 0.35 + Math.random() * 0.35,
          waveFreqB: 0.14 + Math.random() * 0.22,
          luckSurge: 0,
          luckTimer: 1.5 + Math.random() * 3,
          tieBreak: Math.random(),
          lap: 1,
          finished: false,
          finishTime: null,
          finishRank: null,
          rank: idx + 1,
          stats: {
            boosts: 0,
            booms: 0,
            slips: 0,
          },
        };
      });

      this.sortedRacers = this.racers.slice();
      this.particles = [];
      this.explosions = [];
      this.floatTexts = [];
      this._initWeather();

      // Snap camera to start grid
      const sp = this.map.geometry.sampleAt(-30);
      this.cam.x = sp.x;
      this.cam.y = sp.y;
      this.cam.zoom = this._computeFocusZoom();
      this.cam.shake = 0;

      // Begin 3-2-1-GO countdown
      this.phase = 'countdown';
      this.countdownTimer = 3.2;
      this.lastCountdownStep = 4;
      this.raceTime = 0;
      this.finishGraceTimer = 0;
      this.finishTriggered = false;
      this.finalLapAnnounced = false;
      this.finishedCount = 0;
      this.animTick = 0;
      this.hudTimer = 0;

      if (this.cb.onCameraModeChange) this.cb.onCameraModeChange(this.cameraMode);
      if (this.cb.onCountdown) this.cb.onCountdown(3);

      this.lastTs = performance.now();
      const loop = (ts) => {
        const rawDt = Math.min((ts - this.lastTs) / 1000, 0.05);
        this.lastTs = ts;
        this._update(rawDt);
        this._render();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.phase = 'idle';
      if (window.PixelRace.Audio) {
        window.PixelRace.Audio.stopBgm();
      }
    }

    setCameraMode(mode) {
      this.cameraMode = mode;
      this.followRacerId = null;
      if (this.cb.onFollowChange) this.cb.onFollowChange(null);
      if (this.cb.onCameraModeChange) this.cb.onCameraModeChange(mode);
    }

    followRacer(racerId) {
      this.followRacerId = racerId;
      const r = this.racers.find((x) => x.id === racerId) || null;
      if (this.cb.onFollowChange) this.cb.onFollowChange(r);
    }

    setSpeedMult(mult) {
      this.speedMult = mult;
    }

    setLabelScale(scale) {
      this.labelScale = scale;
    }

    setLabelMode(mode) {
      this.labelMode = mode;
    }

    _computeFocusZoom() {
      const base = Math.min(this.viewW || 960, this.viewH || 600);
      return clamp(base / 285, 1.55, 2.65);
    }

    _computeFullZoom() {
      const zx = (this.viewW || 960) / window.PixelRace.Maps.WORLD_W;
      const zy = (this.viewH || 600) / window.PixelRace.Maps.WORLD_H;
      return Math.min(zx, zy) * 0.96;
    }

    _initWeather() {
      this.weatherParticles = [];
      const wType = this.map.weather;
      if (wType === 'none') return;
      const count = wType === 'snow' ? 90 : wType === 'embers' ? 65 : 45;
      for (let i = 0; i < count; i++) {
        this.weatherParticles.push({
          x: Math.random() * window.PixelRace.Maps.WORLD_W,
          y: Math.random() * window.PixelRace.Maps.WORLD_H,
          vx: wType === 'snow' ? -16 - Math.random() * 18 : wType === 'dust' ? 35 + Math.random() * 25 : (Math.random() - 0.5) * 18,
          vy: wType === 'snow' ? 28 + Math.random() * 26 : wType === 'embers' ? -24 - Math.random() * 30 : 8 + Math.random() * 12,
          size: wType === 'snow' ? (Math.random() > 0.5 ? 3 : 2) : 2,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    _handleCanvasClick(e) {
      if (this.phase === 'idle' || this.racers.length === 0) return;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // Convert screen point to world point
      const wx = (sx - this.viewW / 2) / this.cam.zoom + this.cam.x;
      const wy = (sy - this.viewH / 2) / this.cam.zoom + this.cam.y;

      let closest = null;
      let bestDist = 26 / Math.max(0.7, this.cam.zoom * 0.5);
      for (const r of this.racers) {
        const d = Math.hypot(r.x - wx, r.y - wy);
        if (d < bestDist) {
          bestDist = d;
          closest = r;
        }
      }
      if (closest) {
        this.followRacer(closest.id);
        if (window.PixelRace.Audio) window.PixelRace.Audio.playClick();
      }
    }

    _isNearCamera(x, y) {
      if (this.cameraMode === 'full' && !this.followRacerId) return true;
      const halfW = (this.viewW / 2) / this.cam.zoom + 60;
      const halfH = (this.viewH / 2) / this.cam.zoom + 60;
      return Math.abs(x - this.cam.x) < halfW && Math.abs(y - this.cam.y) < halfH;
    }

    _update(rawDt) {
      const dt = rawDt * (this.phase === 'racing' || this.phase === 'finishing' ? this.speedMult : 1);
      this.animTick += rawDt;

      // Update countdown phase
      if (this.phase === 'countdown') {
        this.countdownTimer -= rawDt;
        const step = Math.ceil(this.countdownTimer);
        if (step !== this.lastCountdownStep && step >= 1 && step <= 3) {
          this.lastCountdownStep = step;
          if (window.PixelRace.Audio) window.PixelRace.Audio.playCountdown(false);
          if (this.cb.onCountdown) this.cb.onCountdown(step);
        }
        if (this.countdownTimer <= 0) {
          this.phase = 'racing';
          if (window.PixelRace.Audio) {
            window.PixelRace.Audio.playCountdown(true);
            window.PixelRace.Audio.startBgm(false);
          }
          if (this.cb.onCountdown) this.cb.onCountdown(0); // GO!
        }
        this._updateWeather(rawDt);
        this._updateCamera(rawDt);
        return;
      }

      if (this.phase !== 'racing' && this.phase !== 'finishing') {
        this._updateWeather(rawDt);
        this._updateParticles(rawDt);
        this._updateCamera(rawDt);
        return;
      }

      this.raceTime += dt;
      this._updateRacers(dt);
      this._sortRacers();
      this._checkMilestonesAndFinish(dt);
      this._updateParticles(dt);
      this._updateWeather(dt);
      this._updateCamera(rawDt);

      // Push HUD updates at ~12 Hz for buttery DOM performance even with 99 racers
      this.hudTimer += rawDt;
      if (this.hudTimer >= 0.08) {
        this.hudTimer = 0;
        if (this.cb.onHudUpdate) {
          this.cb.onHudUpdate(this._buildHudSnapshot());
        }
      }
    }

    _updateRacers(dt) {
      const geom = this.map.geometry;
      const halfRoad = this.map.roadWidth * 0.5 - 7;
      const rates = CHAOS_RATES[this.chaosLevel] || CHAOS_RATES.high;
      const bias = this.map.eventBias;

      // Measure leader & pack median s for subtle elastic pack tension in laps 1-2
      const leaderS = this.sortedRacers.length ? this.sortedRacers[0].s : 0;
      const progressFrac = clamp(leaderS / this.totalRaceDist, 0, 1);
      // Pack median (unfinished cars) for pack-compression: front runners ease off, back markers push
      const running = this.sortedRacers.filter((r) => !r.finished);
      const medianS = running.length ? running[Math.floor(running.length / 2)].s : leaderS;
      // Slipstream: a car close behind the car ahead of it gets a tow, so leads change hands
      const draft = new Map();
      for (let i = 1; i < running.length; i++) {
        const gap = running[i - 1].s - running[i].s;
        if (gap > 4 && gap < 70) draft.set(running[i].id, 0.09 * (1 - gap / 70) + 0.03);
      }

      // Gentle global pace calibration during first 82% so 1-min race consistently lands ~58-63s
      let paceCalibration = 1.0;
      if (this.raceTime > 4 && progressFrac < 0.9 && this.winMode === 'first') {
        const expectedFrac = this.raceTime / this.targetDuration;
        const delta = expectedFrac - progressFrac;
        paceCalibration = clamp(1 + delta * 0.65, 0.86, 1.18);
      }

      for (let i = 0; i < this.racers.length; i++) {
        const r = this.racers[i];
        const pt = geom.sampleAt(r.s);

        if (r.finished) {
          // Coast down gently past the finish line
          r.speed = lerp(r.speed, this.baseSpeed * 0.35, Math.min(1, dt * 1.8));
          r.s += r.speed * dt;
          r.lateral = lerp(r.lateral, r.laneTarget * 0.6, Math.min(1, dt * 2));
          r.spinAngle = lerp(r.spinAngle, 0, Math.min(1, dt * 6));
          const npt = geom.sampleAt(r.s);
          r.x = npt.x + npt.nx * r.lateral;
          r.y = npt.y + npt.ny * r.lateral;
          r.angle = npt.angle + r.spinAngle;
          continue;
        }

        // Smooth independent luck waves (zero-mean random pace variation)
        r.luckTimer -= dt;
        if (r.luckTimer <= 0) {
          r.luckTimer = 1.6 + Math.random() * 2.8;
          r.luckSurge = (Math.random() - 0.5) * 0.34;
        }

        const wave =
          Math.sin(this.raceTime * r.waveFreqA + r.wavePhaseA) * 0.10 +
          Math.sin(this.raceTime * r.waveFreqB + r.wavePhaseB) * 0.07;

        // Catch-up push for cars behind the pack (front runners are never slowed; same rule for every car).
        // Strong early, still present on the last lap, gone only for the final sprint.
        let elastic = 0;
        if (progressFrac < 0.94) {
          const rubberStrength = 0.2 * (progressFrac < 0.6 ? 1 : 1 - ((progressFrac - 0.6) / 0.34) * 0.75);
          const gapFromPack = medianS - r.s;
          elastic = clamp((gapFromPack / (geom.totalLength * 0.18)) * rubberStrength, 0, rubberStrength);
        }

        // Slight slowdown on sharp corners unless boosting
        const cornerDrag = Math.min(0.14, pt.curvature * 0.22);

        // Lane weaving
        r.laneTimer -= dt;
        if (r.laneTimer <= 0) {
          r.laneTimer = 0.9 + Math.random() * 2.0;
          r.laneTarget = (Math.random() * 2 - 1) * (halfRoad * 0.88);
        }

        // State machine & Random Event triggers
        r.eventCooldown -= dt;
        let targetSpeed = this.baseSpeed * paceCalibration * (1 + wave + r.luckSurge + elastic + (draft.get(r.id) || 0) - cornerDrag);

        if (r.state === 'normal') {
          r.spinAngle = lerp(r.spinAngle, 0, Math.min(1, dt * 8));
          r.lateral = lerp(r.lateral, r.laneTarget, Math.min(1, dt * 2.4));

          // Roll for random BOOST / EXPLOSION / OFF-TRACK SLIP!
          if (r.eventCooldown <= 0 && this.raceTime > 1.8) {
            const cornerBoostForSlip = 1 + pt.curvature * 1.4;
            const pBoost = rates.boost * bias.boost * dt;
            // Front runners are far more accident-prone, so 1st place never feels safe (rank-based, same rule for all)
            const hazard = r.rank === 1 ? 4 : r.rank <= 3 ? 1.8 : 1;
            const pBoom = rates.boom * bias.boom * hazard * dt;
            const pSlip = rates.slip * bias.slip * cornerBoostForSlip * hazard * dt;
            const roll = Math.random();

            if (roll < pBoost) {
              this._triggerBoost(r);
            } else if (roll < pBoost + pBoom) {
              this._triggerExplosion(r);
            } else if (roll < pBoost + pBoom + pSlip) {
              this._triggerSlip(r, pt);
            }
          }
        } else if (r.state === 'boost') {
          r.stateTimer -= dt;
          targetSpeed = this.baseSpeed * paceCalibration * 1.66;
          r.lateral = lerp(r.lateral, r.laneTarget, Math.min(1, dt * 3.5));
          r.spinAngle = lerp(r.spinAngle, 0, Math.min(1, dt * 10));

          // Emit pixel nitro sparks
          if (Math.random() < 0.65) {
            this.particles.push({
              x: r.x - Math.cos(r.angle) * 10 + (Math.random() - 0.5) * 4,
              y: r.y - Math.sin(r.angle) * 10 + (Math.random() - 0.5) * 4,
              vx: -Math.cos(r.angle) * (45 + Math.random() * 35),
              vy: -Math.sin(r.angle) * (45 + Math.random() * 35),
              life: 0.22 + Math.random() * 0.16,
              maxLife: 0.38,
              size: Math.random() > 0.5 ? 3 : 2,
              color: Math.random() > 0.4 ? '#00e5ff' : '#ffd43b',
            });
          }

          if (r.stateTimer <= 0) {
            r.state = 'normal';
            r.eventCooldown = 2.6 + Math.random() * 3.2;
          }
        } else if (r.state === 'boom') {
          r.stateTimer -= dt;
          targetSpeed = this.baseSpeed * 0.15;
          r.spinAngle += r.spinVel * dt;
          r.spinVel *= Math.pow(0.18, dt);

          // Heavy rising pixel smoke while charred
          if (Math.random() < 0.55) {
            this.particles.push({
              x: r.x + (Math.random() - 0.5) * 8,
              y: r.y + (Math.random() - 0.5) * 8,
              vx: (Math.random() - 0.5) * 16,
              vy: -14 - Math.random() * 18,
              life: 0.45 + Math.random() * 0.35,
              maxLife: 0.8,
              size: Math.random() > 0.4 ? 4 : 3,
              color: Math.random() > 0.25 ? '#4a4452' : '#ff6a00',
            });
          }

          if (r.stateTimer <= 0) {
            r.state = 'normal';
            r.spinAngle = 0;
            r.spinVel = 0;
            r.eventCooldown = 3.2 + Math.random() * 3.5;
          }
        } else if (r.state === 'slip') {
          r.stateTimer -= dt;
          const recoverPhase = r.stateTimer < 0.95;

          if (!recoverPhase) {
            // Slide wildly OFF THE TRACK past the rumble curb!
            targetSpeed = this.baseSpeed * 0.28;
            const targetOffTrack = r.slipDir * (halfRoad + r.slipDepth);
            r.lateral = lerp(r.lateral, targetOffTrack, Math.min(1, dt * 4.2));
            r.spinAngle += r.spinVel * dt;
            r.spinVel *= Math.pow(0.45, dt);

            // Paint dark skid marks onto persistent track overlay!
            this._stampSkidMark(r.x, r.y, r.angle + r.spinAngle);

            // Kick up map-themed off-track particles (grass/dust/snow/sparks)
            if (Math.random() < 0.65) {
              const pColors = this.map.theme.particleOffTrack;
              this.particles.push({
                x: r.x + (Math.random() - 0.5) * 8,
                y: r.y + (Math.random() - 0.5) * 8,
                vx: (Math.random() - 0.5) * 38,
                vy: (Math.random() - 0.5) * 38,
                life: 0.32 + Math.random() * 0.25,
                maxLife: 0.55,
                size: Math.random() > 0.5 ? 3 : 2,
                color: pColors[Math.floor(Math.random() * pColors.length)],
              });
            }
          } else {
            // Regaining grip and steering back onto the asphalt
            targetSpeed = this.baseSpeed * 0.62;
            r.lateral = lerp(r.lateral, r.laneTarget * 0.7, Math.min(1, dt * 3.6));
            r.spinAngle = lerp(r.spinAngle, 0, Math.min(1, dt * 7));
          }

          if (r.stateTimer <= 0) {
            r.state = 'normal';
            r.spinAngle = 0;
            r.spinVel = 0;
            r.eventCooldown = 3.0 + Math.random() * 3.4;
          }
        }

        // Smooth acceleration / deceleration
        const accelRate = r.state === 'boost' ? 6.0 : r.state === 'boom' ? 8.5 : 3.5;
        r.speed = lerp(r.speed, Math.max(12, targetSpeed), Math.min(1, dt * accelRate));
        r.s += r.speed * dt;

        // Update lap counter
        const currentLap = Math.min(this.map.laps, Math.floor(Math.max(0, r.s) / geom.totalLength) + 1);
        r.lap = currentLap;

        // Check finish line crossing! (sub-frame interpolated exact time for 100% fair photo-finish)
        if (r.s >= this.totalRaceDist) {
          r.finished = true;
          r.state = 'finished';
          const overshoot = r.s - this.totalRaceDist;
          r.finishTime = Math.max(0.01, this.raceTime - overshoot / Math.max(1, r.speed));
          this.finishedCount++;

          if (this.finishedCount === 1 && this.winMode === 'first') {
            this._celebrateBurst(r.x, r.y);
            if (window.PixelRace.Audio) window.PixelRace.Audio.playLap();
          }
        }

        // Compute world coordinates from track spline + lateral offset
        const newPt = geom.sampleAt(r.s);
        r.x = clamp(newPt.x + newPt.nx * r.lateral, 14, window.PixelRace.Maps.WORLD_W - 14);
        r.y = clamp(newPt.y + newPt.ny * r.lateral, 14, window.PixelRace.Maps.WORLD_H - 14);
        r.angle = newPt.angle + r.spinAngle;
      }
    }

    _triggerBoost(r) {
      r.state = 'boost';
      r.stateTimer = 2.1 + Math.random() * 1.2;
      r.stats.boosts++;
      this._addFloatText(r.x, r.y - 12, 'BOOST!', '#00e5ff');

      const noteworthy = this._isEventNoteworthy(r);
      if (noteworthy) {
        if (window.PixelRace.Audio && this._isNearCamera(r.x, r.y)) {
          window.PixelRace.Audio.playBoost();
        }
        if (this.cb.onRaceEvent) {
          this.cb.onRaceEvent({
            type: 'boost',
            icon: '🚀',
            text: L(`${r.name} 부스터 점화!`, `${r.name} hits the nitro!`),
          });
        }
      }
    }

    _triggerExplosion(r) {
      r.state = 'boom';
      r.stateTimer = 2.3 + Math.random() * 1.0;
      r.spinVel = (Math.random() > 0.5 ? 1 : -1) * (7 + Math.random() * 6);
      r.stats.booms++;

      // Spawn multi-frame pixel explosion sprite
      this.explosions.push({
        x: r.x,
        y: r.y,
        age: 0,
        duration: 0.54,
        scale: 1.2 + Math.random() * 0.35,
      });

      // Scorch mark on persistent track layer
      this.skidCtx.fillStyle = 'rgba(12, 10, 14, 0.42)';
      this.skidCtx.fillRect(Math.round(r.x - 8), Math.round(r.y - 6), 16, 12);
      this.skidCtx.fillStyle = 'rgba(30, 22, 24, 0.35)';
      this.skidCtx.fillRect(Math.round(r.x - 5), Math.round(r.y - 9), 10, 18);

      // Fiery blast debris particles
      const blastColors = ['#ffffff', '#ffe647', '#ff7b00', '#ff2e1c', '#453e4d'];
      for (let k = 0; k < 18; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 75;
        this.particles.push({
          x: r.x,
          y: r.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.45,
          maxLife: 0.8,
          size: Math.random() > 0.45 ? 4 : 2,
          color: blastColors[Math.floor(Math.random() * blastColors.length)],
        });
      }

      this._addFloatText(r.x, r.y - 14, 'BOOM!', '#ff7b1c');

      const near = this._isNearCamera(r.x, r.y);
      if (near) {
        this.cam.shake = Math.min(8, this.cam.shake + 4.5);
      }

      if (this._isEventNoteworthy(r)) {
        if (window.PixelRace.Audio && near) {
          window.PixelRace.Audio.playExplosion();
        }
        if (this.cb.onRaceEvent) {
          this.cb.onRaceEvent({
            type: 'boom',
            icon: '💥',
            text: L(`${r.name} 엔진 대폭발!`, `${r.name}'s engine blew up!`),
          });
        }
      }
    }

    _triggerSlip(r, pt) {
      r.state = 'slip';
      r.stateTimer = 2.6 + Math.random() * 1.1;
      r.slipDir = r.lateral >= 0 ? 1 : -1;
      if (Math.abs(r.lateral) < 8) {
        r.slipDir = Math.random() > 0.5 ? 1 : -1;
      }
      r.slipDepth = 26 + Math.random() * 22; // slides clearly OUTSIDE the curb!
      r.spinVel = r.slipDir * (11 + Math.random() * 6);
      r.stats.slips++;

      this._addFloatText(r.x, r.y - 12, 'SLIP!', '#d18cff');

      const near = this._isNearCamera(r.x, r.y);
      if (this._isEventNoteworthy(r)) {
        if (window.PixelRace.Audio && near) {
          window.PixelRace.Audio.playSlip();
        }
        if (this.cb.onRaceEvent) {
          this.cb.onRaceEvent({
            type: 'slip',
            icon: '🌀',
            text: L(`${r.name} 트랙 밖으로 미끄러짐!`, `${r.name} slid off the track!`),
          });
        }
      }
    }

    _isEventNoteworthy(r) {
      if (this.racers.length <= 12) return true;
      if (r.id === this.followRacerId) return true;
      if (this.winMode === 'last') {
        return r.rank >= this.racers.length - 5;
      }
      return r.rank <= 6;
    }

    _stampSkidMark(x, y, ang) {
      const nx = -Math.sin(ang) * 3.5;
      const ny = Math.cos(ang) * 3.5;
      this.skidCtx.fillStyle = 'rgba(14, 12, 18, 0.45)';
      this.skidCtx.fillRect(Math.round(x + nx), Math.round(y + ny), 2, 2);
      this.skidCtx.fillRect(Math.round(x - nx), Math.round(y - ny), 2, 2);
    }

    _addFloatText(x, y, text, color) {
      if (this.floatTexts.length > 45) this.floatTexts.shift();
      this.floatTexts.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
    }

    _celebrateBurst(x, y) {
      const colors = ['#ffd43b', '#ff3355', '#00e5ff', '#39ff7a', '#ff2bd6', '#ffffff'];
      for (let i = 0; i < 45; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 30 + Math.random() * 90;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.9 + Math.random() * 0.7,
          maxLife: 1.6,
          size: 3,
          color: colors[i % colors.length],
        });
      }
    }

    _sortRacers() {
      this.sortedRacers.sort((a, b) => {
        if (a.finished && b.finished) {
          if (a.finishTime !== b.finishTime) return a.finishTime - b.finishTime;
          return a.tieBreak - b.tieBreak;
        }
        if (a.finished) return -1;
        if (b.finished) return 1;
        if (b.s !== a.s) return b.s - a.s;
        return a.tieBreak - b.tieBreak;
      });
      for (let i = 0; i < this.sortedRacers.length; i++) {
        this.sortedRacers[i].rank = i + 1;
      }
    }

    _checkMilestonesAndFinish(dt) {
      const leader = this.sortedRacers[0];
      if (!leader) return;

      // Announce Final Lap!
      if (!this.finalLapAnnounced && leader.lap === this.map.laps) {
        this.finalLapAnnounced = true;
        if (window.PixelRace.Audio) {
          window.PixelRace.Audio.playLap();
          window.PixelRace.Audio.startBgm(true); // faster final lap BGM!
        }
        if (this.cb.onBanner) {
          this.cb.onBanner('FINAL LAP!', L('마지막 바퀴 — 막판 대역전 찬스!', 'Last lap — anything can happen!'), 1900);
        }
        if (this.cb.onRaceEvent) {
          this.cb.onRaceEvent({ type: 'lap', icon: '🏁', text: L('FINAL LAP 돌입! 속도 상승!', 'FINAL LAP! Speeds are climbing!') });
        }
      }

      if (this.winMode === 'first') {
        // Trigger finishing grace window once 1st place crosses
        if (!this.finishTriggered && this.finishedCount >= this.pickCount) {
          this.finishTriggered = true;
          this.phase = 'finishing';
          this.finishGraceTimer = 2.6;
          if (this.cb.onBanner) {
            const sub = this.pickCount === 1
              ? L(`🏆 1등 우승: ${leader.name}`, `🏆 Winner: ${leader.name}`)
              : L(`🏆 상위 ${this.pickCount}명 확정!`, `🏆 Top ${this.pickCount} decided!`);
            this.cb.onBanner('FINISH!', sub, 2400);
          }
          if (window.PixelRace.Audio) {
            window.PixelRace.Audio.stopBgm();
            window.PixelRace.Audio.playVictory();
          }
        }
        if (this.phase === 'finishing') {
          this.finishGraceTimer -= dt;
          if (this.finishGraceTimer <= 0 || this.finishedCount >= this.racers.length) {
            this._completeRace();
          }
        }
      } else {
        // 'last' mode: wait until everyone except the final 1 finishes (or all finish)
        if (!this.finishTriggered && this.finishedCount >= this.racers.length - this.pickCount) {
          this.finishTriggered = true;
          this.phase = 'finishing';
          this.finishGraceTimer = 2.2;
          const lastRacer = this.sortedRacers[this.sortedRacers.length - 1];
          if (this.cb.onBanner) {
            const sub = this.pickCount === 1
              ? L(`💀 꼴찌 당첨: ${lastRacer.name}`, `💀 Last place: ${lastRacer.name}`)
              : L(`💀 하위 ${this.pickCount}명 확정!`, `💀 Bottom ${this.pickCount} decided!`);
            this.cb.onBanner('FINISH!', sub, 2200);
          }
          if (window.PixelRace.Audio) {
            window.PixelRace.Audio.stopBgm();
            window.PixelRace.Audio.playVictory();
          }
        }
        if (this.phase === 'finishing') {
          this.finishGraceTimer -= dt;
          if (this.finishGraceTimer <= 0 || this.finishedCount >= this.racers.length) {
            this._completeRace();
          }
        }
      }
    }

    _completeRace() {
      this.phase = 'finished';
      if (this.cb.onHudUpdate) {
        this.cb.onHudUpdate(this._buildHudSnapshot());
      }
      if (this.cb.onRaceFinished) {
        this.cb.onRaceFinished({
          map: this.map,
          winMode: this.winMode,
          pickCount: this.pickCount,
          raceTime: this.raceTime,
          totalRaceDist: this.totalRaceDist,
          standings: this.sortedRacers.slice(),
        });
      }
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.2, dt);
        p.vy *= Math.pow(0.2, dt);
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.explosions.length - 1; i >= 0; i--) {
        const ex = this.explosions[i];
        ex.age += dt;
        if (ex.age >= ex.duration) this.explosions.splice(i, 1);
      }

      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const ft = this.floatTexts[i];
        ft.y -= 18 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatTexts.splice(i, 1);
      }
    }

    _updateWeather(dt) {
      const W = window.PixelRace.Maps.WORLD_W;
      const H = window.PixelRace.Maps.WORLD_H;
      for (const wp of this.weatherParticles) {
        wp.x += wp.vx * dt;
        wp.y += wp.vy * dt;
        if (wp.x < 0) wp.x += W;
        if (wp.x > W) wp.x -= W;
        if (wp.y < 0) wp.y += H;
        if (wp.y > H) wp.y -= H;
      }
    }

    _updateCamera(rawDt) {
      const W = window.PixelRace.Maps.WORLD_W;
      const H = window.PixelRace.Maps.WORLD_H;
      let targetX = W / 2;
      let targetY = H / 2;
      let targetZoom = this._computeFullZoom();

      const followed = this.followRacerId ? this.racers.find((r) => r.id === this.followRacerId) : null;

      if (followed) {
        targetX = followed.x + Math.cos(followed.angle) * 28;
        targetY = followed.y + Math.sin(followed.angle) * 28;
        targetZoom = this._computeFocusZoom() * 1.12;
      } else if (this.cameraMode === 'full') {
        targetX = W / 2;
        targetY = H / 2;
        targetZoom = this._computeFullZoom();
      } else if (this.cameraMode === 'tail' && this.sortedRacers.length) {
        const tailIdx = this.sortedRacers.length - 1;
        const focusCar = this.sortedRacers[tailIdx];
        targetX = focusCar.x + Math.cos(focusCar.angle) * 25;
        targetY = focusCar.y + Math.sin(focusCar.angle) * 25;
        targetZoom = this._computeFocusZoom();
      } else if (this.sortedRacers.length) {
        // Leader camera: blend 1st + 2nd place so close overtakes stay framed!
        const r1 = this.sortedRacers[0];
        const r2 = this.sortedRacers[1] || r1;
        const dist12 = Math.hypot(r1.x - r2.x, r1.y - r2.y);
        if (dist12 < 140) {
          targetX = lerp(r1.x, r2.x, 0.28) + Math.cos(r1.angle) * 32;
          targetY = lerp(r1.y, r2.y, 0.28) + Math.sin(r1.angle) * 32;
        } else {
          targetX = r1.x + Math.cos(r1.angle) * 34;
          targetY = r1.y + Math.sin(r1.angle) * 34;
        }
        targetZoom = this._computeFocusZoom();
      }

      // Clamp camera inside world bounds when zoomed in
      const halfVisW = (this.viewW / 2) / targetZoom;
      const halfVisH = (this.viewH / 2) / targetZoom;
      if (halfVisW * 2 < W) {
        targetX = clamp(targetX, halfVisW - 20, W - halfVisW + 20);
      } else {
        targetX = W / 2;
      }
      if (halfVisH * 2 < H) {
        targetY = clamp(targetY, halfVisH - 20, H - halfVisH + 20);
      } else {
        targetY = H / 2;
      }

      const smooth = Math.min(1, rawDt * 6.5);
      this.cam.x = lerp(this.cam.x, targetX, smooth);
      this.cam.y = lerp(this.cam.y, targetY, smooth);
      this.cam.zoom = lerp(this.cam.zoom, targetZoom, Math.min(1, rawDt * 5.0));
      this.cam.shake = Math.max(0, this.cam.shake - rawDt * 18);
    }

    _buildHudSnapshot() {
      const leader = this.sortedRacers[0];
      const last = this.sortedRacers[this.sortedRacers.length - 1];
      const focusTarget = this.winMode === 'last' ? last : leader;
      const prog = focusTarget ? clamp(focusTarget.s / this.totalRaceDist, 0, 1) : 0;

      return {
        raceTime: this.raceTime,
        lap: leader ? leader.lap : 1,
        totalLaps: this.map.laps,
        leaderName: focusTarget ? focusTarget.name : '-',
        progress: prog,
        standings: this.sortedRacers,
        totalRaceDist: this.totalRaceDist,
        followRacerId: this.followRacerId,
      };
    }

    // =========================================================================
    // RENDER PIPELINE (CRISP PIXEL ART)
    // =========================================================================
    _render() {
      const ctx = this.ctx;
      const dpr = this.dpr || 1;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;

      // Background fill
      ctx.fillStyle = this.map.theme.bg;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Camera transform + micro screen shake
      const shakeX = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake * 2 : 0;
      const shakeY = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake * 2 : 0;

      ctx.save();
      ctx.translate(Math.round(this.viewW / 2 + shakeX), Math.round(this.viewH / 2 + shakeY));
      ctx.scale(this.cam.zoom, this.cam.zoom);
      ctx.translate(-Math.round(this.cam.x), -Math.round(this.cam.y));

      // 1. Pre-rendered Pixel-Art Map Terrain & Track
      ctx.drawImage(this.map.getCanvas(), 0, 0);

      // 2. Persistent Tire Skidmarks & Explosion Scorch Craters
      ctx.drawImage(this.skidCanvas, 0, 0);

      // 3. Draw Cars (back to front by rank so leaders render on top!)
      const Sprites = window.PixelRace.Sprites;
      for (let i = this.sortedRacers.length - 1; i >= 0; i--) {
        const r = this.sortedRacers[i];
        this._drawCar(ctx, r, Sprites);
      }

      // 4. Overhead Pixel Start/Finish Gantry Arch (cars drive underneath!)
      this._drawStartGantry(ctx);

      // 5. Pixel Explosions (multi-frame)
      const expFrames = Sprites.getExplosionFrames();
      for (const ex of this.explosions) {
        const frameIdx = Math.min(expFrames.length - 1, Math.floor((ex.age / ex.duration) * expFrames.length));
        const img = expFrames[frameIdx];
        const sz = 32 * ex.scale;
        ctx.drawImage(img, Math.round(ex.x - sz / 2), Math.round(ex.y - sz / 2), sz, sz);
      }

      // 6. Pixel Particles (nitro, smoke, blast debris, off-track dirt/snow)
      for (const p of this.particles) {
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // 7. Ambient Pixel Weather (snowflakes, embers, dust, neon rain)
      this._drawWeather(ctx);

      // 8. Leader Pixel Crown
      if (this.sortedRacers.length > 0 && this.phase !== 'countdown') {
        const first = this.sortedRacers[0];
        Sprites.drawPixelCrown(ctx, first.x, first.y);
      }

      ctx.restore(); // exit world transform

      // 9. Crisp Screen-Space Nameplates & Event Popups (never blurry!)
      this._drawScreenOverlays(ctx);

      ctx.restore();

      // 10. Minimap Radar
      this._renderMinimap();
    }

    _drawCar(ctx, r, Sprites) {
      const sprite = Sprites.getCarSprite(r.bodyKey, r.paletteIdx, r.state === 'boom');

      ctx.save();
      ctx.translate(Math.round(r.x), Math.round(r.y));

      // Highlight ring if this car is actively followed
      if (r.id === this.followRacerId) {
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-14, -10, 28, 20);
      }

      ctx.rotate(r.angle);

      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.fillRect(-9, -4, 20, 10);

      // Nitro Boost Flame behind car
      if (r.state === 'boost') {
        Sprites.drawBoostFlame(ctx, this.animTick);
      }

      // Crisp pixel car sprite (20x10 world px)
      ctx.drawImage(sprite, -10, -5, 20, 10);

      ctx.restore();
    }

    _drawStartGantry(ctx) {
      const sp = this.map.geometry.sampleAt(0);
      const halfSpan = this.map.roadWidth * 0.5 + 12;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.angle);

      // Overhead pixel truss beam
      ctx.fillStyle = '#0c0b14';
      ctx.fillRect(-6, -halfSpan, 12, halfSpan * 2);
      ctx.fillStyle = '#2d294a';
      ctx.fillRect(-4, -halfSpan + 2, 8, halfSpan * 2 - 4);

      // Checkered center banner
      for (let y = -halfSpan + 6; y < halfSpan - 6; y += 6) {
        ctx.fillStyle = Math.floor((y + halfSpan) / 6) % 2 === 0 ? '#ffd43b' : '#ff3355';
        ctx.fillRect(-2, y, 4, 4);
      }

      // Signal lamps on gantry
      const lightColor =
        this.phase === 'countdown'
          ? '#ff2a4b'
          : this.phase === 'racing' || this.phase === 'finishing'
          ? '#39ff7a'
          : '#ffd43b';
      ctx.fillStyle = lightColor;
      ctx.fillRect(-3, -12, 6, 4);
      ctx.fillRect(-3, -2, 6, 4);
      ctx.fillRect(-3, 8, 6, 4);

      ctx.restore();
    }

    _drawWeather(ctx) {
      const wType = this.map.weather;
      if (wType === 'none') return;

      for (const wp of this.weatherParticles) {
        if (wType === 'snow') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), wp.size, wp.size);
        } else if (wType === 'embers') {
          ctx.fillStyle = Math.sin(this.animTick * 8 + wp.phase) > 0 ? '#ffd43b' : '#ff5e00';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), 2, 2);
        } else if (wType === 'dust') {
          ctx.fillStyle = 'rgba(245, 214, 155, 0.45)';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), 4, 2);
        } else if (wType === 'neon') {
          ctx.fillStyle = wp.phase > Math.PI ? 'rgba(0, 240, 255, 0.32)' : 'rgba(255, 43, 214, 0.28)';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), 2, 6);
        }
      }
    }

    _drawScreenOverlays(ctx) {
      const toScreen = (wx, wy) => ({
        x: (wx - this.cam.x) * this.cam.zoom + this.viewW / 2,
        y: (wy - this.cam.y) * this.cam.zoom + this.viewH / 2,
      });

      // 1. Floating Event Badges (BOOST! / BOOM! / SLIP!)
      ctx.font = 'bold 11px "Press Start 2P", "Galmuri11", monospace';
      ctx.textAlign = 'center';
      for (const ft of this.floatTexts) {
        const sp = toScreen(ft.x, ft.y);
        if (sp.x < -60 || sp.x > this.viewW + 60 || sp.y < -30 || sp.y > this.viewH + 30) continue;
        ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        ctx.fillStyle = '#000000';
        ctx.fillText(ft.text, Math.round(sp.x) + 2, Math.round(sp.y) + 2);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(sp.x), Math.round(sp.y));
      }
      ctx.globalAlpha = 1;

      // 2. Smart / All Racer Nameplates
      if (this.labelMode === 'off') return;

      const ls = this.labelScale || 1;
      const fontPx = Math.round(12 * ls);
      ctx.font = `bold ${fontPx}px "Galmuri11", monospace`;
      ctx.textAlign = 'center';
      const placedBoxes = [];
      const padX = Math.round(6 * ls);
      const swW = Math.max(4, Math.round(4 * ls));
      const drawList = [];

      // Prioritize labels: followed car -> active event -> top ranks (or bottom ranks in 'last' mode)
      const candidates = [];
      const total = this.sortedRacers.length;
      for (const r of this.sortedRacers) {
        const isPriority =
          r.id === this.followRacerId ||
          r.state === 'boost' ||
          r.state === 'boom' ||
          r.state === 'slip' ||
          (this.winMode === 'last' ? r.rank > total - 7 : r.rank <= 7);

        if (this.labelMode === 'all' || total <= 14 || isPriority) {
          candidates.push(r);
        }
      }

      // Draw followed / top candidates first so they claim clean screen space
      for (const r of candidates) {
        const sp = toScreen(r.x, r.y);
        if (sp.x < -50 || sp.x > this.viewW + 50 || sp.y < -30 || sp.y > this.viewH + 30) continue;

        const label = r.name.length > 12 ? r.name.slice(0, 11) + '…' : r.name;
        const textW = ctx.measureText(label).width;
        const boxW = Math.ceil(textW) + padX * 2 + swW;
        const boxH = fontPx + Math.round(6 * ls);
        let bx = Math.round(sp.x - boxW / 2);
        let by = Math.round(sp.y - 16 * Math.min(this.cam.zoom, 1.8) - boxH + 6);

        // Simple de-overlap check in smart mode
        if (this.labelMode === 'smart' && r.id !== this.followRacerId && r.rank > 3) {
          let overlaps = false;
          for (const b of placedBoxes) {
            if (bx < b.x + b.w + 2 && bx + boxW + 2 > b.x && by < b.y + b.h + 2 && by + boxH + 2 > b.y) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) continue;
        }

        placedBoxes.push({ x: bx, y: by, w: boxW, h: boxH });
        drawList.push({ r, label, bx, by, boxW, boxH });
      }

      // Draw back-to-front so the leaders' tags sit on top in a tight pack
      for (let k = drawList.length - 1; k >= 0; k--) {
        const { r, label, bx, by, boxW, boxH } = drawList[k];

        // Crisp pixel nameplate pill
        ctx.fillStyle = r.id === this.followRacerId ? 'rgba(0, 85, 115, 0.94)' : 'rgba(12, 10, 22, 0.86)';
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle =
          r.rank === 1
            ? '#ffd43b'
            : r.id === this.followRacerId
            ? '#00e5ff'
            : r.state === 'boost'
            ? '#00e5ff'
            : r.state === 'boom'
            ? '#ff7b1c'
            : r.state === 'slip'
            ? '#d18cff'
            : '#000000';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, boxW, boxH);

        // Color swatch dot
        ctx.fillStyle = r.colorHex;
        ctx.fillRect(bx + 3, by + Math.round(boxH * 0.25), swW, Math.round(boxH * 0.5));

        ctx.fillStyle = r.rank === 1 ? '#ffe87a' : '#ffffff';
        ctx.fillText(label, bx + boxW / 2 + swW / 2 + 1, by + Math.round(boxH / 2 + fontPx * 0.38));
      }
    }

    _renderMinimap() {
      const mCanvas = this.minimapCanvas;
      const mCtx = this.miniCtx;
      const w = mCanvas.width;
      const h = mCanvas.height;

      window.PixelRace.Maps.drawThumbnail(mCanvas, this.map, { lineWidth: 5 });

      const sx = w / window.PixelRace.Maps.WORLD_W;
      const sy = h / window.PixelRace.Maps.WORLD_H;

      // Draw all up to 99 racers as crisp pixel dots
      for (let i = this.sortedRacers.length - 1; i >= 0; i--) {
        const r = this.sortedRacers[i];
        const mx = Math.round(r.x * sx);
        const my = Math.round(r.y * sy);
        const isLeader = i === 0;
        const isFollowed = r.id === this.followRacerId;
        const sz = isLeader || isFollowed ? 5 : 3;

        mCtx.fillStyle = '#000000';
        mCtx.fillRect(mx - Math.floor(sz / 2) - 1, my - Math.floor(sz / 2) - 1, sz + 2, sz + 2);
        mCtx.fillStyle = isFollowed ? '#00e5ff' : isLeader ? '#ffd43b' : r.colorHex;
        mCtx.fillRect(mx - Math.floor(sz / 2), my - Math.floor(sz / 2), sz, sz);
      }

      // Draw current camera viewport box on radar when zoomed in
      if (this.cameraMode !== 'full' || this.followRacerId) {
        const vw = (this.viewW / this.cam.zoom) * sx;
        const vh = (this.viewH / this.cam.zoom) * sy;
        const vx = this.cam.x * sx - vw / 2;
        const vy = this.cam.y * sy - vh / 2;
        mCtx.strokeStyle = 'rgba(0, 229, 255, 0.8)';
        mCtx.lineWidth = 1.5;
        mCtx.strokeRect(Math.round(vx), Math.round(vy), Math.round(vw), Math.round(vh));
      }
    }
  }

  window.PixelRace.RaceEngine = RaceEngine;
})();
