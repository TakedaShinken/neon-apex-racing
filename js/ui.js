// HUD & User Interface Management for Neon Apex Racing

class UIManager {
  constructor() {
    // HUD Elements
    this.hud = document.getElementById('hud');
    this.speedValue = document.getElementById('speed-value');
    this.gearDisplay = document.getElementById('gear-display');
    this.nitroBar = document.getElementById('nitro-bar');
    this.posValue = document.getElementById('pos-value');
    this.lapDisplay = document.getElementById('lap-display');
    this.currentTime = document.getElementById('current-time');
    this.bestTime = document.getElementById('best-time');
    this.driftBadge = document.getElementById('drift-badge');
    this.countdownDisplay = document.getElementById('countdown-display');
    this.speedLines = document.getElementById('speed-lines');
    this.pauseBtn = document.getElementById('pause-btn');

    // Minimap Canvas
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas ? this.minimapCanvas.getContext('2d') : null;

    // Screens
    this.screenTitle = document.getElementById('screen-title');
    this.screenPause = document.getElementById('screen-pause');
    this.screenResults = document.getElementById('screen-results');

    // Result screen elements
    this.resultRank = document.getElementById('result-rank');
    this.resTotalTime = document.getElementById('res-total-time');
    this.resBestLap = document.getElementById('res-best-lap');
    this.resDriftScore = document.getElementById('res-drift-score');

    this.selectedTrack = 0;
    this.selectedDifficulty = 'MEDIUM';
    this.selectedColor = 0x00f0ff;
    this.selectedNeon = 0x00f0ff;

    this.setupListeners();
  }

