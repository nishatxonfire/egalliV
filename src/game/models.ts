import * as THREE from 'three';
import { VillageTextures, createShopSignTexture } from './textures';
import { VehicleEntity, VehicleKind } from './types';

export interface HumanoidRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  torsoMat: THREE.MeshStandardMaterial;
}

export interface HumanoidOptions {
  shirtColor: number;
  pantsColor: number;
  skinColor?: number;
  isPolice?: boolean;
  hasTopi?: boolean;
  hasLungi?: boolean;
}

// Realistic anatomical human rig (rounded capsules, sculpted torso/shoulders, realistic head & proportions)
export function createHumanoid(opts: HumanoidOptions): HumanoidRig {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinColor ?? 0xb87b56,
    roughness: 0.65,
    metalness: 0.02,
  });
  const torsoMat = new THREE.MeshStandardMaterial({
    color: opts.shirtColor,
    roughness: 0.85,
    metalness: 0.0,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: opts.pantsColor,
    roughness: 0.88,
    metalness: 0.0,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.55,
    metalness: 0.1,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x161413,
    roughness: 0.85,
  });

  // Legs (pivot at hip y = 0.88)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.88, 0);

    const thighR = opts.hasLungi ? 0.095 : 0.078;
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(thighR, thighR * 0.84, 0.42, 10), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(thighR * 0.82, 0.056, 0.4, 10),
      opts.hasLungi ? pantsMat : pantsMat
    );
    shin.position.y = -0.6;
    shin.castShadow = true;
    legPivot.add(shin);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.1, 4, 8), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.83, 0.045);
    shoe.castShadow = true;
    legPivot.add(shoe);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.105);
  const rightLeg = makeLeg(0.105);
  group.add(leftLeg, rightLeg);

  // Pelvis / Waist
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.16, 12), pantsMat);
  pelvis.scale.set(1.1, 1, 0.72);
  pelvis.position.y = 0.91;
  group.add(pelvis);

  // Sculpted Chest & Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.165, 0.5, 14), torsoMat);
  torso.scale.set(1.1, 1, 0.68);
  torso.position.y = 1.21;
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  // Shoulders rounding
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 10), torsoMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.scale.set(1, 1, 0.82);
  shoulders.position.y = 1.43;
  shoulders.castShadow = true;
  group.add(shoulders);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10), skinMat);
  neck.position.y = 1.5;
  group.add(neck);

  // Police Belt & Badge
  if (opts.isPolice) {
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.178, 0.178, 0.065, 12),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.35, metalness: 0.4 })
    );
    belt.scale.set(1.1, 1, 0.72);
    belt.position.y = 0.95;
    group.add(belt);

    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.02, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.9 })
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.1, 1.3, 0.13);
    group.add(badge);
  }

  // Arms (pivot at shoulder y = 1.42)
  const makeArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.42, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 5, 8), torsoMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.2, 5, 8), skinMat);
    forearm.position.y = -0.37;
    forearm.castShadow = true;
    armPivot.add(forearm);

    return armPivot;
  };

  const leftArm = makeArm(-0.265);
  const rightArm = makeArm(0.265);
  group.add(leftArm, rightArm);

  // Realistic Sculpted Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.64, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), skinMat);
  head.scale.set(0.92, 1.12, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // Subtle Nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.01, 0.125);
  headGroup.add(nose);

  if (opts.isPolice) {
    const capCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.122, 0.085, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.6 })
    );
    capCrown.position.y = 0.095;
    const capBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.018, 12, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
    );
    capBrim.position.set(0, 0.055, 0.05);
    headGroup.add(capCrown, capBrim);
  } else if (opts.hasTopi) {
    const topi = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.122, 0.075, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
    );
    topi.position.y = 0.085;
    headGroup.add(topi);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.129, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hair.scale.set(0.93, 1.1, 0.99);
    hair.position.set(0, 0.015, -0.01);
    headGroup.add(hair);
  }

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeMat);
  leftEye.position.set(-0.044, 0.015, 0.112);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.044;
  headGroup.add(leftEye, rightEye);

  group.add(headGroup);

  return { group, leftLeg, rightLeg, leftArm, rightArm, torsoMat };
}

