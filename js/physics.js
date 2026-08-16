// Vehicle Physics Engine & Collision Detection for Neon Apex Racing

class VehiclePhysics {
  constructor(options = {}) {
    // Spatial properties
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.heading = 0; // Yaw angle (radians)
    this.pitch = 0;   // Suspension pitch (tilt up/down)
    this.roll = 0;    // Suspension roll (tilt left/right)
    this.steerAngle = 0; // Front wheel steer angle
    this.wheelRotation = 0;

    // Vehicle Specs - Supercar tuning
    this.maxSpeed = options.maxSpeed || 95;       // ~240 km/h
    this.maxReverseSpeed = options.maxReverseSpeed || 30;
    this.nitroMaxSpeed = options.nitroMaxSpeed || 135; // ~340 km/h
    this.acceleration = options.acceleration || 75; // Snappy acceleration
    this.brakeForce = options.brakeForce || 110;
    this.steerSpeed = options.steerSpeed || 3.6;
    this.maxSteerAngle = options.maxSteerAngle || 0.65;
    this.drag = options.drag || 0.008;
    this.grip = options.grip || 0.95;
    this.driftGrip = options.driftGrip || 0.78;

    // Dimensions for collision
    this.length = 4.2;
    this.width = 2.0;
    this.height = 1.2;
    this.boundingRadius = 2.3;

    // Drift state
    this.isDrifting = false;
    this.driftAngle = 0;
    this.driftScore = 0;
    this.driftIntensity = 0;

    // Nitro state
    this.nitroAmount = 100;
    this.maxNitro = 100;
    this.isBoosting = false;
    this.nitroRechargeRate = 4.0; // Recharge per second

    // Elevation & Jump
    this.altitude = 0;
    this.verticalVelocity = 0;
    this.isGrounded = true;
    this.gravity = 50;

    // Input state
    this.inputs = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      drift: false,
      nitro: false
    };