  setupListeners() {
    // Track select buttons
    document.querySelectorAll('.track-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.track-btn').forEach(b => b.classList.remove('selected'));
        const target = e.currentTarget;
        target.classList.add('selected');
        this.selectedTrack = parseInt(target.dataset.track, 10);
        if (this.onTrackChange) this.onTrackChange(this.selectedTrack);
      });
    });

    // Difficulty select buttons
    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('selected'));
        const target = e.currentTarget;
        target.classList.add('selected');
        this.selectedDifficulty = target.dataset.diff || 'MEDIUM';
        if (this.onDifficultyChange) this.onDifficultyChange(this.selectedDifficulty);
      });
    });

    // Body color pickers
    document.querySelectorAll('.color-dot').forEach(dot => {
      dot.addEventListener('click', (e) => {
        document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('selected'));
        const target = e.currentTarget;
        target.classList.add('selected');
        this.selectedColor = parseInt(target.dataset.color, 16);
        this.selectedNeon = parseInt(target.dataset.neon || target.dataset.color, 16);
        if (this.onColorChange) this.onColorChange(this.selectedColor, this.selectedNeon);
      });
    });

    // Start Race Button
    const startBtn = document.getElementById('btn-start-race');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        if (this.onStartRace) this.onStartRace(this.selectedTrack, this.selectedColor, this.selectedNeon, this.selectedDifficulty);
      });
    }

    // Pause / Resume Buttons
    if (this.pauseBtn) {
      this.pauseBtn.addEventListener('click', () => {
        if (this.onTogglePause) this.onTogglePause();
      });
    }

    const btnResume = document.getElementById('btn-resume');
    if (btnResume) {
      btnResume.addEventListener('click', () => {
        if (this.onResume) this.onResume();
      });
    }

    const btnRestart = document.getElementById('btn-restart');
    if (btnRestart) {
      btnRestart.addEventListener('click', () => {
        if (this.onRestart) this.onRestart();
      });
    }

    const btnQuit = document.getElementById('btn-quit');
    if (btnQuit) {
      btnQuit.addEventListener('click', () => {
        if (this.onQuit) this.onQuit();
      });
    }

    const btnRetry = document.getElementById('btn-retry');
    if (btnRetry) {
      btnRetry.addEventListener('click', () => {
        if (this.onRestart) this.onRestart();
      });
    }

    const btnMenu = document.getElementById('btn-menu');
    if (btnMenu) {
      btnMenu.addEventListener('click', () => {
        if (this.onQuit) this.onQuit();
      });
    }
  }

  showHUD(show = true) {
    if (this.hud) this.hud.style.display = show ? 'block' : 'none';
    if (this.pauseBtn) this.pauseBtn.style.display = show ? 'block' : 'none';
  }

  showTitleScreen(show = true) {
    if (this.screenTitle) this.screenTitle.style.display = show ? 'flex' : 'none';
    if (show) {
      this.showHUD(false);
      this.showPauseScreen(false);
      this.showResultsScreen(false);
    }
  }

  showPauseScreen(show = true) {
    if (this.screenPause) this.screenPause.style.display = show ? 'flex' : 'none';
  }

  showResultsScreen(show = true, stats = {}) {
    if (this.screenResults) this.screenResults.style.display = show ? 'flex' : 'none';
    if (show) {
      this.showHUD(false);
      const ranks = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
      if (this.resultRank) this.resultRank.textContent = ranks[stats.rank - 1] || `${stats.rank}th`;
      if (this.resTotalTime) this.resTotalTime.textContent = this.formatTime(stats.totalTime);
      if (this.resBestLap) this.resBestLap.textContent = this.formatTime(stats.bestLap);
      if (this.resDriftScore) this.resDriftScore.textContent = Math.floor(stats.driftScore || 0).toLocaleString();
    }
  }

  showCountdown(text) {
    if (!this.countdownDisplay) return;
    this.countdownDisplay.textContent = text;
    this.countdownDisplay.classList.add('show');
    setTimeout(() => {
      this.countdownDisplay.classList.remove('show');
    }, 850);
  }

  update(playerPhysics, raceState, track, competitors = []) {
    if (!playerPhysics) return;

    // 1. Speed & Gear
    if (this.speedValue) this.speedValue.textContent = playerPhysics.speedKmh;
    if (this.gearDisplay) this.gearDisplay.textContent = playerPhysics.inputs.backward && playerPhysics.getForwardSpeed() < -1 ? 'R' : `G${playerPhysics.gear}`;

    // 2. Nitro Bar
    if (this.nitroBar) {
      const pct = (playerPhysics.nitroAmount / playerPhysics.maxNitro) * 100;
      this.nitroBar.style.width = `${pct}%`;
      if (playerPhysics.isBoosting) {
        this.nitroBar.classList.add('boosting');
      } else {
        this.nitroBar.classList.remove('boosting');
      }
    }

    // 3. Speed Lines Effect
    if (this.speedLines) {
      if (playerPhysics.speedKmh > 180 || playerPhysics.isBoosting) {
        this.speedLines.classList.add('active');
      } else {
        this.speedLines.classList.remove('active');
      }
    }

    // 4. Position & Lap
    if (this.posValue) {
      const suffix = ['st', 'nd', 'rd', 'th'][Math.min(3, (raceState.playerRank || 1) - 1)];
      this.posValue.textContent = `${raceState.playerRank || 1}${suffix}`;
    }

    if (this.lapDisplay) {
      this.lapDisplay.innerHTML = `LAP <span>${Math.min(3, playerPhysics.lap || 1)}</span>/3`;
    }

    // 5. Times
    if (this.currentTime) {
      this.currentTime.textContent = this.formatTime(raceState.currentLapTime);
    }
    if (this.bestTime) {
      this.bestTime.textContent = raceState.bestLapTime < Infinity ? this.formatTime(raceState.bestLapTime) : '--:--.--';
    }

    // 6. Drift Score Badge
    if (this.driftBadge) {
      if (playerPhysics.isDrifting && playerPhysics.driftScore > 50) {
        this.driftBadge.textContent = `DRIFT +${Math.floor(playerPhysics.driftScore)}`;
        this.driftBadge.classList.add('visible');
      } else {
        this.driftBadge.classList.remove('visible');
      }
    }

    // 7. Render Minimap
    this.renderMinimap(track, playerPhysics, competitors);
  }

  renderMinimap(track, playerPhysics, competitors) {
    if (!this.minimapCtx || !track || !track.curvePoints || track.curvePoints.length === 0) return;

    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;

    ctx.clearRect(0, 0, w, h);

    // Compute bounding box of track to fit nicely
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    track.curvePoints.forEach(p => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    });

    const rangeX = maxX - minX || 1;
    const rangeZ = maxZ - minZ || 1;
    const padding = 25;
    const scale = Math.min((w - padding * 2) / rangeX, (h - padding * 2) / rangeZ);

    const toMapCoord = (x, z) => ({
      x: padding + (x - minX) * scale,
      y: padding + (z - minZ) * scale
    });

    // Draw Track Line
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();

    track.curvePoints.forEach((p, idx) => {
      const coord = toMapCoord(p.x, p.z);
      if (idx === 0) ctx.moveTo(coord.x, coord.y);
      else ctx.lineTo(coord.x, coord.y);
    });
    ctx.closePath();
    ctx.stroke();

    // Draw Competitors (Red/Pink dots)
    competitors.forEach(ai => {
      const coord = toMapCoord(ai.physics.position.x, ai.physics.position.z);
      ctx.fillStyle = '#ff0055';
      ctx.beginPath();
      ctx.arc(coord.x, coord.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw Player (Cyan glowing dot)
    const playerCoord = toMapCoord(playerPhysics.position.x, playerPhysics.position.z);
    ctx.fillStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(playerCoord.x, playerCoord.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0; // reset
  }

  formatTime(seconds) {
    if (!seconds || seconds <= 0 || seconds === Infinity) return '00:00.00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  }
}

window.UIManager = UIManager;
