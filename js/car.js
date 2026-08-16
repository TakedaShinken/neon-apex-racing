// 3D Procedural Cyber Car Builder for Neon Apex Racing

class CarModel {
  constructor(options = {}) {
    this.bodyColor = options.bodyColor || 0x00f0ff;
    this.neonColor = options.neonColor || 0x00f0ff;
    this.wheelColor = options.wheelColor || 0x111115;
    this.isPlayer = options.isPlayer || false;

    this.group = new THREE.Group();
    this.wheels = { fl: null, fr: null, rl: null, rr: null };
    this.wheelSteerNodes = { fl: null, fr: null };
    this.brakeLights = [];
    this.headlights = [];
    this.exhausts = [];
    this.underglow = null;

    this.buildCar();
  }

  buildCar() {
    // 1. Materials
    const bodyMat = new THREE.MeshStandardMaterial({
      color: this.bodyColor,
      metalness: 0.85,
      roughness: 0.2,
      envMapIntensity: 1.2
    });

    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x15161a,
      metalness: 0.5,
      roughness: 0.6
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x111625,
      metalness: 0.1,
      roughness: 0.1,
      transparent: true,
      opacity: 0.75,
      transmission: 0.6,
      ior: 1.5
    });

    const neonMat = new THREE.MeshBasicMaterial({
      color: this.neonColor
    });

    const brakeMat = new THREE.MeshBasicMaterial({
      color: 0xff0033
    });

    // 2. Chassis / Main Body
    const chassisGroup = new THREE.Group();
    this.chassisGroup = chassisGroup;

    // Lower Main Hull
    const mainHullGeo = new THREE.BoxGeometry(1.9, 0.45, 4.0);
    const mainHull = new THREE.Mesh(mainHullGeo, bodyMat);
    mainHull.position.y = 0.45;
    mainHull.castShadow = true;
    mainHull.receiveShadow = true;
    chassisGroup.add(mainHull);

    // Aerodynamic Nose / Hood Slope
    const hoodGeo = new THREE.BoxGeometry(1.8, 0.25, 1.4);
    const hood = new THREE.Mesh(hoodGeo, bodyMat);
    hood.position.set(0, 0.45, 1.3);
    hood.rotation.x = -0.12;
    hood.castShadow = true;
    chassisGroup.add(hood);

    // Front Splitter / Diffuser
    const splitterGeo = new THREE.BoxGeometry(1.95, 0.08, 0.7);
    const splitter = new THREE.Mesh(splitterGeo, carbonMat);
    splitter.position.set(0, 0.22, 1.95);
    chassisGroup.add(splitter);

    // Cabin / Cockpit Roof
    const cabinGeo = new THREE.BoxGeometry(1.4, 0.5, 1.8);
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    cabin.position.set(0, 0.85, -0.2);
    cabin.castShadow = true;
    chassisGroup.add(cabin);

    // Roof Top Panel
    const roofGeo = new THREE.BoxGeometry(1.25, 0.06, 1.3);
    const roof = new THREE.Mesh(roofGeo, bodyMat);
    roof.position.set(0, 1.1, -0.25);
    chassisGroup.add(roof);

    // Side Air Intakes / Skirts
    const skirtGeo = new THREE.BoxGeometry(0.15, 0.25, 2.2);
    const leftSkirt = new THREE.Mesh(skirtGeo, carbonMat);
    leftSkirt.position.set(0.98, 0.35, 0);
    const rightSkirt = leftSkirt.clone();
    rightSkirt.position.x = -0.98;
    chassisGroup.add(leftSkirt);
    chassisGroup.add(rightSkirt);

    // Rear Diffuser
    const rearDiffuserGeo = new THREE.BoxGeometry(1.85, 0.2, 0.5);
    const rearDiffuser = new THREE.Mesh(rearDiffuserGeo, carbonMat);
    rearDiffuser.position.set(0, 0.32, -1.95);
    chassisGroup.add(rearDiffuser);

    // Rear GT Wing / Spoiler
    const wingStandGeo = new THREE.BoxGeometry(0.08, 0.45, 0.15);
    const leftStand = new THREE.Mesh(wingStandGeo, carbonMat);
    leftStand.position.set(0.65, 0.85, -1.75);
    const rightStand = leftStand.clone();
    rightStand.position.x = -0.65;
    chassisGroup.add(leftStand);
    chassisGroup.add(rightStand);

    const wingBladeGeo = new THREE.BoxGeometry(2.1, 0.06, 0.4);
    const wingBlade = new THREE.Mesh(wingBladeGeo, bodyMat);
    wingBlade.position.set(0, 1.08, -1.75);
    wingBlade.rotation.x = 0.08;
    chassisGroup.add(wingBlade);

    // 3. Headlights & Taillights
    const headlightGeo = new THREE.BoxGeometry(0.45, 0.08, 0.1);
    const hlLeft = new THREE.Mesh(headlightGeo, neonMat);
    hlLeft.position.set(0.65, 0.52, 2.0);
    const hlRight = hlLeft.clone();
    hlRight.position.x = -0.65;
    chassisGroup.add(hlLeft);
    chassisGroup.add(hlRight);
    this.headlights.push(hlLeft, hlRight);

    // Taillight Neon Lightbar
    const taillightGeo = new THREE.BoxGeometry(1.6, 0.08, 0.05);
    const taillight = new THREE.Mesh(taillightGeo, brakeMat);
    taillight.position.set(0, 0.58, -2.0);
    chassisGroup.add(taillight);
    this.brakeLights.push(taillight);

    // Exhaust Pipes
    const exhaustGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.25, 12);
    exhaustGeo.rotateX(Math.PI / 2);
    const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.9, roughness: 0.2 });
    
    const exhLeft = new THREE.Mesh(exhaustGeo, exhaustMat);
    exhLeft.position.set(0.4, 0.35, -2.0);
    const exhRight = exhLeft.clone();
    exhRight.position.x = -0.4;
    chassisGroup.add(exhLeft);
    chassisGroup.add(exhRight);
    this.exhausts.push(exhLeft, exhRight);

    // Underglow Neon Ground Plane
    const underglowGeo = new THREE.PlaneGeometry(1.6, 3.2);
    const underglowMat = new THREE.MeshBasicMaterial({
      color: this.neonColor,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const underglow = new THREE.Mesh(underglowGeo, underglowMat);
    underglow.rotation.x = Math.PI / 2;
    underglow.position.y = 0.08;
    chassisGroup.add(underglow);
    this.underglow = underglow;

    this.group.add(chassisGroup);

    // 4. Wheels Construction
    this.buildWheels(carbonMat);
  }

  buildWheels(carbonMat) {
    const wheelRadius = 0.38;
    const wheelWidth = 0.32;
    const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 18);
    tireGeo.rotateZ(Math.PI / 2);

    const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.7, wheelRadius * 0.7, wheelWidth + 0.02, 12);
    rimGeo.rotateZ(Math.PI / 2);

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      metalness: 0.9,
      roughness: 0.1
    });

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x18181c,
      roughness: 0.8
    });

    const makeWheelMesh = () => {
      const wheelNode = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheelNode.add(tire);
      wheelNode.add(rim);
      return wheelNode;
    };

    // Front Left
    const flSteer = new THREE.Group();
    flSteer.position.set(0.95, 0.38, 1.25);
    const flWheel = makeWheelMesh();
    flSteer.add(flWheel);
    this.group.add(flSteer);
    this.wheelSteerNodes.fl = flSteer;
    this.wheels.fl = flWheel;

    // Front Right
    const frSteer = new THREE.Group();
    frSteer.position.set(-0.95, 0.38, 1.25);
    const frWheel = makeWheelMesh();
    frSteer.add(frWheel);
    this.group.add(frSteer);
    this.wheelSteerNodes.fr = frSteer;
    this.wheels.fr = frWheel;

    // Rear Left
    const rlNode = new THREE.Group();
    rlNode.position.set(0.95, 0.38, -1.25);
    const rlWheel = makeWheelMesh();
    rlNode.add(rlWheel);
    this.group.add(rlNode);
    this.wheels.rl = rlWheel;

    // Rear Right
    const rrNode = new THREE.Group();
    rrNode.position.set(-0.95, 0.38, -1.25);
    const rrWheel = makeWheelMesh();
    rrNode.add(rrWheel);
    this.group.add(rrNode);
    this.wheels.rr = rrWheel;
  }

  setColor(bodyColor, neonColor) {
    this.bodyColor = bodyColor;
    if (neonColor) this.neonColor = neonColor;

    this.group.traverse(child => {
      if (child.isMesh && child.material) {
        if (child.material.color && child.material.metalness > 0.7) {
          child.material.color.setHex(this.bodyColor);
        }
      }
    });

    if (this.underglow) {
      this.underglow.material.color.setHex(this.neonColor);
    }
    this.headlights.forEach(hl => hl.material.color.setHex(this.neonColor));
  }

  update(physics) {
    // 1. Sync Base Position & Heading
    this.group.position.copy(physics.position);
    this.group.rotation.y = physics.heading + physics.driftAngle;

    // 2. Sync Chassis Suspension Tilt (Pitch & Roll)
    this.chassisGroup.rotation.x = physics.pitch;
    this.chassisGroup.rotation.z = physics.roll;

    // 3. Wheel Spin
    const rot = physics.wheelRotation;
    if (this.wheels.fl) this.wheels.fl.rotation.x = rot;
    if (this.wheels.fr) this.wheels.fr.rotation.x = rot;
    if (this.wheels.rl) this.wheels.rl.rotation.x = rot;
    if (this.wheels.rr) this.wheels.rr.rotation.x = rot;

    // 4. Front Wheels Steering Angle
    if (this.wheelSteerNodes.fl) this.wheelSteerNodes.fl.rotation.y = physics.steerAngle;
    if (this.wheelSteerNodes.fr) this.wheelSteerNodes.fr.rotation.y = physics.steerAngle;

    // 5. Brake Lights Intensity
    const isBraking = physics.inputs.backward && physics.getForwardSpeed() > 1;
    this.brakeLights.forEach(bl => {
      bl.material.color.setHex(isBraking ? 0xff0033 : 0x660011);
    });
  }

  getExhaustPositions() {
    return this.exhausts.map(exh => {
      const worldPos = new THREE.Vector3();
      exh.getWorldPosition(worldPos);
      return worldPos;
    });
  }

  getTirePositions() {
    const positions = [];
    [this.wheels.rl, this.wheels.rr].forEach(wheel => {
      if (wheel) {
        const p = new THREE.Vector3();
        wheel.getWorldPosition(p);
        positions.push(p);
      }
    });
    return positions;
  }
}

window.CarModel = CarModel;
