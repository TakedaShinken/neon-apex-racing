// Neon Apex Racing - Main Game Core & Game Loop

class Game {
  constructor() {
    this.state = 'TITLE'; // TITLE, COUNTDOWN, RACING, PAUSED, FINISHED

    // Core Engines
    this.audio = new AudioManager();
    this.ui = new UIManager();

    // Three.js Core
    this.container = document.getElementById('canvas-container');
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.cameraController = null;
    this.particleSystem = null;
    this.trackManager = null;

    // Entities
    this.playerCar = null;
    this.playerPhysics = null;
    this.competitors = [];
    this.numCompetitors = 3;

    // Race Tracking
    this.totalLaps = 3;
    this.raceTimer = 0;
    this.currentLapTime = 0;
    this.bestLapTime = Infinity;
    this.playerRank = 1;
    this.countdownTimer = 0;

    // Input States
    this.keys = {};
    this.clock = new THREE.Clock();

    // Title Showcase
    this.showcaseAngle = 0;

    this.init();
  }

  init() {
    // 1. Setup Three.js Scene & Renderer
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030614);
    this.scene.fog = new THREE.FogExp2(0x030614, 0.003);

    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      2000
    );
    this.camera.position.set(0, 5, -12);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // 2. Setup Lights
    this.setupLighting();

    // 3. Subsystem Inits
    this.cameraController = new CameraController(this.camera);
    this.particleSystem = new ParticleSystem(this.scene);
    this.trackManager = new TrackManager(this.scene);

    // 4. Create Track & Cars
    this.loadTrack(0);
    this.createPlayerCar(0x00f0ff, 0x00f0ff);
    this.createCompetitors();

    // 5. Setup UI Callbacks
    this.setupUIHandlers();

    // 6. Setup Input Listeners
    this.setupInputs();

    // 7. Resize handling
    window.addEventListener('resize', () => this.onResize());

    // 8. Start Loop
    this.animate();
  }

  setupLighting() {
    const ambientLight = new THREE.AmbientLight(0x223355, 1.2);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xaaccff, 1.8);
    dirLight.position.set(60, 120, 80);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 400;
    const d = 120;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);
  }

  loadTrack(trackIndex) {
    const config = this.trackManager.buildTrack(trackIndex);
    this.scene.fog.color.setHex(config.skyColor);
    this.scene.fog.density = config.fogDensity || 0.003;
    this.scene.background.setHex(config.skyColor);
  }

  createPlayerCar(bodyColor, neonColor) {
    if (this.playerCar) {
      this.scene.remove(this.playerCar.group);
    }

    this.playerPhysics = new VehiclePhysics();
    this.playerCar = new CarModel({
      bodyColor: bodyColor,
      neonColor: neonColor,
      isPlayer: true
    });

    this.scene.add(this.playerCar.group);

    // Collision sound callback
    this.playerPhysics.onCollision = (intensity) => {
      this.audio.playCrash(intensity);
      this.cameraController.shake(intensity * 0.6);
      this.particleSystem.emitSparks(this.playerPhysics.position, 12);
    };

    this.placeOnStartingGrid(this.playerPhysics, 0);
    this.playerCar.update(this.playerPhysics);
  }

  createCompetitors(difficulty = this.currentDifficulty || 'MEDIUM') {
    this.competitors.forEach(ai => ai.destroy(this.scene));
    this.competitors = [];
    this.currentDifficulty = difficulty;

    const aiColors = [
      { body: 0xff0055, neon: 0xff0055, name: 'CYBER-X' },
      { body: 0xffe600, neon: 0xffe600, name: 'VOLT-9' },
      { body: 0x9d00ff, neon: 0x9d00ff, name: 'PHANTOM' },
      { body: 0x00ff66, neon: 0x00ff66, name: 'VIPER' }
    ];

    for (let i = 0; i < this.numCompetitors; i++) {
      const cfg = aiColors[i % aiColors.length];
      const ai = new AICarController(i, {
        name: cfg.name,
        bodyColor: cfg.body,
        neonColor: cfg.neon,
        difficulty: difficulty
      });
      ai.initModel(this.scene);
      this.placeOnStartingGrid(ai.physics, i + 1);
      ai.model.update(ai.physics);
      this.competitors.push(ai);
    }
  }

  placeOnStartingGrid(physics, gridSlot) {
    if (!this.trackManager.curve) return;

    // Place slightly behind start line
    const curveLength = this.trackManager.trackLength;
    const startU = 0.0;
    const slotOffsetDistance = 8.0 + gridSlot * 12.0;
    const slotU = (1.0 - (slotOffsetDistance / curveLength)) % 1.0;

    const point = this.trackManager.curve.getPointAt(slotU);
    const tangent = this.trackManager.curve.getTangentAt(slotU).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    // Alternate left and right lanes
    const laneSide = (gridSlot % 2 === 0) ? -1 : 1;
    const laneOffset = laneSide * 3.2;

    const startPos = point.clone().addScaledVector(right, laneOffset);
    startPos.y += 0.2;

    const heading = Math.atan2(tangent.x, tangent.z);
    physics.reset(startPos, heading);
  }

  setupUIHandlers() {
    this.ui.onTrackChange = (trackId) => {
      this.loadTrack(trackId);
      this.placeOnStartingGrid(this.playerPhysics, 0);
      this.playerCar.update(this.playerPhysics);
      this.competitors.forEach((ai, i) => {
        this.placeOnStartingGrid(ai.physics, i + 1);
        ai.model.update(ai.physics);
      });
    };

    this.ui.onDifficultyChange = (difficulty) => {
      this.currentDifficulty = difficulty;
      this.competitors.forEach(ai => ai.applyDifficulty(difficulty));
    };

    this.ui.onColorChange = (bodyColor, neonColor) => {
      if (this.playerCar) {
        this.playerCar.setColor(bodyColor, neonColor);
      }
    };

    this.ui.onStartRace = (trackId, bodyColor, neonColor, difficulty) => {
      if (difficulty) {
        this.currentDifficulty = difficulty;
        this.competitors.forEach(ai => ai.applyDifficulty(difficulty));
      }
      this.audio.init();
      this.audio.resume();
      this.startCountdown();
    };

    this.ui.onTogglePause = () => {
      if (this.state === 'RACING') {
        this.state = 'PAUSED';
        this.ui.showPauseScreen(true);
      } else if (this.state === 'PAUSED') {
        this.state = 'RACING';
        this.ui.showPauseScreen(false);
      }
    };

    this.ui.onResume = () => {
      this.state = 'RACING';
      this.ui.showPauseScreen(false);
    };

    this.ui.onRestart = () => {
      this.ui.showPauseScreen(false);
      this.ui.showResultsScreen(false);
      this.startCountdown();
    };

    this.ui.onQuit = () => {
      this.state = 'TITLE';
      this.audio.stopBGM();
      this.ui.showTitleScreen(true);
      this.resetRace();
    };
  }

  setupInputs() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;

      // Camera view toggle
      if (e.code === 'KeyC' || e.code === 'KeyV') {
        this.cameraController.toggleMode();
      }

      // Quick reset car
      if (e.code === 'KeyR' && this.state === 'RACING') {
        const nearest = this.trackManager.getNearestPointOnTrack(this.playerPhysics.position);
        const heading = Math.atan2(nearest.tangent.x, nearest.tangent.z);
        this.playerPhysics.reset(nearest.point.clone().add(new THREE.Vector3(0, 0.5, 0)), heading);
      }

      // Pause toggle
      if (e.code === 'Escape') {
        this.ui.onTogglePause();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Mobile / Touch controls
    const bindTouch = (btnId, keyName) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.addEventListener('touchstart', (e) => { e.preventDefault(); this.keys[keyName] = true; });
      btn.addEventListener('touchend', (e) => { e.preventDefault(); this.keys[keyName] = false; });
      btn.addEventListener('mousedown', () => { this.keys[keyName] = true; });
      btn.addEventListener('mouseup', () => { this.keys[keyName] = false; });
    };

    bindTouch('btn-gas', 'KeyW');
    bindTouch('btn-brake', 'KeyS');
    bindTouch('btn-left', 'KeyA');
    bindTouch('btn-right', 'KeyD');
    bindTouch('btn-drift', 'Space');
    bindTouch('btn-nitro', 'ShiftLeft');
  }

  startCountdown() {
    this.resetRace();
    this.state = 'COUNTDOWN';
    this.ui.showTitleScreen(false);
    this.ui.showHUD(true);
    this.countdownTimer = 3.8;
    this.audio.playCountdown(false);
    this.ui.showCountdown('3');
  }

  resetRace() {
    this.raceTimer = 0;
    this.currentLapTime = 0;
    this.bestLapTime = Infinity;
    this.playerPhysics.lap = 1;
    this.playerPhysics.lastCheckpoint = -1;
    this.playerPhysics.isFinished = false;
    this.playerPhysics.driftScore = 0;

    this.placeOnStartingGrid(this.playerPhysics, 0);
    this.playerCar.update(this.playerPhysics);

    this.competitors.forEach((ai, i) => {
      this.placeOnStartingGrid(ai.physics, i + 1);
      ai.physics.lap = 1;
      ai.physics.lastCheckpoint = -1;
      ai.physics.isFinished = false;
      ai.model.update(ai.physics);
    });

    this.particleSystem.clear();
  }

  updatePlayerInputs() {
    if (this.state !== 'RACING') {
      this.playerPhysics.inputs.forward = false;
      this.playerPhysics.inputs.backward = false;
      this.playerPhysics.inputs.left = false;
      this.playerPhysics.inputs.right = false;
      this.playerPhysics.inputs.drift = false;
      this.playerPhysics.inputs.nitro = false;
      return;
    }

    this.playerPhysics.inputs.forward = !!(this.keys['KeyW'] || this.keys['ArrowUp']);
    this.playerPhysics.inputs.backward = !!(this.keys['KeyS'] || this.keys['ArrowDown']);
    this.playerPhysics.inputs.left = !!(this.keys['KeyA'] || this.keys['ArrowLeft']);
    this.playerPhysics.inputs.right = !!(this.keys['KeyD'] || this.keys['ArrowRight']);
    this.playerPhysics.inputs.drift = !!(this.keys['Space']);
    this.playerPhysics.inputs.nitro = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.keys['KeyN']);
  }

  update(dt) {
    if (dt <= 0) return;

    if (this.state === 'TITLE') {
      // Rotate camera around car for title showcase
      this.showcaseAngle += dt * 0.4;
      const radius = 9.0;
      const carPos = this.playerPhysics.position;
      this.camera.position.set(
        carPos.x + Math.cos(this.showcaseAngle) * radius,
        carPos.y + 3.0 + Math.sin(this.showcaseAngle * 0.5) * 1.0,
        carPos.z + Math.sin(this.showcaseAngle) * radius
      );
      this.camera.lookAt(carPos.x, carPos.y + 0.8, carPos.z);
      return;
    }

    if (this.state === 'PAUSED') return;

    // Countdown state management
    if (this.state === 'COUNTDOWN') {
      const prevTimer = this.countdownTimer;
      this.countdownTimer -= dt;

      if (prevTimer > 3.0 && this.countdownTimer <= 3.0) {
        this.audio.playCountdown(false);
        this.ui.showCountdown('3');
      } else if (prevTimer > 2.0 && this.countdownTimer <= 2.0) {
        this.audio.playCountdown(false);
        this.ui.showCountdown('2');
      } else if (prevTimer > 1.0 && this.countdownTimer <= 1.0) {
        this.audio.playCountdown(false);
        this.ui.showCountdown('1');
      } else if (prevTimer > 0.0 && this.countdownTimer <= 0.0) {
        this.audio.playCountdown(true);
        this.ui.showCountdown('GO!');
        this.state = 'RACING';
        this.audio.startBGM();
      }
    }

    if (this.state === 'RACING' || this.state === 'FINISHED') {
      this.raceTimer += dt;
      this.currentLapTime += dt;
    }

    // 1. Process Inputs
    this.updatePlayerInputs();

    // 2. Update Player Physics & Visuals
    this.playerPhysics.update(dt, this.trackManager);
    this.playerCar.update(this.playerPhysics);

    // 3. Update Competitor AIs
    if (this.state === 'RACING' || this.state === 'FINISHED') {
      this.competitors.forEach(ai => {
        ai.update(dt, this.trackManager, this.playerPhysics.position);
        // Check collision between player and AI
        if (this.playerPhysics.checkVehicleCollision(ai.physics)) {
          this.audio.playCrash(0.4);
          this.particleSystem.emitSparks(this.playerPhysics.position, 8);
          this.cameraController.shake(0.3);
        }
      });

      // Competitor vs Competitor Collisions
      for (let i = 0; i < this.competitors.length; i++) {
        for (let j = i + 1; j < this.competitors.length; j++) {
          this.competitors[i].physics.checkVehicleCollision(this.competitors[j].physics);
        }
      }
    } else {
      this.competitors.forEach(ai => {
        ai.physics.inputs.forward = false;
        ai.physics.inputs.backward = false;
        ai.physics.update(dt, this.trackManager);
        ai.model.update(ai.physics);
      });
    }

    // 4. Boost Pad Triggers
    this.checkBoostPads(this.playerPhysics);

    // 5. Checkpoint & Lap System
    this.checkCheckpoints(this.playerPhysics, true);
    this.competitors.forEach(ai => this.checkCheckpoints(ai.physics, false));

    // 6. Calculate Real-time Race Positions (Ranks)
    this.updateRanks();

    // 7. Update Particles & Sound FX
    this.updateParticlesAndAudio(dt);

    // 8. Update Camera
    this.cameraController.update(dt, this.playerPhysics);

    // 9. Update UI HUD & Minimap
    this.ui.update(
      this.playerPhysics,
      {
        playerRank: this.playerRank,
        currentLapTime: this.currentLapTime,
        bestLapTime: this.bestLapTime,
        totalTime: this.raceTimer
      },
      this.trackManager,
      this.competitors
    );
  }

  checkBoostPads(physics) {
    if (!this.trackManager.boostPads) return;
    this.trackManager.boostPads.forEach(pad => {
      const dSq = physics.position.distanceToSquared(pad.position);
      if (dSq < pad.radius * pad.radius) {
        if (!physics.isBoosting) {
          physics.isBoosting = true;
          physics.nitroAmount = 100;
          this.audio.playNitroBoost();
          this.cameraController.shake(0.4);
          this.particleSystem.emitSparks(physics.position, 16);
        }
      }
    });
  }

  checkCheckpoints(physics, isPlayer) {
    const checkpoints = this.trackManager.checkpoints;
    if (!checkpoints || checkpoints.length === 0) return;

    const num = checkpoints.length;
    const nextIndex = (physics.lastCheckpoint + 1) % num;
    const targetCheckpoint = checkpoints[nextIndex];

    const dSq = (physics.position.x - targetCheckpoint.position.x) ** 2 +
                (physics.position.z - targetCheckpoint.position.z) ** 2;

    if (dSq < (targetCheckpoint.radius * 1.5) ** 2) {
      physics.lastCheckpoint = nextIndex;

      // If crossed finish line checkpoint (index 0) after completing all previous checkpoints
      if (nextIndex === 0 && physics.lastCheckpointCompletedAll) {
        physics.lastCheckpointCompletedAll = false;

        if (isPlayer) {
          this.audio.playCheckpoint();
          if (this.currentLapTime < this.bestLapTime) {
            this.bestLapTime = this.currentLapTime;
          }
          this.currentLapTime = 0;
        }

        physics.lap++;

        if (physics.lap > this.totalLaps && !physics.isFinished) {
          physics.isFinished = true;
          if (isPlayer) {
            this.onPlayerFinished();
          }
        }
      }

      // Check if player passed last intermediate checkpoint before finish line
      if (nextIndex === num - 1) {
        physics.lastCheckpointCompletedAll = true;
      }
    }
  }

  updateRanks() {
    const drivers = [
      { isPlayer: true, physics: this.playerPhysics },
      ...this.competitors.map(ai => ({ isPlayer: false, physics: ai.physics }))
    ];

    drivers.forEach(d => {
      const nearest = this.trackManager.getNearestPointOnTrack(d.physics.position);
      // Total score = lap * 1.0 + progress (0..1)
      d.totalProgress = (d.physics.lap - 1) + nearest.u;
    });

    drivers.sort((a, b) => b.totalProgress - a.totalProgress);

    const playerIndex = drivers.findIndex(d => d.isPlayer);
    this.playerRank = playerIndex + 1;
  }

  onPlayerFinished() {
    this.state = 'FINISHED';
    this.audio.playFinishFanfare();
    this.particleSystem.emitConfetti(this.playerPhysics.position, 120);

    setTimeout(() => {
      this.ui.showResultsScreen(true, {
        rank: this.playerRank,
        totalTime: this.raceTimer,
        bestLap: this.bestLapTime,
        driftScore: this.playerPhysics.driftScore
      });
    }, 1200);
  }

  updateParticlesAndAudio(dt) {
    const speedRatio = Math.min(1.0, this.playerPhysics.velocity.length() / this.playerPhysics.maxSpeed);

    // 1. Audio update
    this.audio.updateEngine(
      this.playerPhysics.rpm,
      this.playerPhysics.inputs.forward,
      speedRatio
    );
    this.audio.updateDrift(this.playerPhysics.driftIntensity);

    // 2. Tire Smoke Particle
    if (this.playerPhysics.isDrifting || (this.playerPhysics.inputs.backward && speedRatio > 0.3)) {
      const tirePositions = this.playerCar.getTirePositions();
      tirePositions.forEach(p => {
        this.particleSystem.emitTireSmoke(p, this.playerPhysics.velocity, 0x00f0ff);
      });
    }

    // 3. Nitro Flames
    if (this.playerPhysics.isBoosting) {
      const exhausts = this.playerCar.getExhaustPositions();
      const forwardDir = new THREE.Vector3(
        Math.sin(this.playerPhysics.heading),
        0,
        Math.cos(this.playerPhysics.heading)
      );
      exhausts.forEach((pos, idx) => {
        this.particleSystem.emitNitroFlame(pos, forwardDir, idx % 2 === 0);
      });
    }

    // 4. Update Particle System
    this.particleSystem.update(dt, this.camera);
  }

  onResize() {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.1, this.clock.getDelta());
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}

// Start Game on Window Load
window.addEventListener('DOMContentLoaded', () => {
  window.game = new Game();
});