function createWheel(radius: number, width: number, rimColor = 0xd4d4d8): THREE.Group {
  const wheel = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.25, metalness: 0.85 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.015, 14), rimMat);
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.025, 10),
    new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.3, metalness: 0.8 })
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  return wheel;
}

function createRoundedCarBody(width: number, length: number, isSuv: boolean, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  const hl = length / 2;
  shape.moveTo(-hl, 0.24);
  shape.lineTo(hl - 0.22, 0.24);
  shape.quadraticCurveTo(hl, 0.26, hl, 0.52);
  shape.lineTo(hl - 0.06, 0.84);
  shape.lineTo(hl * 0.48, 0.92); // Hood
  shape.lineTo(hl * 0.18, 1.46); // Windshield slope
  shape.lineTo(isSuv ? -hl * 0.84 : -hl * 0.48, 1.48); // Roof
  shape.lineTo(isSuv ? -hl * 0.95 : -hl * 0.85, 0.96); // Rear glass
  shape.lineTo(-hl, 0.9);
  shape.lineTo(-hl, 0.24);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  // Rotate so length is along Z and width centered on X
  geo.translate(0, 0, -width / 2);
  geo.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createVehicle(id: string, kind: VehicleKind, x: number, z: number, heading: number): VehicleEntity {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = heading;

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.55,
    roughness: 0.15,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.18, metalness: 0.92 });

  let label = 'Vehicle';
  let maxSpeed = 16;
  let accel = 11;
  let turnRate = 2.2;
  let halfWidth = 0.85;
  let halfLength = 1.6;
  let seatOffset = new THREE.Vector3(0, 0.55, 0);
  let sirenMesh: THREE.Mesh | undefined;

  if (kind === 'cng') {
    label = 'CNG Auto-Rickshaw';
    maxSpeed = 15.5;
    accel = 11.0;
    turnRate = 2.6;
    halfWidth = 0.72;
    halfLength = 1.35;
    seatOffset = new THREE.Vector3(0, 0.45, 0.35);

    const greenBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x15803d,
      roughness: 0.3,
      metalness: 0.35,
      clearcoat: 0.65,
    });
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.88 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.52, 2.25), greenBodyMat);
    chassis.position.set(0, 0.52, 0);
    chassis.castShadow = true;
    group.add(chassis);

    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.62, 12), greenBodyMat);
    nose.position.set(0, 0.58, 1.15);
    nose.castShadow = true;
    group.add(nose);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.05), glassMat);
    windshield.position.set(0, 1.12, 1.05);
    windshield.rotation.x = -0.22;
    group.add(windshield);

    const canopyArch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 2.15, 14, 1, false, -Math.PI / 2, Math.PI),
      hoodMat
    );
    canopyArch.rotation.x = Math.PI / 2;
    canopyArch.scale.set(1, 1, 0.48);
    canopyArch.position.set(0, 1.54, -0.05);
    canopyArch.castShadow = true;
    group.add(canopyArch);

    [
      [-0.6, 1.15, -0.1],
      [0.6, 1.15, -0.1],
      [-0.55, 1.15, 0.92],
      [0.55, 1.15, 0.92],
    ].forEach(([px, py, pz]) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.82, 8), chromeMat);
      pillar.position.set(px, py, pz);
      group.add(pillar);
    });

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.68, 1.48);
    group.add(hl);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0.28, 1.18);
    const fw = createWheel(0.28, 0.16);
    frontPivot.add(fw);
    group.add(frontPivot);
    frontSteerPivots.push(frontPivot);
    wheels.push(fw);

    const rl = createWheel(0.28, 0.18);
    rl.position.set(-0.68, 0.28, -0.82);
    const rr = createWheel(0.28, 0.18);
    rr.position.set(0.68, 0.28, -0.82);
    group.add(rl, rr);
    wheels.push(rl, rr);
  } else if (kind === 'motorcycle') {
    label = 'Motorcycle';
    maxSpeed = 21;
    accel = 14.5;
    turnRate = 2.85;
    halfWidth = 0.42;
    halfLength = 1.05;
    seatOffset = new THREE.Vector3(0, 0.62, -0.1);

    const tankMat = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.22, metalness: 0.65, clearcoat: 0.9 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.5, metalness: 0.75 });

    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.62), frameMat);
    engineBlock.position.set(0, 0.48, 0);
    engineBlock.castShadow = true;
    group.add(engineBlock);

    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.3, 6, 12), tankMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.82, 0.24);
    tank.castShadow = true;
    group.add(tank);

    const seat = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, 0.5, 4, 10),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 })
    );
    seat.rotation.x = Math.PI / 2;
    seat.scale.set(1.1, 0.65, 1);
    seat.position.set(0, 0.76, -0.32);
    group.add(seat);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 0.95, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.21, 0.36, -0.35);
    group.add(exhaust);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0.32, 0.76);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.76, 8), chromeMat);
    fork.position.set(0, 0.34, -0.06);
    fork.rotation.x = -0.25;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 8), chromeMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.68, -0.14);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.56, 0.04);
    const fw = createWheel(0.32, 0.12);
    frontPivot.add(fork, handle, hl, fw);
    group.add(frontPivot);
    frontSteerPivots.push(frontPivot);
    wheels.push(fw);

    const rw = createWheel(0.32, 0.14);
    rw.position.set(0, 0.32, -0.74);
    group.add(rw);
    wheels.push(rw);
  } else if (kind === 'bicycle') {
    label = 'Village Bicycle';
    maxSpeed = 10;
    accel = 8.5;
    turnRate = 3.0;
    halfWidth = 0.35;
    halfLength = 0.95;
    seatOffset = new THREE.Vector3(0, 0.68, -0.12);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.3, metalness: 0.65 });
    const bar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.88, 8), frameMat);
    bar1.rotation.x = Math.PI / 2;
    bar1.position.set(0, 0.72, 0.02);
    const bar2 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.65, 8), frameMat);
    bar2.position.set(0, 0.55, -0.16);
    bar2.rotation.x = -0.22;
    const saddle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.07, 0.14, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 })
    );
    saddle.rotation.x = Math.PI / 2;
    saddle.position.set(0, 0.9, -0.22);
    group.add(bar1, bar2, saddle);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0.35, 0.66);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.66, 8), chromeMat);
    stem.position.set(0, 0.33, -0.04);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.65, -0.06);
    const fw = createWheel(0.35, 0.06);
    frontPivot.add(stem, handlebar, fw);
    group.add(frontPivot);
    frontSteerPivots.push(frontPivot);
    wheels.push(fw);

    const rw = createWheel(0.35, 0.06);
    rw.position.set(0, 0.35, -0.66);
    group.add(rw);
    wheels.push(rw);
  } else if (kind === 'truck' || kind === 'bus') {
    const isBus = kind === 'bus';
    label = isBus ? 'Talshahar Express Bus' : 'Village Cargo Truck';
    maxSpeed = isBus ? 16.5 : 15;
    accel = 8.0;
    turnRate = 1.65;
    halfWidth = 1.15;
    halfLength = isBus ? 3.2 : 2.8;
    seatOffset = new THREE.Vector3(-0.45, 1.15, 1.7);

    const cabColor = isBus ? 0x047857 : 0xb45309;
    const cabMat = new THREE.MeshPhysicalMaterial({ color: cabColor, roughness: 0.35, metalness: 0.4, clearcoat: 0.5 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });

    if (isBus) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.05, 6.2), cabMat);
      body.position.set(0, 1.48, 0);
      body.castShadow = true;
      group.add(body);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.32, 6.22), trimMat);
      stripe.position.set(0, 1.1, 0);
      group.add(stripe);
      const winSide = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.68, 5.4), glassMat);
      winSide.position.set(0, 1.85, 0.1);
      const winFront = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.1), glassMat);
      winFront.position.set(0, 1.85, 3.08);
      group.add(winSide, winFront);
    } else {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.6, 1.85), cabMat);
      cab.position.set(0, 1.25, 1.65);
      cab.castShadow = true;
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 1.25, 3.45),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 })
      );
      bed.position.set(0, 1.12, -1.0);
      bed.castShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 0.1), glassMat);
      win.position.set(0, 1.5, 2.55);
      group.add(cab, bed, win);
    }

    [-0.75, 0.75].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headlightMat);
      hl.position.set(hx, 0.72, halfLength - 0.12);
      group.add(hl);
    });

    const wzF = isBus ? 2.0 : 1.75;
    const wzR = isBus ? -2.0 : -1.65;
    [
      [-1.02, wzF, true],
      [1.02, wzF, true],
      [-1.02, wzR, false],
      [1.02, wzR, false],
    ].forEach(([wx, wz, isFront]) => {
      const w = createWheel(0.42, 0.26);
      if (isFront) {
        const pivot = new THREE.Group();
        pivot.position.set(wx as number, 0.42, wz as number);
        pivot.add(w);
        group.add(pivot);
        frontSteerPivots.push(pivot);
      } else {
        w.position.set(wx as number, 0.42, wz as number);
        group.add(w);
      }
      wheels.push(w);
    });
  } else {
    // Sleek Rounded Sedan or Police Patrol SUV
    const isPolice = kind === 'police';
    label = isPolice ? 'Police Patrol SUV' : 'Sedan Car';
    maxSpeed = isPolice ? 23.5 : 20.5;
    accel = 13.0;
    turnRate = 2.05;
    halfWidth = 0.96;
    halfLength = 2.15;
    seatOffset = new THREE.Vector3(-0.34, 0.56, 0.15);

    const bodyColor = isPolice ? 0xf8fafc : [0xd6d3d1, 0x334155, 0x7f1d1d, 0x1e3a8a][Math.floor(Math.random() * 4)];
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.2,
      metalness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });

    const bodyMesh = createRoundedCarBody(1.74, 4.1, isPolice, bodyMat);
    group.add(bodyMesh);

    if (isPolice) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.24, 3.8),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 })
      );
      stripe.position.set(0, 0.6, 0);
      group.add(stripe);

      const barBase = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.12, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, emissive: 0x2563eb, emissiveIntensity: 0.5, roughness: 0.2 })
      );
      barBase.position.set(0, 1.6, -0.1);
      group.add(barBase);
      sirenMesh = barBase;
    }

    // Windshields & Side Windows
    const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(1.79, 0.4, isPolice ? 2.1 : 1.55), glassMat);
    cabinWin.position.set(0, 1.24, isPolice ? -0.35 : -0.18);
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 0.08), glassMat);
    frontGlass.position.set(0, 1.22, 0.72);
    frontGlass.rotation.x = -0.6;
    group.add(cabinWin, frontGlass);

    // Bumpers & Grille
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.2, 0.16), bumperMat);
    fBumper.position.set(0, 0.35, 2.08);
    const rBumper = fBumper.clone();
    rBumper.position.z = -2.08;
    group.add(fBumper, rBumper);

    [-0.62, 0.62].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headlightMat);
      hl.position.set(hx, 0.64, 2.09);
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.45 })
      );
      tl.position.set(hx, 0.64, -2.09);
      group.add(hl, tl);
    });

    [
      [-0.86, 1.32, true],
      [0.86, 1.32, true],
      [-0.86, -1.32, false],
      [0.86, -1.32, false],
    ].forEach(([wx, wz, isFront]) => {
      const w = createWheel(0.34, 0.22);
      if (isFront) {
        const pivot = new THREE.Group();
        pivot.position.set(wx as number, 0.34, wz as number);
        pivot.add(w);
        group.add(pivot);
        frontSteerPivots.push(pivot);
      } else {
        w.position.set(wx as number, 0.34, wz as number);
        group.add(w);
      }
      wheels.push(w);
    });
  }

  return {
    id,
    kind,
    label,
    group,
    wheels,
    frontSteerPivots,
    x,
    y: 0,
    z,
    heading,
    speed: 0,
    steerAngle: 0,
    maxSpeed,
    accel,
    turnRate,
    halfWidth,
    halfLength,
    seatOffset,
    isPolice: kind === 'police',
    sirenMesh,
    driverNpcId: null,
  };
}

