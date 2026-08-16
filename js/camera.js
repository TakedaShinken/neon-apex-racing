// Dynamic Camera Controller for Neon Apex Racing

class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'chase'; // 'chase', 'hood', 'top'
    this.shakeIntensity = 0;
    this.targetPos = new THREE.Vector3();
    this.currentPos = new THREE.Vector3();
    this.lookAtTarget = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    this.baseFOV = 60;
  }

  setMode(mode) {
    this.mode = mode;
  }

  toggleMode() {
    if (this.mode === 'chase') this.mode = 'hood';
    else if (this.mode === 'hood') this.mode = 'top';
    else this.mode = 'chase';
    return this.mode;
  }

  shake(amount = 0.5) {
    this.shakeIntensity = Math.min(1.0, this.shakeIntensity + amount);
  }

  update(dt, playerPhysics) {
    if (!playerPhysics) return;

    const carPos = playerPhysics.position;
    const heading = playerPhysics.heading;
    const speedRatio = Math.min(1.5, playerPhysics.velocity.length() / playerPhysics.maxSpeed);

    // 1. Dynamic FOV depending on speed & nitro
    const targetFOV = this.baseFOV + speedRatio * 18 + (playerPhysics.isBoosting ? 12 : 0);
    this.camera.fov += (targetFOV - this.camera.fov) * dt * 4.0;
    this.camera.updateProjectionMatrix();

    // 2. Camera Placement by Mode
    if (this.mode === 'chase') {
      // Behind and slightly above
      const distance = 8.5 + speedRatio * 2.0;
      const height = 3.4;
      const behindAngle = heading + playerPhysics.driftAngle * 0.4;

      this.targetPos.set(
        carPos.x - Math.sin(behindAngle) * distance,
        carPos.y + height,
        carPos.z - Math.cos(behindAngle) * distance
      );

      this.lookAtTarget.set(
        carPos.x + Math.sin(heading) * 6.0,
        carPos.y + 1.2,
        carPos.z + Math.cos(heading) * 6.0
      );

      // Smooth Lerp
      const smoothFactor = Math.min(1.0, dt * 10.0);
      this.camera.position.lerp(this.targetPos, smoothFactor);
      this.currentLookAt.lerp(this.lookAtTarget, smoothFactor);
      this.camera.lookAt(this.currentLookAt);

    } else if (this.mode === 'hood') {
      // On the hood looking directly forward
      this.targetPos.set(
        carPos.x + Math.sin(heading) * 1.2,
        carPos.y + 1.1,
        carPos.z + Math.cos(heading) * 1.2
      );

      this.lookAtTarget.set(
        carPos.x + Math.sin(heading) * 25.0,
        carPos.y + 1.0,
        carPos.z + Math.cos(heading) * 25.0
      );

      this.camera.position.copy(this.targetPos);
      this.camera.lookAt(this.lookAtTarget);

    } else if (this.mode === 'top') {
      // High arcade top-down
      this.targetPos.set(
        carPos.x - Math.sin(heading) * 16.0,
        carPos.y + 24.0,
        carPos.z - Math.cos(heading) * 16.0
      );

      this.lookAtTarget.set(carPos.x, carPos.y, carPos.z);

      const smoothFactor = Math.min(1.0, dt * 8.0);
      this.camera.position.lerp(this.targetPos, smoothFactor);
      this.currentLookAt.lerp(this.lookAtTarget, smoothFactor);
      this.camera.lookAt(this.currentLookAt);
    }

    // 3. Camera Shake Effect
    if (this.shakeIntensity > 0.01) {
      const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.4;
      const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 0.4;
      const shakeZ = (Math.random() - 0.5) * this.shakeIntensity * 0.4;

      this.camera.position.add(new THREE.Vector3(shakeX, shakeY, shakeZ));
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.5);
    }
  }
}

window.CameraController = CameraController;
