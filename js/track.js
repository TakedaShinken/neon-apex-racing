// Track & Environment Generator for Neon Apex Racing

class TrackManager {
  constructor(scene) {
    this.scene = scene;
    this.trackMesh = null;
    this.curbMeshes = [];
    this.decorations = [];
    this.curve = null;
    this.points = [];
    this.checkpoints = [];
    this.boostPads = [];
    this.trackWidth = 18; // Spacious high-speed cyber track
    this.trackLength = 0;
    this.currentTrackId = 0;

    // Track definitions
    this.trackConfigs = [
      {
        id: 'neon_city',
        name: 'NEON CITY',
        difficulty: 'EASY',
        color: 0x00f0ff,
        skyColor: 0x030614,
        fogDensity: 0.003,
        numCheckpoints: 8,
        points: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(80, 0, 100),
          new THREE.Vector3(180, 4, 160),
          new THREE.Vector3(260, 8, 80),
          new THREE.Vector3(240, 2, -60),
          new THREE.Vector3(140, 0, -140),
          new THREE.Vector3(20, 0, -220),
          new THREE.Vector3(-100, 5, -200),
          new THREE.Vector3(-180, 0, -100),
          new THREE.Vector3(-140, 0, 0),
          new THREE.Vector3(-60, 0, 40)
        ]
      },
      {
        id: 'sunset_canyon',
        name: 'SUNSET CANYON',
        difficulty: 'MEDIUM',
        color: 0xff007f,
        skyColor: 0x1f0a1d,
        fogDensity: 0.0025,
        numCheckpoints: 10,
        points: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(100, 12, 60),
          new THREE.Vector3(220, 25, 20),
          new THREE.Vector3(280, 8, -80),
          new THREE.Vector3(200, 0, -180),
          new THREE.Vector3(80, -5, -240),
          new THREE.Vector3(-60, 10, -260),
          new THREE.Vector3(-180, 28, -160),
          new THREE.Vector3(-240, 15, -40),
          new THREE.Vector3(-160, 5, 80),
          new THREE.Vector3(-70, 0, 50)
        ]
      },
      {
        id: 'cyber_circuit',
        name: 'CYBER CIRCUIT',
        difficulty: 'HARD',
        color: 0xffe600,
        skyColor: 0x070314,
        fogDensity: 0.002,
        numCheckpoints: 12,
        points: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(120, 0, 80),
          new THREE.Vector3(220, 15, 140),
          new THREE.Vector3(320, 30, 60),
          new THREE.Vector3(300, 18, -60),
          new THREE.Vector3(180, 8, -120),
          new THREE.Vector3(80, 0, -60),
          new THREE.Vector3(20, -6, -160),
          new THREE.Vector3(-80, 8, -260),
          new THREE.Vector3(-220, 20, -220),
          new THREE.Vector3(-280, 10, -100),
          new THREE.Vector3(-200, 0, 20),
          new THREE.Vector3(-90, 0, 40)
        ]
      }
    ];
  }

  buildTrack(trackIndex = 0) {
    this.clear();
    this.currentTrackId = trackIndex;
    const config = this.trackConfigs[trackIndex % this.trackConfigs.length];

    // 1. Create Catmull-Rom closed spline
    this.curve = new THREE.CatmullRomCurve3(config.points, true, 'centripetal', 0.5);
    this.curvePoints = this.curve.getSpacedPoints(300);
    this.trackLength = this.curve.getLength();

    // 2. Generate Road Mesh & Rails
    this.generateRoadGeometry(config);

    // 3. Generate Start / Finish Arch
    this.generateStartArch(config);

    // 4. Generate Checkpoint Gates
    this.generateCheckpoints(config);

    // 5. Generate Boost Pads
    this.generateBoostPads(config);

    // 6. Generate City Buildings & Scenery Decorations
    this.generateScenery(config);

    // 7. Ground Grid Plane
    this.generateGroundGrid(config);

    return config;
  }

  generateRoadGeometry(config) {
    const segments = 300;
    const roadWidth = this.trackWidth;
    const halfWidth = roadWidth / 2;

    const roadGeo = new THREE.BufferGeometry();
    const positions = [];
    const uvs = [];
    const normals = [];
    const indices = [];

    // Left & Right Guardrail Lines
    const leftRailPoints = [];
    const rightRailPoints = [];
    this.curveTangents = [];

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const point = this.curve.getPointAt(u % 1.0);
      const tangent = this.curve.getTangentAt(u % 1.0).normalize();
      if (i < segments) {
        this.curveTangents.push(tangent.clone());
      }
      
      // Calculate right vector perpendicular to tangent and world up
      const up = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

      // Road Vertices
      const pLeft = point.clone().addScaledVector(right, -halfWidth);
      const pRight = point.clone().addScaledVector(right, halfWidth);

      positions.push(pLeft.x, pLeft.y + 0.05, pLeft.z);
      positions.push(pRight.x, pRight.y + 0.05, pRight.z);

      uvs.push(0, u * 40);
      uvs.push(1, u * 40);

      normals.push(0, 1, 0);
      normals.push(0, 1, 0);

      leftRailPoints.push(pLeft.clone().add(new THREE.Vector3(0, 0.6, 0)));
      rightRailPoints.push(pRight.clone().add(new THREE.Vector3(0, 0.6, 0)));

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }

    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    roadGeo.setIndex(indices);

    // Procedural Road Texture (Dark asphalt with neon markings)
    const roadTexture = this.createRoadTexture(config.color);
    roadTexture.wrapS = THREE.RepeatWrapping;
    roadTexture.wrapT = THREE.RepeatWrapping;
    roadTexture.repeat.set(1, 40);

    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTexture,
      roughness: 0.7,
      metalness: 0.2,
      side: THREE.DoubleSide
    });

    this.trackMesh = new THREE.Mesh(roadGeo, roadMat);
    this.trackMesh.receiveShadow = true;
    this.scene.add(this.trackMesh);

    // Guardrail Glowing Meshes
    const railMat = new THREE.MeshBasicMaterial({
      color: config.color,
      transparent: true,
      opacity: 0.8
    });

    const leftRailCurve = new THREE.CatmullRomCurve3(leftRailPoints, true);
    const rightRailCurve = new THREE.CatmullRomCurve3(rightRailPoints, true);

    const leftRailGeo = new THREE.TubeGeometry(leftRailCurve, 200, 0.2, 6, true);
    const rightRailGeo = new THREE.TubeGeometry(rightRailCurve, 200, 0.2, 6, true);

    const leftRailMesh = new THREE.Mesh(leftRailGeo, railMat);
    const rightRailMesh = new THREE.Mesh(rightRailGeo, railMat);

    this.scene.add(leftRailMesh);
    this.scene.add(rightRailMesh);
    this.curbMeshes.push(leftRailMesh, rightRailMesh);
  }

  createRoadTexture(neonColorHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Dark Asphalt Background
    ctx.fillStyle = '#0a0d18';
    ctx.fillRect(0, 0, 512, 512);

    // Noise/Texture
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? '#111522' : '#080a12';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    // Outer Edge Stripes
    const colorStr = '#' + neonColorHex.toString(16).padStart(6, '0');
    ctx.fillStyle = colorStr;
    ctx.fillRect(0, 0, 16, 512);
    ctx.fillRect(512 - 16, 0, 16, 512);

    // Center Dashed Line
    ctx.fillStyle = '#ffffff';
    for (let y = 30; y < 512; y += 128) {
      ctx.fillRect(256 - 6, y, 12, 64);
    }

    // Neon Side Glow
    ctx.fillStyle = colorStr;
    ctx.globalAlpha = 0.3;
    ctx.fillRect(16, 0, 24, 512);
    ctx.fillRect(512 - 40, 0, 24, 512);

    return new THREE.CanvasTexture(canvas);
  }

  generateStartArch(config) {
    const startPoint = this.curve.getPointAt(0);
    const tangent = this.curve.getTangentAt(0).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

    const archGroup = new THREE.Group();
    archGroup.position.copy(startPoint);
    archGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);

    // Pillars
    const pillarGeo = new THREE.BoxGeometry(1.2, 7.5, 1.2);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x111625, metalness: 0.8, roughness: 0.3 });
    const pLeft = new THREE.Mesh(pillarGeo, pillarMat);
    pLeft.position.set(-this.trackWidth / 2 - 1, 3.75, 0);
    const pRight = new THREE.Mesh(pillarGeo, pillarMat);
    pRight.position.set(this.trackWidth / 2 + 1, 3.75, 0);

    // Crossbar
    const barGeo = new THREE.BoxGeometry(this.trackWidth + 4, 1.6, 1.4);
    const bar = new THREE.Mesh(barGeo, pillarMat);
    bar.position.set(0, 7.0, 0);

    // Neon Sign "START / FINISH"
    const signGeo = new THREE.PlaneGeometry(8, 1.2);
    const signTex = this.createSignTexture('START / FINISH', config.color);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true });
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(0, 7.0, 0.72);

    archGroup.add(pLeft);
    archGroup.add(pRight);
    archGroup.add(bar);
    archGroup.add(sign);

    this.scene.add(archGroup);
    this.decorations.push(archGroup);
  }

  generateCheckpoints(config) {
    const num = config.numCheckpoints || 8;
    this.checkpoints = [];

    for (let i = 0; i < num; i++) {
      const u = i / num;
      const pos = this.curve.getPointAt(u);
      const tangent = this.curve.getTangentAt(u).normalize();

      this.checkpoints.push({
        index: i,
        u: u,
        position: pos,
        tangent: tangent,
        radius: this.trackWidth * 0.8
      });

      if (i > 0) {
        // Glowing checkpoint gate
        const gateGeo = new THREE.TorusGeometry(this.trackWidth * 0.55, 0.15, 8, 24, Math.PI);
        const gateMat = new THREE.MeshBasicMaterial({
          color: config.color,
          transparent: true,
          opacity: 0.4
        });
        const gate = new THREE.Mesh(gateGeo, gateMat);
        gate.position.copy(pos);
        gate.position.y += 0.5;
        gate.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
        gate.rotation.z = 0;
        this.scene.add(gate);
        this.decorations.push(gate);
      }
    }
  }

  generateBoostPads(config) {
    this.boostPads = [];
    const padLocations = [0.18, 0.42, 0.68, 0.88];

    const padGeo = new THREE.PlaneGeometry(3.5, 5.5);
    padGeo.rotateX(-Math.PI / 2);
    const padTex = this.createBoostTexture();
    const padMat = new THREE.MeshBasicMaterial({
      map: padTex,
      transparent: true,
      blending: THREE.AdditiveBlending
    });

    padLocations.forEach(u => {
      const pos = this.curve.getPointAt(u);
      const tangent = this.curve.getTangentAt(u).normalize();

      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.position.copy(pos);
      padMesh.position.y += 0.08;
      padMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);

      this.scene.add(padMesh);
      this.decorations.push(padMesh);

      this.boostPads.push({
        position: pos,
        radius: 3.5,
        mesh: padMesh
      });
    });
  }

  generateScenery(config) {
    // Cyberpunk Skybox buildings & Neon trees along track
    const buildingMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f1d,
      roughness: 0.4,
      metalness: 0.8
    });

    const neonColors = [0x00f0ff, 0xff007f, 0xffe600, 0x9d00ff, 0x00ff66];

    // Place 70 surrounding buildings
    for (let i = 0; i < 70; i++) {
      const u = Math.random();
      const point = this.curve.getPointAt(u);
      const tangent = this.curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

      const side = Math.random() > 0.5 ? 1 : -1;
      const dist = (this.trackWidth / 2) + 15 + Math.random() * 80;
      const bPos = point.clone().addScaledVector(right, side * dist);

      const bWidth = 15 + Math.random() * 25;
      const bHeight = 35 + Math.random() * 90;
      const bDepth = 15 + Math.random() * 25;

      const bGeo = new THREE.BoxGeometry(bWidth, bHeight, bDepth);
      const building = new THREE.Mesh(bGeo, buildingMat);
      building.position.set(bPos.x, bHeight / 2 - 5, bPos.z);
      building.castShadow = true;
      building.receiveShadow = true;

      // Add neon window strips
      const stripGeo = new THREE.BoxGeometry(bWidth * 1.01, 1.2, bDepth * 1.01);
      const stripMat = new THREE.MeshBasicMaterial({
        color: neonColors[Math.floor(Math.random() * neonColors.length)]
      });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.y = (Math.random() - 0.2) * (bHeight / 2);
      building.add(strip);

      this.scene.add(building);
      this.decorations.push(building);
    }

    // Street Lamps along rails
    for (let i = 0; i < 40; i++) {
      const u = i / 40;
      const point = this.curve.getPointAt(u);
      const tangent = this.curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

      [-1, 1].forEach(side => {
        const lampPos = point.clone().addScaledVector(right, side * (this.trackWidth / 2 + 1.2));
        const poleGeo = new THREE.CylinderGeometry(0.1, 0.15, 6, 6);
        const pole = new THREE.Mesh(poleGeo, buildingMat);
        pole.position.set(lampPos.x, lampPos.y + 3, lampPos.z);

        const lightBulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.35, 8, 8),
          new THREE.MeshBasicMaterial({ color: config.color })
        );
        lightBulb.position.y = 3.0;
        pole.add(lightBulb);

        this.scene.add(pole);
        this.decorations.push(pole);
      });
    }
  }

  generateGroundGrid(config) {
    const gridGeo = new THREE.PlaneGeometry(1200, 1200, 60, 60);
    gridGeo.rotateX(-Math.PI / 2);

    const gridMat = new THREE.MeshBasicMaterial({
      color: 0x002244,
      wireframe: true,
      transparent: true,
      opacity: 0.25
    });

    const grid = new THREE.Mesh(gridGeo, gridMat);
    grid.position.y = -0.5;
    this.scene.add(grid);
    this.decorations.push(grid);
  }

  createSignTexture(text, colorHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, 512, 128);

    const colorStr = '#' + colorHex.toString(16).padStart(6, '0');
    ctx.strokeStyle = colorStr;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);

    ctx.fillStyle = colorStr;
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64);

    return new THREE.CanvasTexture(canvas);
  }

  createBoostTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(0, 240, 255, 0.2)';
    ctx.fillRect(0, 0, 256, 256);

    // Glowing Chevrons
    ctx.fillStyle = '#00f0ff';
    for (let i = 0; i < 3; i++) {
      const y = 50 + i * 70;
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.lineTo(220, y + 45);
      ctx.lineTo(190, y + 45);
      ctx.lineTo(128, y + 15);
      ctx.lineTo(66, y + 45);
      ctx.lineTo(36, y + 45);
      ctx.closePath();
      ctx.fill();
    }

    return new THREE.CanvasTexture(canvas);
  }

  getSurfaceAt(x, z, hintIndex) {
    if (!this.curve) return { height: 0, normal: new THREE.Vector3(0, 1, 0) };

    const nearest = this.getNearestPointOnTrack({ x, z }, hintIndex);
    return {
      height: nearest.point.y,
      normal: new THREE.Vector3(0, 1, 0),
      distanceFromCenter: nearest.distance,
      index: nearest.index
    };
  }

  // ⚡ Bolt Optimization: Fast localized search (O(1) warm path) with cached tangents & zero Catmull-Rom derivative recomputations
  getNearestPointOnTrack(position, hintIndex) {
    const points = this.curvePoints;
    if (!points || points.length === 0) {
      return { point: new THREE.Vector3(), u: 0, distance: 0, tangent: new THREE.Vector3(0, 0, 1), index: 0 };
    }

    const px = position.x;
    const pz = position.z;
    const len = points.length;
    let minDistSq = Infinity;
    let bestIndex = 0;

    // 1. Fast path: If hintIndex is provided (e.g. from previous frame), search local neighborhood of ±20 segments
    if (typeof hintIndex === 'number' && hintIndex >= 0 && hintIndex < len) {
      const windowSize = 20;
      for (let offset = -windowSize; offset <= windowSize; offset++) {
        const idx = (hintIndex + offset + len) % len;
        const pt = points[idx];
        const dSq = (pt.x - px) ** 2 + (pt.z - pz) ** 2;
        if (dSq < minDistSq) {
          minDistSq = dSq;
          bestIndex = idx;
        }
      }

      // If local minimum is found within road proximity, return immediately (skipping 260+ iterations)
      if (minDistSq < 1600) { // Within 40m
        const u = bestIndex / len;
        const tangent = (this.curveTangents && this.curveTangents[bestIndex]) || this.curve.getTangentAt(u).normalize();
        return {
          point: points[bestIndex],
          u: u,
          distance: Math.sqrt(minDistSq),
          tangent: tangent,
          index: bestIndex
        };
      }
    }

    // 2. Full scan fallback (cold path / initial spawn)
    minDistSq = Infinity;
    for (let i = 0; i < len; i++) {
      const pt = points[i];
      const dSq = (pt.x - px) ** 2 + (pt.z - pz) ** 2;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        bestIndex = i;
      }
    }

    const u = bestIndex / len;
    const tangent = (this.curveTangents && this.curveTangents[bestIndex]) || this.curve.getTangentAt(u).normalize();

    return {
      point: points[bestIndex],
      u: u,
      distance: Math.sqrt(minDistSq),
      tangent: tangent,
      index: bestIndex
    };
  }

  checkBounds(position, radius, hintIndex) {
    const nearest = this.getNearestPointOnTrack(position, hintIndex);
    const halfWidth = this.trackWidth / 2;

    if (nearest.distance + (radius * 0.5) > halfWidth) {
      const fromCenter = position.clone().sub(nearest.point);
      fromCenter.y = 0;
      const normal = fromCenter.clone().normalize().negate(); // Points toward track center

      const correctedDist = halfWidth - (radius * 0.5);
      const correctedPos = nearest.point.clone().add(fromCenter.normalize().multiplyScalar(correctedDist));
      correctedPos.y = position.y;

      return {
        collided: true,
        normal: normal,
        correctedPosition: correctedPos,
        tangent: nearest.tangent,
        index: nearest.index
      };
    }

    return { collided: false, index: nearest.index };
  }

  clear() {
    if (this.trackMesh) {
      this.scene.remove(this.trackMesh);
      if (this.trackMesh.geometry) this.trackMesh.geometry.dispose();
      this.trackMesh = null;
    }
    this.curbMeshes.forEach(mesh => {
      this.scene.remove(mesh);
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.curbMeshes = [];

    this.decorations.forEach(obj => {
      this.scene.remove(obj);
      obj.traverse(child => {
        if (child.isMesh && child.geometry) child.geometry.dispose();
      });
    });
    this.decorations = [];
    this.checkpoints = [];
    this.boostPads = [];
  }
}

window.TrackManager = TrackManager;