export interface HouseOptions {
  width: number;
  depth: number;
  wallHeight: number;
  tinStyle: 'silver' | 'blue' | 'rust';
  wallStyle: 'bamboo' | 'plaster' | 'brick';
}

export function createTinRoofHouse(opts: HouseOptions, tex: VillageTextures): THREE.Group {
  const group = new THREE.Group();
  const { width, depth, wallHeight } = opts;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.8, 0.35, depth + 1.4),
    new THREE.MeshStandardMaterial({ color: 0x8b6f56, roughness: 0.92 })
  );
  plinth.position.set(0, 0.175, 0.45);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const wallMat = new THREE.MeshStandardMaterial({
    map: opts.wallStyle === 'bamboo' ? tex.bambooWeave : opts.wallStyle === 'brick' ? tex.redBrickWall : tex.plasterWall,
    roughness: 0.88,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, wallHeight, depth), wallMat);
  body.position.set(0, 0.35 + wallHeight / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const tinMap =
    opts.tinStyle === 'blue'
      ? tex.corrugatedTinBlue
      : opts.tinStyle === 'rust'
      ? tex.corrugatedTinRust
      : tex.corrugatedTinSilver;
  const tinMat = new THREE.MeshStandardMaterial({
    map: tinMap,
    roughness: 0.4,
    metalness: 0.65,
  });

  const roofSlopeAngle = 0.38;
  const halfSpan = (depth + 1.6) / 2;
  const slopeLen = halfSpan / Math.cos(roofSlopeAngle);

  const roofFront = new THREE.Mesh(new THREE.BoxGeometry(width + 0.9, 0.08, slopeLen), tinMat);
  roofFront.position.set(0, 0.35 + wallHeight + 0.42, halfSpan / 2 - 0.15);
  roofFront.rotation.x = roofSlopeAngle;
  roofFront.castShadow = true;
  roofFront.receiveShadow = true;

  const roofBack = new THREE.Mesh(new THREE.BoxGeometry(width + 0.9, 0.08, slopeLen), tinMat);
  roofBack.position.set(0, 0.35 + wallHeight + 0.42, -(halfSpan / 2 - 0.15));
  roofBack.rotation.x = -roofSlopeAngle;
  roofBack.castShadow = true;
  roofBack.receiveShadow = true;

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.94, 0.12, 0.22), tinMat);
  ridge.position.set(0, 0.35 + wallHeight + 0.85, 0);
  group.add(roofFront, roofBack, ridge);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.95, 0.08), woodMat);
  door.position.set(0, 0.35 + 0.975, depth / 2 + 0.03);
  group.add(door);

  const winMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.3, metalness: 0.25 });
  [-width * 0.3, width * 0.3].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.08), winMat);
    win.position.set(wx, 0.35 + 1.45, depth / 2 + 0.03);
    group.add(win);
  });

  [-width * 0.45, 0, width * 0.45].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, wallHeight + 0.1, 8), woodMat);
    post.position.set(px, 0.35 + wallHeight / 2, depth / 2 + 0.9);
    post.castShadow = true;
    group.add(post);
  });

  return group;
}