    // Tracking for AI & Lap
    this.trackDistance = 0;
    this.currentSegmentIndex = 0;
    this.lap = 1;
    this.lastCheckpoint = -1;
    this.isFinished = false;
    this.speedKmh = 0;
    this.rpm = 0;
    this.gear = 1;
  }

  update(dt, track) {
    if (dt <= 0 || dt > 0.1) dt = 0.016;

    // 1. Steering computation (Left = +steer/+heading to turn left, Right = -steer/-heading to turn right)
    let targetSteer = 0;
    if (typeof this.inputs.steerValue === 'number') {
      targetSteer = Math.max(-1.0, Math.min(1.0, this.inputs.steerValue)) * this.maxSteerAngle;
    } else {
      if (this.inputs.left) targetSteer += this.maxSteerAngle;
      if (this.inputs.right) targetSteer -= this.maxSteerAngle;
    }

    // Dynamic steering response depending on speed
    const forwardSpeed = this.getForwardSpeed();
    const speedRatio = Math.min(1.0, Math.abs(forwardSpeed) / this.maxSpeed);
    const effectiveSteerSpeed = this.steerSpeed * (1.0 - speedRatio * 0.3);
    this.steerAngle += (targetSteer - this.steerAngle) * effectiveSteerSpeed * dt * 6.0;

    // 2. Nitro Handling
    if (this.inputs.nitro && this.nitroAmount > 5 && (this.inputs.forward || forwardSpeed > 10)) {
      this.isBoosting = true;
      this.nitroAmount = Math.max(0, this.nitroAmount - 35 * dt);
    } else {
      this.isBoosting = false;
      if (this.nitroAmount < this.maxNitro) {
        this.nitroAmount = Math.min(this.maxNitro, this.nitroAmount + this.nitroRechargeRate * dt);
      }
    }

    // 3. Drift Logic
    const wantsDrift = this.inputs.drift && Math.abs(this.steerAngle) > 0.1 && forwardSpeed > 15;
    if (wantsDrift) {
      this.isDrifting = true;
      const driftDir = Math.sign(this.steerAngle);
      this.driftAngle += (driftDir * 0.45 - this.driftAngle) * 4.0 * dt;
      this.driftIntensity = Math.min(1.0, Math.abs(this.driftAngle) * 2.5);
      this.driftScore += Math.abs(forwardSpeed) * this.driftIntensity * dt * 10;
      // Bonus nitro gain on successful drift
      this.nitroAmount = Math.min(this.maxNitro, this.nitroAmount + 12 * dt);
    } else {
      this.isDrifting = false;
      this.driftAngle += (0 - this.driftAngle) * 6.0 * dt;
      this.driftIntensity = Math.max(0, this.driftIntensity - dt * 4.0);
    }

    // 4. Engine Power & Acceleration
    const currentMaxSpeed = this.isBoosting ? this.nitroMaxSpeed : this.maxSpeed;
    let targetAccel = 0;

    if (this.inputs.forward) {
      targetAccel = this.acceleration * (this.isBoosting ? 2.2 : 1.0);
      // Top speed tapering
      if (this.scalarSpeed > 0) {
        const speedRatio = Math.min(1.0, this.scalarSpeed / currentMaxSpeed);
        targetAccel *= (1.0 - Math.pow(speedRatio, 3));
      }
    } else if (this.inputs.backward) {
      if (this.scalarSpeed > 2) {
        // Active brake
        targetAccel = -this.brakeForce;
      } else {
        // Reverse
        targetAccel = -this.acceleration * 0.45;
      }
    } else {
      // Natural rolling deceleration
      targetAccel = -Math.sign(this.scalarSpeed) * 12.0;
    }

    // Apply acceleration to speed
    this.scalarSpeed = (this.scalarSpeed || 0) + targetAccel * dt;

    // Apply air drag
    this.scalarSpeed *= (1.0 - this.drag * dt * 60);

    // Clamp speed limits
    if (this.scalarSpeed > currentMaxSpeed) {
      this.scalarSpeed += (currentMaxSpeed - this.scalarSpeed) * dt * 5.0;
    } else if (this.scalarSpeed < -this.maxReverseSpeed) {
      this.scalarSpeed = -this.maxReverseSpeed;
    }

    // 5. Yaw & Orientation update
    if (Math.abs(this.scalarSpeed) > 0.5) {
      const turnMultiplier = this.isDrifting ? 1.5 : 1.0;
      const turnFactor = Math.sign(this.scalarSpeed);
      const angularVelocity = this.steerAngle * 1.8 * turnMultiplier * turnFactor;
      this.heading += angularVelocity * dt;
    }

    // 6. Vector Velocity Computation with Lateral Drift Slip
    const forwardDir = new THREE.Vector3(
      Math.sin(this.heading),
      0,
      Math.cos(this.heading)
    );
    const rightDir = new THREE.Vector3(
      Math.cos(this.heading),
      0,
      -Math.sin(this.heading)
    );

    // Lateral slide velocity when drifting
    this.lateralSlip = (this.lateralSlip || 0);
    if (this.isDrifting) {
      const targetSlip = this.steerAngle * this.scalarSpeed * 0.4;
      this.lateralSlip += (targetSlip - this.lateralSlip) * dt * 6.0;
    } else {
      this.lateralSlip += (0 - this.lateralSlip) * dt * 10.0;
    }

    // Velocity vector
    this.velocity.copy(forwardDir).multiplyScalar(this.scalarSpeed)
      .add(rightDir.clone().multiplyScalar(this.lateralSlip));

    // 7. Apply position displacement
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    // 8. Track surface height & gravity handling
    if (track) {
      const trackSurface = track.getSurfaceAt(this.position.x, this.position.z, this.currentSegmentIndex);
      this.currentSegmentIndex = trackSurface.index || 0;
      const targetY = trackSurface.height;
      const roadNormal = trackSurface.normal;

      if (this.position.y < targetY) {
        this.position.y = targetY;
        this.verticalVelocity = 0;
        this.isGrounded = true;
      } else if (this.position.y > targetY + 0.1) {
        // Airborne
        this.verticalVelocity -= this.gravity * dt;
        this.position.y += this.verticalVelocity * dt;
        this.isGrounded = false;
        if (this.position.y < targetY) {
          this.position.y = targetY;
          this.verticalVelocity = 0;
          this.isGrounded = true;
        }
      } else {
        this.position.y = targetY;
        this.isGrounded = true;
      }

      // Check track bounds collision
      this.handleTrackCollisions(track);
    }

    // 9. Wheel rotation & Suspension visual dynamics
    const currentSpeed = this.scalarSpeed || 0;
    this.speedKmh = Math.round(Math.abs(currentSpeed) * 3.6);
    this.wheelRotation += (currentSpeed / 1.0) * dt;

    // Suspension Pitch (Nose up on accel, down on brake)
    const targetPitch = (targetAccel / this.acceleration) * -0.06;
    this.pitch += (targetPitch - this.pitch) * 8.0 * dt;

    // Suspension Roll (Lean into turns)
    const targetRoll = -(this.steerAngle * (currentSpeed / this.maxSpeed)) * 0.15;
    this.roll += (targetRoll - this.roll) * 8.0 * dt;

    // Calculate RPM & Simulated Gear
    this.updateGears(currentSpeed);
  }

  updateGears(forwardSpeed) {
    const speed = Math.max(0, forwardSpeed);
    if (speed < 15) this.gear = 1;
    else if (speed < 32) this.gear = 2;
    else if (speed < 52) this.gear = 3;
    else if (speed < 72) this.gear = 4;
    else if (speed < 95) this.gear = 5;
    else if (speed < 130) this.gear = 6;

    const gearSpeedRanges = [0, 15, 32, 52, 72, 95, 130];
    const low = gearSpeedRanges[this.gear - 1];
    const high = gearSpeedRanges[this.gear];
    const ratio = Math.max(0.1, Math.min(1.0, (speed - low) / (high - low)));
    this.rpm = 0.2 + ratio * 0.8;
  }

  getForwardSpeed() {
    return this.scalarSpeed || 0;
  }

  handleTrackCollisions(track) {
    if (!track) return;
    const boundaryCheck = track.checkBounds(this.position, this.boundingRadius, this.currentSegmentIndex);

    if (boundaryCheck.collided) {
      // Repel from wall
      this.position.copy(boundaryCheck.correctedPosition);
      this.scalarSpeed *= 0.94;

      // Deflect heading smoothly towards track tangential direction using cached tangent
      const tangent = boundaryCheck.tangent;
      if (tangent) {
        const targetHeading = Math.atan2(tangent.x, tangent.z);
        let diff = targetHeading - this.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.heading += diff * 0.15;
      }

      if (this.onCollision) {
        this.onCollision(0.35);
      }
    }
  }

  checkVehicleCollision(otherVehicle) {
    const distSq = this.position.distanceToSquared(otherVehicle.position);
    const minDist = this.boundingRadius + otherVehicle.boundingRadius;

    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq);
      const overlap = (minDist - dist) * 0.5;
      const dir = this.position.clone().sub(otherVehicle.position).normalize();

      if (dist > 0.001) {
        this.position.add(dir.clone().multiplyScalar(overlap));
        otherVehicle.position.sub(dir.clone().multiplyScalar(overlap));
      }

      // Elastic speed adjustment
      const temp = this.scalarSpeed;
      this.scalarSpeed = (this.scalarSpeed * 0.4 + (otherVehicle.scalarSpeed || 0) * 0.6);
      otherVehicle.scalarSpeed = (otherVehicle.scalarSpeed * 0.4 + temp * 0.6);

      return true;
    }
    return false;
  }

  reset(position, heading) {
    this.position.copy(position);
    this.velocity.set(0, 0, 0);
    this.scalarSpeed = 0;
    this.lateralSlip = 0;
    this.heading = heading;
    this.pitch = 0;
    this.roll = 0;
    this.steerAngle = 0;
    this.driftAngle = 0;
    this.driftIntensity = 0;
    this.isDrifting = false;
    this.isBoosting = false;
    this.verticalVelocity = 0;
    this.isGrounded = true;
    this.nitroAmount = 100;
  }
}

window.VehiclePhysics = VehiclePhysics;
