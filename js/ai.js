// AI Competitor Driver Logic for Neon Apex Racing with Pure Pursuit & Anti-Stuck System

class AICarController {
  constructor(index, options = {}) {
    this.index = index;
    this.name = options.name || `RIVAL 0${index + 1}`;
    this.bodyColor = options.bodyColor || 0xff0055;
    this.neonColor = options.neonColor || 0xff0055;
    this.difficulty = options.difficulty || 'MEDIUM';

    // AI Driving Characteristics
    this.laneOffset = (Math.random() - 0.5) * 6.0; // Lane preference (-3m to +3m)
    this.boostCooldown = 2.0 + Math.random() * 4.0;
    this.stuckTimer = 0;
    this.personalityFactor = 0.9 + Math.random() * 0.2; // 0.9 - 1.1 variance

    // Physics Engine instance
    this.physics = new VehiclePhysics({
      maxSpeed: 70,
      acceleration: 60,
      steerSpeed: 4.5,
      grip: 0.96
    });

    this.model = null;
    this.applyDifficulty(this.difficulty);
  }

  applyDifficulty(difficulty = 'MEDIUM') {
    this.difficulty = difficulty.toUpperCase();
    
    if (this.difficulty === 'EASY') {
      this.targetSpeed = 48 * this.personalityFactor; // ~170 km/h
      this.physics.maxSpeed = this.targetSpeed;
      this.physics.acceleration = 45 * this.personalityFactor;
      this.physics.steerSpeed = 3.8;
      this.nitroAggressiveness = 0.015;
      this.cornerBrakeThreshold = 0.45;
    } else if (this.difficulty === 'HARD') {
      this.targetSpeed = 78 * this.personalityFactor; // ~280 km/h
      this.physics.maxSpeed = this.targetSpeed;
      this.physics.acceleration = 85 * this.personalityFactor;
      this.physics.steerSpeed = 5.2;
      this.nitroAggressiveness = 0.04;
      this.cornerBrakeThreshold = 0.75;
    } else { // MEDIUM
      this.targetSpeed = 62 * this.personalityFactor; // ~225 km/h
      this.physics.maxSpeed = this.targetSpeed;
      this.physics.acceleration = 65 * this.personalityFactor;
      this.physics.steerSpeed = 4.5;
      this.nitroAggressiveness = 0.025;
      this.cornerBrakeThreshold = 0.6;
    }
  }

  initModel(scene) {
    this.model = new CarModel({
      bodyColor: this.bodyColor,
      neonColor: this.neonColor,
      isPlayer: false
    });
    scene.add(this.model.group);
  }

  update(dt, track, playerPos) {
    if (!track || !track.curve) return;

    const currentSpeed = Math.abs(this.physics.getForwardSpeed());

    // 1. Anti-Stuck Watchdog
    if (currentSpeed < 4.0) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 1.2) {
        // Recover AI to road center smoothly
        this.recoverToTrack(track);
        this.stuckTimer = 0;
        return;
      }
    } else {
      this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2.0);
    }

    // 2. Calculate current progress on track
    const currentNearest = track.getNearestPointOnTrack(this.physics.position, this.physics.currentSegmentIndex);
    this.physics.trackProgress = currentNearest.u;
    this.physics.currentSegmentIndex = currentNearest.index;

    // 3. Dynamic Lookahead for Pure Pursuit Pathfinding
    const lookAheadDistance = Math.max(16.0, 14.0 + currentSpeed * 0.35);
    const curveLength = track.trackLength;
    const lookAheadU = (currentNearest.u + (lookAheadDistance / curveLength)) % 1.0;

    const targetPoint = track.curve.getPointAt(lookAheadU);
    const targetTangent = track.curve.getTangentAt(lookAheadU).normalize();
    const right = new THREE.Vector3(-targetTangent.z, 0, targetTangent.x).normalize();

    // Target with lateral lane position
    const targetWithLane = targetPoint.clone().addScaledVector(right, this.laneOffset);

    // 4. Pure Pursuit Steering Calculation
    const toTarget = targetWithLane.clone().sub(this.physics.position);
    toTarget.y = 0;
    const distToTarget = toTarget.length();
    if (distToTarget > 0.001) toTarget.normalize();

    const forwardDir = new THREE.Vector3(
      Math.sin(this.physics.heading),
      0,
      Math.cos(this.physics.heading)
    );

    // Cross product Y: positive when target is to the right, negative when to the left
    const cross = forwardDir.z * toTarget.x - forwardDir.x * toTarget.z;
    const dot = forwardDir.dot(toTarget);

    // Proportional steering input
    const steerGain = 2.4;
    this.physics.inputs.steerValue = Math.max(-1.0, Math.min(1.0, cross * steerGain));

    // 5. Cornering Curvature & Speed Regulation
    const currentTangent = track.curve.getTangentAt(currentNearest.u).normalize();
    const futureTangent = track.curve.getTangentAt((currentNearest.u + 0.05) % 1.0).normalize();
    const trackTurnAngle = Math.acos(Math.max(-1, Math.min(1, currentTangent.dot(futureTangent))));

    // Corner entry braking
    const shouldBrake = trackTurnAngle > this.cornerBrakeThreshold && currentSpeed > (this.targetSpeed * 0.65);

    if (shouldBrake || dot < 0.2) {
      this.physics.inputs.forward = false;
      this.physics.inputs.backward = true;
      this.physics.inputs.drift = (trackTurnAngle > 0.8);
    } else {
      this.physics.inputs.forward = true;
      this.physics.inputs.backward = false;
      this.physics.inputs.drift = false;
    }

    // 6. Tactical Nitro Boost
    this.boostCooldown -= dt;
    if (
      this.boostCooldown <= 0 &&
      trackTurnAngle < 0.25 &&
      dot > 0.85 &&
      this.physics.nitroAmount > 35 &&
      Math.random() < this.nitroAggressiveness
    ) {
      this.physics.inputs.nitro = true;
      this.boostCooldown = 4.0 + Math.random() * 5.0;
    } else if (this.physics.nitroAmount < 15 || trackTurnAngle > 0.4) {
      this.physics.inputs.nitro = false;
    }

    // 7. Update Physics & Sync 3D Model
    this.physics.update(dt, track);
    if (this.model) {
      this.model.update(this.physics);
    }
  }

  recoverToTrack(track) {
    if (!track || !track.curve) return;

    const nearest = track.getNearestPointOnTrack(this.physics.position);
    const safeU = (nearest.u + 0.015) % 1.0;
    const safePoint = track.curve.getPointAt(safeU);
    const safeTangent = track.curve.getTangentAt(safeU).normalize();
    const right = new THREE.Vector3(-safeTangent.z, 0, safeTangent.x).normalize();

    // Place slightly towards assigned lane on road
    const recoverPos = safePoint.clone().addScaledVector(right, this.laneOffset * 0.5);
    recoverPos.y = track.getSurfaceAt(recoverPos.x, recoverPos.z).height + 0.2;

    const heading = Math.atan2(safeTangent.x, safeTangent.z);
    this.physics.reset(recoverPos, heading);
    this.physics.scalarSpeed = this.targetSpeed * 0.5; // Give instant launch boost
    if (this.model) {
      this.model.update(this.physics);
    }
  }

  reset(position, heading) {
    this.physics.reset(position, heading);
    this.stuckTimer = 0;
    if (this.model) {
      this.model.update(this.physics);
    }
  }

  destroy(scene) {
    if (this.model && this.model.group) {
      scene.remove(this.model.group);
    }
  }
}

window.AICarController = AICarController;