export function createConcreteBuilding(
  width: number,
  depth: number,
  height: number,
  tintColor: number,
  tex: VillageTextures
): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color: tintColor,
    map: tex.plasterWall,
    roughness: 0.82,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.85 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.35, depth + 0.5), trimMat);
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  group.add(plinth);

  const main = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  main.position.y = 0.35 + height / 2;
  main.castShadow = true;
  main.receiveShadow = true;
  group.add(main);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.25, 0.45, depth + 0.25), trimMat);
  parapet.position.y = 0.35 + height + 0.18;
  parapet.castShadow = true;
  group.add(parapet);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 2.1, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.75 })
  );
  door.position.set(0, 0.35 + 1.05, depth / 2 + 0.04);
  group.add(door);

  const stories = height > 5 ? 2 : 1;
  for (let s = 0; s < stories; s++) {
    const wy = 0.35 + 1.6 + s * 2.9;
    [-width * 0.3, width * 0.3].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 0.1), glassMat);
      win.position.set(wx, wy, depth / 2 + 0.03);
      const chajja = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 0.38), trimMat);
      chajja.position.set(wx, wy + 0.58, depth / 2 + 0.18);
      group.add(win, chajja);
    });
  }

  return group;
}

export interface ShopOptions {
  title: string;
  subtitle: string;
  signBg: string;
  signText: string;
  awningColor: number;
  wallColor: number;
  kind: 'tea' | 'grocery' | 'restaurant' | 'general';
}

