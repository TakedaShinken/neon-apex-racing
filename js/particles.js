// Particle & Visual Effects Engine for Neon Apex Racing

class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.maxParticles = 600;

    // Shared geometries and materials for high performance
    this.smokeGeo = new THREE.PlaneGeometry(0.8, 0.8);
    this.sparkGeo = new THREE.PlaneGeometry(0.15, 0.15);
    this.flameGeo = new THREE.ConeGeometry(0.3, 1.2, 8);
    this.confettiGeo = new THREE.PlaneGeometry(0.3, 0.3);

    // Particle texture generators
    this.smokeTexture = this.createSmokeTexture();
    this.sparkTexture = this.createGlowTexture();

    this.smokeMat = new THREE.MeshBasicMaterial({
      map: this.smokeTexture,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: THREE.NormalBlending
    });

    this.sparkMat = new THREE.MeshBasicMaterial({
      map: this.sparkTexture,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xffaa22
    });

    this.flameMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
  }

  createSmokeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
    grad.addColorStop(0.5, 'rgba(200, 220, 255, 0.4)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  createGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#00f0ff');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  }

  emitTireSmoke(position, velocity, colorHex = 0xffffff) {
    if (this.particles.length >= this.maxParticles) return;

    const mesh = new THREE.Mesh(this.smokeGeo, this.smokeMat.clone());
    mesh.material.color.setHex(colorHex);
    mesh.position.copy(position);
    mesh.position.y += 0.2;
    mesh.rotation.z = Math.random() * Math.PI * 2;

    this.scene.add(mesh);

    this.particles.push({
      mesh: mesh,
      type: 'smoke',
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 1.5,
        Math.random() * 1.5 + 0.5,
        (Math.random() - 0.5) * 1.5
      ),
      scale: 0.5 + Math.random() * 0.5,
      growth: 2.5,
      life: 0.7,
      maxLife: 0.7
    });
  }

  emitSparks(position, count = 8) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;

      const mesh = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      mesh.position.copy(position);

      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 12 + 5;
      this.particles.push({
        mesh: mesh,
        type: 'spark',
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          Math.random() * 8 + 2,
          Math.sin(angle) * speed
        ),
        gravity: 25,
        life: 0.4,
        maxLife: 0.4
      });
    }
  }

  emitNitroFlame(position, direction, isCyan = true) {
    if (this.particles.length >= this.maxParticles) return;

    const mat = this.flameMat.clone();
    mat.color.setHex(isCyan ? 0x00f0ff : 0xff007f);
    const mesh = new THREE.Mesh(this.flameGeo, mat);
    mesh.position.copy(position);

    // Orient cone backwards
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().negate());

    this.scene.add(mesh);

    this.particles.push({
      mesh: mesh,
      type: 'flame',
      vel: direction.clone().multiplyScalar(-15),
      life: 0.15,
      maxLife: 0.15,
      scale: 1.0
    });
  }

  emitConfetti(centerPos, count = 80) {
    const colors = [0x00f0ff, 0xff007f, 0xffe600, 0x00ff66, 0xffffff];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[Math.floor(Math.random() * colors.length)],
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.copy(centerPos);
      mesh.position.x += (Math.random() - 0.5) * 15;
      mesh.position.z += (Math.random() - 0.5) * 15;
      mesh.position.y += Math.random() * 5 + 2;

      this.scene.add(mesh);

      this.particles.push({
        mesh: mesh,
        type: 'confetti',
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 15,
          Math.random() * 18 + 8,
          (Math.random() - 0.5) * 15
        ),
        rotVel: new THREE.Vector3(
          Math.random() * 10,
          Math.random() * 10,
          Math.random() * 10
        ),
        gravity: 12,
        life: 3.5,
        maxLife: 3.5
      });
    }
  }

  update(dt, camera) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.mesh.geometry && p.type === 'confetti') p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      const lifeRatio = p.life / p.maxLife;

      if (p.type === 'smoke') {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.scale += p.growth * dt;
        p.mesh.scale.set(p.scale, p.scale, p.scale);
        p.mesh.material.opacity = lifeRatio * 0.5;
        if (camera) p.mesh.quaternion.copy(camera.quaternion);
      } else if (p.type === 'spark') {
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.material.opacity = lifeRatio;
        if (camera) p.mesh.quaternion.copy(camera.quaternion);
      } else if (p.type === 'flame') {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.multiplyScalar(0.9);
        p.mesh.material.opacity = lifeRatio * 0.8;
      } else if (p.type === 'confetti') {
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;
        p.mesh.material.opacity = Math.min(1.0, lifeRatio * 2.0);
      }
    }
  }

  clear() {
    for (let i = 0; i < this.particles.length; i++) {
      this.scene.remove(this.particles[i].mesh);
    }
    this.particles = [];
  }
}

window.ParticleSystem = ParticleSystem;