export function createBazarShop(
  opts: ShopOptions,
  tex: VillageTextures,
  anisotropy: number
): THREE.Group {
  const group = new THREE.Group();
  const width = 5.4;
  const depth = 4.2;
  const height = 3.2;

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.4, 0.3, depth + 0.6),
    new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 })
  );
  base.position.set(0, 0.15, 0.2);
  base.receiveShadow = true;
  group.add(base);

  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color: opts.wallColor, map: tex.plasterWall, roughness: 0.85 })
  );
  walls.position.set(0, 0.3 + height / 2, 0);
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.6, 0.12, depth + 1.2),
    new THREE.MeshStandardMaterial({ map: tex.corrugatedTinBlue, roughness: 0.45, metalness: 0.6 })
  );
  roof.position.set(0, 0.3 + height + 0.1, 0.25);
  roof.rotation.x = 0.08;
  roof.castShadow = true;
  group.add(roof);

  const counterMat = new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.78 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(width - 0.8, 0.95, 0.75), counterMat);
  counter.position.set(0, 0.3 + 0.475, depth / 2 + 0.08);
  counter.castShadow = true;
  group.add(counter);

  const interior = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.9, 1.9, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 })
  );
  interior.position.set(0, 0.3 + 1.9, depth / 2 - 0.02);
  group.add(interior);

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.4, 0.08, 1.7),
    new THREE.MeshStandardMaterial({ color: opts.awningColor, roughness: 0.75 })
  );
  awning.position.set(0, 2.75, depth / 2 + 0.75);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  group.add(awning);

  const signTex = createShopSignTexture(opts.title, opts.subtitle, opts.signBg, opts.signText, anisotropy);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.4, 0.92, 0.12),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.55 })
  );
  sign.position.set(0, 3.65, depth / 2 + 0.35);
  group.add(sign);

  if (opts.kind === 'tea') {
    const kettle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.32, 12),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 })
    );
    kettle.position.set(-1.1, 1.42, depth / 2 + 0.1);
    group.add(kettle);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.55), counterMat);
    bench.position.set(0.7, 0.21, depth / 2 + 1.35);
    bench.castShadow = true;
    group.add(bench);
  } else if (opts.kind === 'grocery') {
    const sackMat = new THREE.MeshStandardMaterial({ color: 0xc2a878, roughness: 0.95 });
    [-1.4, -0.75].forEach((sx) => {
      const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.65, 10), sackMat);
      sack.position.set(sx, 0.62, depth / 2 + 0.72);
      sack.castShadow = true;
      group.add(sack);
    });
  } else if (opts.kind === 'restaurant') {
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 0.9), counterMat);
    table.position.set(0, 0.375, depth / 2 + 1.45);
    table.castShadow = true;
    group.add(table);
  }

  return group;
}

export function createMosque(tex: VillageTextures, anisotropy: number): THREE.Group {
  const group = new THREE.Group();
  const whitePlaster = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    map: tex.plasterWall,
    roughness: 0.78,
  });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.35, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.88 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.45, 10.5), whitePlaster);
  plinth.position.y = 0.225;
  plinth.receiveShadow = true;
  group.add(plinth);

  const hall = new THREE.Mesh(new THREE.BoxGeometry(10.2, 4.6, 8.2), whitePlaster);
  hall.position.y = 0.45 + 2.3;
  hall.castShadow = true;
  hall.receiveShadow = true;
  group.add(hall);

  const band = new THREE.Mesh(new THREE.BoxGeometry(10.35, 0.45, 8.35), emeraldMat);
  band.position.y = 4.9;
  group.add(band);

  const domeDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.9, 20), whitePlaster);
  domeDrum.position.set(0, 5.5, 0);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    emeraldMat
  );
  dome.position.set(0, 5.9, 0);
  dome.castShadow = true;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 1.0, 8), goldMat);
  spire.position.set(0, 8.3, 0);
  group.add(domeDrum, dome, spire);

  const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 9.5, 14), whitePlaster);
  minaret.position.set(4.5, 5.1, 3.5);
  minaret.castShadow = true;
  const minBalcony = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.78, 0.35, 14), emeraldMat);
  minBalcony.position.set(4.5, 8.2, 3.5);
  const minDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    goldMat
  );
  minDome.position.set(4.5, 9.85, 3.5);
  group.add(minaret, minBalcony, minDome);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 2.8, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.55 })
  );
  door.position.set(0, 0.45 + 1.4, 4.12);
  group.add(door);

  const signTex = createShopSignTexture(
    'TALSHAHAR JAME MASJID',
    'Talshahar Natun Bazar',
    '#065f46',
    '#fef3c7',
    anisotropy
  );
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.85, 0.12),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 })
  );
  sign.position.set(0, 4.1, 4.22);
  group.add(sign);

  return group;
}

export function createPoliceOutpost(tex: VillageTextures, anisotropy: number): THREE.Group {
  const group = createConcreteBuilding(7.4, 5.4, 3.8, 0xe2e8f0, tex);
  const blueBand = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.45, 5.6),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 })
  );
  blueBand.position.y = 3.9;
  group.add(blueBand);

  const signTex = createShopSignTexture(
    'TALSHAHAR POLICE THANA',
    'Law & Highway Patrol HQ',
    '#1e3a8a',
    '#ffffff',
    anisotropy
  );
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(5.0, 0.9, 0.12),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
  );
  sign.position.set(0, 3.35, 2.85);
  group.add(sign);

  return group;
}

export function createPetrolPump(tex: VillageTextures, anisotropy: number): THREE.Group {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 10), concreteMat);
  pad.position.y = 0.1;
  pad.receiveShadow = true;
  group.add(pad);

  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4, metalness: 0.35 });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.65, 7.5), canopyMat);
  canopy.position.set(0, 4.6, 0);
  canopy.castShadow = true;
  group.add(canopy);

  const signTex = createShopSignTexture(
    'TALSHAHAR FILLING STATION',
    'Octane · Diesel · CNG Gas',
    '#991b1b',
    '#fde68a',
    anisotropy
  );
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(9.5, 0.75, 0.12),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
  );
  sign.position.set(0, 4.6, 3.8);
  group.add(sign);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  [
    [-4.2, 0],
    [4.2, 0],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4.4, 10), pillarMat);
    p.position.set(px, 2.3, pz);
    p.castShadow = true;
    group.add(p);
  });

  // Fuel Dispensers
  const dispMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.4 });
  [-1.8, 1.8].forEach((dx) => {
    const disp = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.65, 0.55), dispMat);
    disp.position.set(dx, 1.0, 0);
    disp.castShadow = true;
    group.add(disp);
  });

  // Office room behind pumps
  const office = createConcreteBuilding(6.5, 4.0, 3.2, 0xf1f5f9, tex);
  office.position.set(0, 0, -6.5);
  group.add(office);

  return group;
}

export function createBrickKiln(tex: VillageTextures): THREE.Group {
  const group = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({ map: tex.redBrickWall, roughness: 0.9 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.8, 2.4, 16), brickMat);
  base.position.y = 1.2;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.1, 18, 14), brickMat);
  chimney.position.y = 10.5;
  chimney.castShadow = true;
  group.add(chimney);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.15, 0.5, 14),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9 })
  );
  rim.position.y = 19.6;
  group.add(rim);

  // Stacked brick piles nearby
  [
    [-8.5, 4.5],
    [8.2, 5.2],
  ].forEach(([bx, bz]) => {
    const pile = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.35, 2.2), brickMat);
    pile.position.set(bx, 0.675, bz);
    pile.castShadow = true;
    group.add(pile);
  });

  return group;
}

export function createWoodenBoat(): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.88 });
  const canopyMat = new THREE.MeshStandardMaterial({ map: undefined, color: 0x9a7b4f, roughness: 0.92 });

  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 4.2, 6, 10), woodMat);
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1.25, 1, 0.55);
  hull.position.y = 0.2;
  hull.castShadow = true;
  group.add(hull);

  const chhoi = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 2.2, 10, 1, false, -Math.PI / 2, Math.PI),
    canopyMat
  );
  chhoi.rotation.x = Math.PI / 2;
  chhoi.position.y = 0.45;
  group.add(chhoi);

  return group;
}

export function createBazarArch(anisotropy: number): THREE.Group {
  const group = new THREE.Group();
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.55 });

  [-5.4, 5.4].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 5.4, 0.75), pillarMat);
    pillar.position.set(px, 2.7, 0);
    pillar.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.95), accentMat);
    cap.position.set(px, 5.5, 0);
    group.add(pillar, cap);
  });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.35, 0.55), accentMat);
  beam.position.set(0, 5.3, 0);
  beam.castShadow = true;
  group.add(beam);

  const signTex = createShopSignTexture(
    'TALSHAHAR NATUN BAZAR',
    'Welcome to Talshahar Village Market',
    '#064e3b',
    '#fde68a',
    anisotropy
  );
  const frontSign = new THREE.Mesh(
    new THREE.BoxGeometry(10.0, 1.1, 0.1),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 })
  );
  frontSign.position.set(0, 5.3, 0.3);
  const backSign = frontSign.clone();
  backSign.position.z = -0.3;
  backSign.rotation.y = Math.PI;
  group.add(frontSign, backSign);

  return group;
}

export function createVillageTree(kind: 'mango' | 'palm' | 'banana'): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x523a28, roughness: 0.92 });

  if (kind === 'mango') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 3.4, 9), trunkMat);
    trunk.position.y = 1.7;
    trunk.castShadow = true;
    group.add(trunk);

    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2a652b, roughness: 0.85 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x397a30, roughness: 0.85 });
    [
      [0, 4.4, 0, 2.15, leafMat1],
      [1.0, 3.7, 0.65, 1.55, leafMat2],
      [-0.95, 3.8, -0.55, 1.45, leafMat1],
      [0.3, 5.0, -0.6, 1.35, leafMat2],
    ].forEach(([cx, cy, cz, r, mat]) => {
      const c = new THREE.Mesh(new THREE.SphereGeometry(r as number, 10, 8), mat as THREE.Material);
      c.scale.set(1.15, 0.82, 1.1);
      c.position.set(cx as number, cy as number, cz as number);
      c.castShadow = true;
      group.add(c);
    });
  } else if (kind === 'palm') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 8.2, 8), trunkMat);
    trunk.position.y = 4.1;
    trunk.rotation.z = 0.04;
    trunk.castShadow = true;
    group.add(trunk);

    const frondMat = new THREE.MeshStandardMaterial({ color: 0x3a7e29, roughness: 0.82, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 2.8), frondMat);
      frond.position.set(Math.sin(angle) * 1.2 - 0.15, 7.95, Math.cos(angle) * 1.2);
      frond.rotation.y = angle;
      frond.rotation.x = 0.38;
      frond.castShadow = true;
      group.add(frond);
    }
  } else {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x628c3d, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ca12e, roughness: 0.78 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.3, 7), stemMat);
    stem.position.y = 1.15;
    stem.castShadow = true;
    group.add(stem);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 1.55), leafMat);
      leaf.position.set(Math.sin(a) * 0.75, 2.25, Math.cos(a) * 0.75);
      leaf.rotation.y = a;
      leaf.rotation.x = 0.25;
      group.add(leaf);
    }
  }

  return group;
}
