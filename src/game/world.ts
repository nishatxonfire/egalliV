import * as THREE from 'three';
import {
  createBazarArch,
  createBazarShop,
  createBrickKiln,
  createConcreteBuilding,
  createHumanoid,
  createMosque,
  createPetrolPump,
  createPoliceOutpost,
  createTinRoofHouse,
  createVehicle,
  createVillageTree,
  createWoodenBoat,
} from './models';
import { VillageTextures, createShopSignTexture } from './textures';
import { AABB, MinimapBlip, NpcEntity, VehicleEntity, WaterZone } from './types';

export interface GeneratedWorld {
  colliders: AABB[];
  waterZones: WaterZone[];
  vehicles: VehicleEntity[];
  npcs: NpcEntity[];
  staticBlips: MinimapBlip[];
  waterMesh: THREE.Mesh;
  canalMesh: THREE.Mesh;
  policeSpawn: THREE.Vector2;
  dispose: () => void;
}

export function getZoneName(x: number, z: number): string {
  if (Math.abs(x) < 24 && z > -38 && z < 38) return 'Talshahar Natun Bazar';
  if (x < -14 && x > -52 && z < 8 && z > -34) return 'Talshahar Jame Masjid';
  if (x > 16 && x < 62 && z < -4 && z > -42) return 'Talshahar Boro Pukur';
  if (x > 14 && x < 38 && z >= 6 && z < 28) return 'Talshahar Police Thana';
  if (z < -122 && z > -180) {
    if (x < -10 && x > -65) return 'Talshahar Filling Station';
    if (x > 10 && x < 65) return 'Talshahar Bus Stand';
    return 'Talshahar Regional Highway';
  }
  if (x > 110 && x < 165) return 'Talshahar Khal & River Bridge';
  if (x < -160 && z < -10 && z > -110) return 'Paschim Brick Kiln (It Bhatta)';
  if (z > 105 && x < -15 && x > -85) return 'Talshahar High School';
  if (z <= -40) return 'Uttar Para (North Village)';
  if (z >= 40) return 'Dakshin Para (South Village)';
  return 'Talshahar Countryside';
}

export function generateTalshaharWorld(
  scene: THREE.Scene,
  tex: VillageTextures,
  anisotropy: number
): GeneratedWorld {
  const colliders: AABB[] = [];
  const waterZones: WaterZone[] = [];
  const vehicles: VehicleEntity[] = [];
  const npcs: NpcEntity[] = [];
  const staticBlips: MinimapBlip[] = [];
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const addBoxCollider = (cx: number, cz: number, w: number, d: number, tag?: string) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      tag,
    });
  };

  // 1. Massive Countryside Ground (960m x 960m)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(960, 960),
    new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 0.95, metalness: 0.0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // 2. Massive Road Network
  const addRoad = (x: number, z: number, w: number, l: number, map: THREE.Texture, y = 0.025, rotY = 0) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, l),
      new THREE.MeshStandardMaterial({ map, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotY;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    worldGroup.add(m);
  };

  // Main North-South Bazar Road (X = 0, spans 700m)
  addRoad(0, 0, 10.2, 700, tex.asphaltRoad, 0.03);
  // Northern Regional 2-Lane Highway (Z = -140, spans 720m)
  addRoad(0, -140, 13.5, 720, tex.highwayRoad, 0.035, Math.PI / 2);
  // Central Crossroad (Z = 0, spans 660m)
  addRoad(0, 0, 8.8, 660, tex.asphaltRoad, 0.026, Math.PI / 2);
  // Southern Village Boulevard (Z = 120, spans 640m)
  addRoad(0, 120, 8.4, 640, tex.brickRoad, 0.024, Math.PI / 2);
  // Western Loop Road (X = -150, spans 360m)
  addRoad(-150, -10, 7.6, 360, tex.brickRoad, 0.025);
  // Eastern Riverside Road (X = 95, spans 360m)
  addRoad(95, -10, 7.8, 360, tex.asphaltRoad, 0.025);
  // Rural Dirt Farm Lanes
  addRoad(-205, -60, 5.5, 160, tex.dirtPath, 0.02);
  addRoad(0, -58, 5.5, 190, tex.dirtPath, 0.02, Math.PI / 2);

  // Bazar Plaza Apron
  const bazarApron = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 66),
    new THREE.MeshStandardMaterial({ color: 0x8d7960, roughness: 0.92 })
  );
  bazarApron.rotation.x = -Math.PI / 2;
  bazarApron.position.set(0, 0.015, 0);
  bazarApron.receiveShadow = true;
  worldGroup.add(bazarApron);

  // 3. Large Paddy Fields (Dhan Khet) across the countryside
  const paddyMat = new THREE.MeshStandardMaterial({ map: tex.paddyField, roughness: 0.95 });
  const paddyRects: Array<[number, number, number, number]> = [
    [-82, -88, 76, 56],
    [48, -90, 62, 54],
    [-84, 68, 74, 58],
    [48, 72, 60, 54],
    [-225, 65, 92, 86],
    [-225, -210, 110, 90],
    [225, -75, 100, 95],
    [225, 70, 100, 95],
    [60, -220, 95, 85],
    [-75, -220, 95, 85],
  ];
  paddyRects.forEach(([px, pz, pw, pd]) => {
    const field = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), paddyMat);
    field.rotation.x = -Math.PI / 2;
    field.position.set(px, 0.02, pz);
    field.receiveShadow = true;
    worldGroup.add(field);
  });

  // 4. Village Pond (Talshahar Boro Pukur) + Ghat Steps
  const pondX = 38;
  const pondZ = -24;
  const pondW = 28;
  const pondD = 22;

  const waterMat = new THREE.MeshStandardMaterial({
    map: tex.waterRipple,
    color: 0x267f8c,
    roughness: 0.12,
    metalness: 0.28,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(pondW, pondD), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(pondX, 0.05, pondZ);
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);
  waterZones.push({
    minX: pondX - pondW / 2,
    maxX: pondX + pondW / 2,
    minZ: pondZ - pondD / 2,
    maxZ: pondZ + pondD / 2,
  });

  const ghatMat = new THREE.MeshStandardMaterial({ color: 0xb0a99f, roughness: 0.85 });
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 5.6), ghatMat);
    step.position.set(pondX - pondW / 2 - 0.4 + s * 0.6, 0.22 - s * 0.05, pondZ);
    step.receiveShadow = true;
    worldGroup.add(step);
  }

  // 5. Talshahar Khal (Wide River Canal at X = 135) + 3 Concrete Bridges + Wooden Boats
  const canalX = 135;
  const canalW = 26;
  const canalMesh = new THREE.Mesh(new THREE.PlaneGeometry(canalW, 760), waterMat);
  canalMesh.rotation.x = -Math.PI / 2;
  canalMesh.position.set(canalX, 0.045, 0);
  canalMesh.receiveShadow = true;
  worldGroup.add(canalMesh);

  // Add water zones between the 3 bridges (-140, 0, +120) so bridges are drivable!
  const bridgeZs = [-140, 0, 120];
  const waterSegments: Array<[number, number]> = [
    [-380, -149],
    [-131, -7],
    [7, 113],
    [127, 380],
  ];
  waterSegments.forEach(([z1, z2]) => {
    waterZones.push({
      minX: canalX - canalW / 2,
      maxX: canalX + canalW / 2,
      minZ: z1,
      maxZ: z2,
    });
  });

  // Concrete Bridges across Talshahar Khal
  const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.85 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.7 });
  bridgeZs.forEach((bz) => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(canalW + 6, 0.45, bz === -140 ? 14 : 9.4), bridgeDeckMat);
    deck.position.set(canalX, 0.22, bz);
    deck.receiveShadow = true;
    deck.castShadow = true;
    worldGroup.add(deck);

    const railOffset = bz === -140 ? 6.8 : 4.5;
    [-railOffset, railOffset].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(canalW + 6, 0.95, 0.35), railMat);
      rail.position.set(canalX, 0.85, bz + rz);
      rail.castShadow = true;
      worldGroup.add(rail);
      addBoxCollider(canalX, bz + rz, canalW + 6, 0.4, 'bridge-rail');
    });
  });

  // Moored Wooden Boats (Nouka) on the river canal
  [
    [129, -45, 0.1],
    [141, 45, Math.PI - 0.15],
    [131, 165, 0.2],
  ].forEach(([bx, bz, rot]) => {
    const boat = createWoodenBoat();
    boat.position.set(bx, 0.05, bz);
    boat.rotation.y = rot;
    worldGroup.add(boat);
  });

  // 6. Bazar Entrance Arches (North & South)
  [36, -36].forEach((az) => {
    const arch = createBazarArch(anisotropy);
    arch.position.set(0, 0, az);
    worldGroup.add(arch);
    addBoxCollider(-5.4, az, 0.9, 0.9, 'arch');
    addBoxCollider(5.4, az, 0.9, 0.9, 'arch');
  });

  // 7. Bazar Shops (Talshahar Natun Bazar)
  const shops: Array<{
    x: number;
    z: number;
    rotY: number;
    title: string;
    subtitle: string;
    signBg: string;
    signText: string;
    awningColor: number;
    wallColor: number;
    kind: 'tea' | 'grocery' | 'restaurant' | 'general';
  }> = [
    {
      x: -11.5,
      z: 20,
      rotY: Math.PI / 2,
      title: 'BISMILLAH CHA GHAR',
      subtitle: 'Fresh Milk Tea · Biscuits · Pan',
      signBg: '#991b1b',
      signText: '#fef08a',
      awningColor: 0x0f766e,
      wallColor: 0xfef3c7,
      kind: 'tea',
    },
    {
      x: -11.5,
      z: 10,
      rotY: Math.PI / 2,
      title: 'TALSHAHAR MUDIR DOKAN',
      subtitle: 'Rice · Dal · Oil · Daily Groceries',
      signBg: '#1e40af',
      signText: '#ffffff',
      awningColor: 0xb45309,
      wallColor: 0xe7e5e4,
      kind: 'grocery',
    },
    {
      x: -11.5,
      z: -10,
      rotY: Math.PI / 2,
      title: 'MAYER DOA BHAT HOTEL',
      subtitle: 'Rice · Fish Curry · Dal · Bhorta',
      signBg: '#065f46',
      signText: '#fde68a',
      awningColor: 0xbe123c,
      wallColor: 0xfde68a,
      kind: 'restaurant',
    },
    {
      x: -11.5,
      z: -21,
      rotY: Math.PI / 2,
      title: 'JANATA PHARMACY',
      subtitle: 'Medicine & Village General Store',
      signBg: '#0f766e',
      signText: '#ffffff',
      awningColor: 0x1d4ed8,
      wallColor: 0xf1f5f9,
      kind: 'general',
    },
    {
      x: 11.5,
      z: 21,
      rotY: -Math.PI / 2,
      title: 'NATUN BAZAR CHA STALL',
      subtitle: 'Hot Ginger Tea & Singara',
      signBg: '#b45309',
      signText: '#ffffff',
      awningColor: 0x15803d,
      wallColor: 0xfef9c3,
      kind: 'tea',
    },
    {
      x: 11.5,
      z: 10,
      rotY: -Math.PI / 2,
      title: 'BHAI BHAI GROCERY',
      subtitle: 'Fresh Vegetables · Spices · Flour',
      signBg: '#166534',
      signText: '#fef08a',
      awningColor: 0x0369a1,
      wallColor: 0xe2e8f0,
      kind: 'grocery',
    },
    {
      x: 11.5,
      z: -11,
      rotY: -Math.PI / 2,
      title: 'KARIM MISTANNO BHANDAR',
      subtitle: 'Sweets · Curd · Village Snacks',
      signBg: '#831843',
      signText: '#fef3c7',
      awningColor: 0xd97706,
      wallColor: 0xfef2f2,
      kind: 'restaurant',
    },
    {
      x: 11.5,
      z: -22,
      rotY: -Math.PI / 2,
      title: 'TALSHAHAR HARDWARE',
      subtitle: 'Agri Tools · Tin · Bamboo Supplies',
      signBg: '#334155',
      signText: '#facc15',
      awningColor: 0x475569,
      wallColor: 0xe5e7eb,
      kind: 'general',
    },
  ];

  shops.forEach((s) => {
    const shop = createBazarShop(s, tex, anisotropy);
    shop.position.set(s.x, 0, s.z);
    shop.rotation.y = s.rotY;
    worldGroup.add(shop);
    addBoxCollider(s.x, s.z, 4.6, 5.8, s.title);
    staticBlips.push({ x: s.x, z: s.z, kind: 'landmark' });
  });

  // 8. Major Landmarks across Districts
  // Mosque
  const mosque = createMosque(tex, anisotropy);
  mosque.position.set(-30, 0, -16);
  worldGroup.add(mosque);
  addBoxCollider(-30, -16, 12.6, 10.6, 'mosque');
  staticBlips.push({ x: -30, z: -16, kind: 'landmark' });

  // Police Thana HQ
  const policeStation = createPoliceOutpost(tex, anisotropy);
  policeStation.position.set(24, 0, 14);
  policeStation.rotation.y = -Math.PI / 2;
  worldGroup.add(policeStation);
  addBoxCollider(24, 14, 5.8, 7.6, 'police-thana');
  staticBlips.push({ x: 24, z: 14, kind: 'landmark' });

  // Northern Highway Petrol Pump
  const pump = createPetrolPump(tex, anisotropy);
  pump.position.set(-36, 0, -158);
  worldGroup.add(pump);
  addBoxCollider(-36, -158, 12, 8, 'petrol-pump');
  addBoxCollider(-36, -164.5, 6.8, 4.4, 'pump-office');
  staticBlips.push({ x: -36, z: -158, kind: 'landmark' });

  // Highway Bus Stand Waiting Shed & Hotel
  const busHotel = createBazarShop(
    {
      title: 'HIGHWAY EXPRESS DHABA',
      subtitle: 'Bus Stand · Tea · Biryani · Drinks',
      signBg: '#064e3b',
      signText: '#ffffff',
      awningColor: 0x0284c7,
      wallColor: 0xfef3c7,
      kind: 'restaurant',
    },
    tex,
    anisotropy
  );
  busHotel.position.set(34, 0, -154);
  worldGroup.add(busHotel);
  addBoxCollider(34, -154, 5.8, 4.6, 'bus-dhaba');

  // Southern High School
  const school = createConcreteBuilding(22, 8.5, 6.4, 0xfef3c7, tex);
  school.position.set(-48, 0, 142);
  school.rotation.y = Math.PI;
  worldGroup.add(school);
  addBoxCollider(-48, 142, 22.6, 9.2, 'high-school');
  const schoolSignTex = createShopSignTexture(
    'TALSHAHAR HIGH SCHOOL',
    'Established 1974 · Dakshin Para',
    '#1e3a8a',
    '#fde68a',
    anisotropy
  );
  const schoolSign = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 1.1, 0.14),
    new THREE.MeshStandardMaterial({ map: schoolSignTex, roughness: 0.45 })
  );
  schoolSign.position.set(-48, 6.1, 137.4);
  schoolSign.rotation.y = Math.PI;
  worldGroup.add(schoolSign);
  staticBlips.push({ x: -48, z: 142, kind: 'landmark' });

  // Western Brick Kiln (It Bhatta)
  const kiln = createBrickKiln(tex);
  kiln.position.set(-190, 0, -60);
  worldGroup.add(kiln);
  addBoxCollider(-190, -60, 14, 14, 'brick-kiln');
  staticBlips.push({ x: -190, z: -60, kind: 'landmark' });

  // 9. Residential Clusters (30+ Tin-roof & Concrete Homes across all Paras)
  const tinHouses: Array<[number, number, number, 'silver' | 'blue' | 'rust', 'bamboo' | 'plaster' | 'brick', number, number]> = [
    [-26, -46, 0, 'blue', 'bamboo', 7.2, 4.8],
    [-44, -46, 0, 'silver', 'plaster', 6.5, 4.5],
    [-16, -70, Math.PI, 'rust', 'bamboo', 7.0, 4.6],
    [16, -70, Math.PI, 'blue', 'plaster', 7.5, 5.0],
    [32, -46, 0, 'silver', 'bamboo', 6.8, 4.6],
    [54, -46, 0, 'rust', 'brick', 7.2, 4.8],
    [-28, 46, 0, 'blue', 'plaster', 7.4, 4.8],
    [-48, 46, 0, 'silver', 'bamboo', 6.4, 4.5],
    [28, 46, 0, 'rust', 'bamboo', 6.8, 4.6],
    [48, 46, 0, 'blue', 'brick', 7.0, 4.8],
    [-28, 102, 0, 'silver', 'bamboo', 7.2, 4.8],
    [28, 102, 0, 'blue', 'plaster', 7.0, 4.6],
    [54, 102, 0, 'rust', 'bamboo', 6.8, 4.6],
    [26, 138, Math.PI, 'blue', 'brick', 7.6, 5.0],
    [54, 138, Math.PI, 'silver', 'plaster', 7.2, 4.8],
    [-95, -22, Math.PI / 2, 'rust', 'bamboo', 7.0, 4.6],
    [-95, 22, Math.PI / 2, 'blue', 'plaster', 7.4, 4.8],
    [-172, 24, Math.PI / 2, 'silver', 'bamboo', 6.8, 4.6],
    [-172, -110, Math.PI / 2, 'rust', 'brick', 7.2, 4.8],
    [72, -72, -Math.PI / 2, 'blue', 'bamboo', 7.0, 4.6],
    [72, 28, -Math.PI / 2, 'silver', 'plaster', 6.8, 4.6],
    [168, -22, -Math.PI / 2, 'rust', 'bamboo', 7.2, 4.8],
    [168, 22, -Math.PI / 2, 'blue', 'plaster', 7.4, 4.8],
    [-16, -182, 0, 'silver', 'brick', 7.6, 5.0],
    [24, -182, 0, 'blue', 'plaster', 7.2, 4.8],
  ];

  tinHouses.forEach(([hx, hz, rot, tin, wall, w, d]) => {
    const house = createTinRoofHouse({ width: w, depth: d, wallHeight: 2.85, tinStyle: tin, wallStyle: wall }, tex);
    house.position.set(hx, 0, hz);
    house.rotation.y = rot;
    worldGroup.add(house);
    const colW = Math.abs(Math.sin(rot)) > 0.5 ? d + 1.2 : w + 0.8;
    const colD = Math.abs(Math.sin(rot)) > 0.5 ? w + 0.8 : d + 1.2;
    addBoxCollider(hx, hz, colW, colD, 'house');
  });

  const concreteHouses: Array<[number, number, number, number, number, number, number]> = [
    [-50, -16, 0, 8.2, 6.2, 5.8, 0xf1f5f9],
    [60, 14, -Math.PI / 2, 7.6, 5.8, 3.4, 0xfef3c7],
    [16, 72, Math.PI, 8.0, 6.0, 5.8, 0xe0f2fe],
    [-58, -72, Math.PI, 7.8, 5.6, 3.5, 0xfde68a],
    [76, -160, 0, 8.8, 6.4, 6.0, 0xf1f5f9],
    [-76, -160, 0, 8.4, 6.0, 3.6, 0xe2e8f0],
    [-95, 138, Math.PI, 8.2, 6.0, 5.8, 0xfef9c3],
    [172, 138, Math.PI, 8.0, 5.8, 3.6, 0xf1f5f9],
  ];
  concreteHouses.forEach(([cx, cz, rot, w, d, h, tint]) => {
    const b = createConcreteBuilding(w, d, h, tint, tex);
    b.position.set(cx, 0, cz);
    b.rotation.y = rot;
    worldGroup.add(b);
    const colW = Math.abs(Math.sin(rot)) > 0.5 ? d + 0.6 : w + 0.6;
    const colD = Math.abs(Math.sin(rot)) > 0.5 ? w + 0.6 : d + 0.6;
    addBoxCollider(cx, cz, colW, colD, 'concrete-house');
  });

  // 10. Roadside Electric Poles
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.7, metalness: 0.25 });
  for (let pz = -210; pz <= 210; pz += 35) {
    if (Math.abs(pz) < 8 || Math.abs(pz + 140) < 10 || Math.abs(pz - 120) < 8) continue;
    const px = pz % 70 === 0 ? -6.2 : 6.2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.6, 8), poleMat);
    pole.position.set(px, 3.3, pz);
    pole.castShadow = true;
    worldGroup.add(pole);
    addBoxCollider(px, pz, 0.45, 0.45, 'pole');
  }

  // 11. Hero Trees around Town & Landmarks
  const heroTrees: Array<[number, number, 'mango' | 'palm' | 'banana']> = [
    [-20, 26, 'mango'],
    [20, 28, 'mango'],
    [-20, -28, 'palm'],
    [22, -34, 'palm'],
    [54, -14, 'palm'],
    [54, -34, 'mango'],
    [24, -10, 'banana'],
    [-42, -26, 'mango'],
    [-20, -6, 'palm'],
    [18, 4, 'mango'],
    [-18, 42, 'banana'],
    [18, 42, 'palm'],
    [-68, 128, 'mango'],
    [-26, 128, 'palm'],
    [118, -28, 'palm'],
    [118, 28, 'mango'],
    [152, -24, 'palm'],
    [152, 26, 'mango'],
    [-16, -156, 'palm'],
    [16, -156, 'mango'],
  ];
  heroTrees.forEach(([tx, tz, kind]) => {
    const t = createVillageTree(kind);
    t.position.set(tx, 0, tz);
    t.rotation.y = Math.random() * Math.PI * 2;
    t.scale.setScalar(0.95 + Math.random() * 0.25);
    worldGroup.add(t);
    addBoxCollider(tx, tz, kind === 'mango' ? 1.1 : 0.7, kind === 'mango' ? 1.1 : 0.7, 'tree');
  });

  // 12. InstancedMesh Massive Countryside Forest (420 trees)
  const treeCount = 420;
  const trunkGeo = new THREE.CylinderGeometry(0.26, 0.46, 3.8, 7);
  trunkGeo.translate(0, 1.9, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x523a28, roughness: 0.92 });
  const canopyGeo = new THREE.SphereGeometry(2.35, 9, 7);
  canopyGeo.scale(1.1, 0.85, 1.1);
  canopyGeo.translate(0, 4.9, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x34702a, roughness: 0.85 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  let placed = 0;
  let attempts = 0;
  while (placed < treeCount && attempts < 3500) {
    attempts++;
    const tx = (Math.random() - 0.5) * 680;
    const tz = (Math.random() - 0.5) * 680;
    // Keep clear of all roads, canal, pond, and bazar core
    if (Math.abs(tx) < 16 || Math.abs(tz) < 13 || Math.abs(tz + 140) < 15 || Math.abs(tz - 120) < 13) continue;
    if (Math.abs(tx + 150) < 12 || Math.abs(tx - 95) < 12 || Math.abs(tx - 135) < 20) continue;
    if (Math.abs(tx - 38) < 20 && Math.abs(tz + 24) < 16) continue;
    if (Math.abs(tx) < 34 && Math.abs(tz) < 42) continue;

    dummy.position.set(tx, 0, tz);
    dummy.rotation.y = Math.random() * Math.PI * 2;
    const sc = 0.8 + Math.random() * 0.55;
    dummy.scale.set(sc, sc * (0.9 + Math.random() * 0.3), sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placed, dummy.matrix);
    canopyInst.setMatrixAt(placed, dummy.matrix);

    tintColor.setHSL(0.27 + (Math.random() - 0.5) * 0.06, 0.44, 0.26 + Math.random() * 0.14);
    canopyInst.setColorAt(placed, tintColor);
    placed++;
  }
  trunkInst.count = placed;
  canopyInst.count = placed;
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  worldGroup.add(trunkInst, canopyInst);

  // 13. Parked Vehicles + Active NPC Traffic Vehicles!
  const parkedConfigs: Array<{
    id: string;
    kind: VehicleEntity['kind'];
    x: number;
    z: number;
    h: number;
  }> = [
    { id: 'cng-parked-1', kind: 'cng', x: 3.4, z: 24, h: Math.PI },
    { id: 'bike-parked-1', kind: 'bicycle', x: -6.5, z: 16, h: 0.4 },
    { id: 'moto-parked-1', kind: 'motorcycle', x: 5.5, z: -5, h: -Math.PI / 2 },
    { id: 'car-parked-1', kind: 'car', x: -3.6, z: 44, h: 0 },
    { id: 'police-parked-1', kind: 'police', x: 16.5, z: 14, h: -Math.PI / 2 },
    { id: 'truck-parked-1', kind: 'truck', x: -36, z: -148, h: Math.PI / 2 },
    { id: 'bus-parked-1', kind: 'bus', x: 30, z: -145, h: -Math.PI / 2 },
    { id: 'cng-parked-2', kind: 'cng', x: -42, z: 126, h: Math.PI / 2 },
  ];
  parkedConfigs.forEach((vc) => {
    const v = createVehicle(vc.id, vc.kind, vc.x, vc.z, vc.h);
    worldGroup.add(v.group);
    vehicles.push(v);
  });

  // Active AI Traffic Vehicles driving around Talshahar roads!
  const trafficConfigs: Array<{
    id: string;
    kind: VehicleEntity['kind'];
    route: Array<[number, number]>;
    speed: number;
    shirt: number;
  }> = [
    {
      id: 'traffic-cng-1',
      kind: 'cng',
      route: [
        [2.4, 80],
        [2.4, -134],
        [92, -134],
        [92, 116],
        [2.4, 116],
      ],
      speed: 8.5,
      shirt: 0x0ea5e9,
    },
    {
      id: 'traffic-car-1',
      kind: 'car',
      route: [
        [-2.4, -136],
        [-2.4, 122],
        [-146, 122],
        [-146, -136],
      ],
      speed: 11.2,
      shirt: 0xe2e8f0,
    },
    {
      id: 'traffic-bus-1',
      kind: 'bus',
      route: [
        [-220, -136],
        [220, -136],
        [220, -144],
        [-220, -144],
      ],
      speed: 11.5,
      shirt: 0x047857,
    },
    {
      id: 'traffic-truck-1',
      kind: 'truck',
      route: [
        [180, -144],
        [-180, -144],
        [-148, -144],
        [-148, 0],
        [96, 0],
        [96, -144],
      ],
      speed: 9.5,
      shirt: 0xb45309,
    },
    {
      id: 'traffic-moto-1',
      kind: 'motorcycle',
      route: [
        [97, 115],
        [97, -138],
        [3, -138],
        [3, 115],
      ],
      speed: 11.0,
      shirt: 0xdc2626,
    },
    {
      id: 'traffic-cng-2',
      kind: 'cng',
      route: [
        [180, -3],
        [-145, -3],
        [-145, 118],
        [180, 118],
      ],
      speed: 8.8,
      shirt: 0x22c55e,
    },
    {
      id: 'traffic-police-patrol',
      kind: 'police',
      route: [
        [2.6, 18],
        [2.6, -136],
        [94, -136],
        [94, 4],
        [2.6, 4],
      ],
      speed: 10.0,
      shirt: 0x6b7280,
    },
  ];

  trafficConfigs.forEach((tc) => {
    const start = tc.route[0];
    const next = tc.route[1];
    const h = Math.atan2(next[0] - start[0], next[1] - start[1]);
    const v = createVehicle(tc.id, tc.kind, start[0], start[1], h);
    v.trafficWaypoints = tc.route.map(([rx, rz]) => new THREE.Vector2(rx, rz));
    v.trafficWpIndex = 1;
    v.trafficTargetSpeed = tc.speed;
    v.driverNpcId = `driver-${tc.id}`;
    worldGroup.add(v.group);
    vehicles.push(v);

    // Driver NPC inside vehicle (hidden inside closed cars, visible on moto/cng!)
    const driverRig = createHumanoid({
      shirtColor: tc.shirt,
      pantsColor: 0x1e293b,
      isPolice: tc.kind === 'police',
    });
    const isClosed = tc.kind === 'car' || tc.kind === 'police' || tc.kind === 'bus' || tc.kind === 'truck';
    driverRig.group.visible = !isClosed;
    driverRig.group.position.set(start[0], 0, start[1]);
    worldGroup.add(driverRig.group);

    npcs.push({
      id: `driver-${tc.id}`,
      name: tc.kind === 'police' ? 'Patrol Officer' : 'Village Driver',
      role: tc.kind === 'police' ? 'police' : 'driver',
      roleLabel: tc.kind === 'police' ? 'Talshahar Police' : 'Driver',
      group: driverRig.group,
      leftLeg: driverRig.leftLeg,
      rightLeg: driverRig.rightLeg,
      leftArm: driverRig.leftArm,
      rightArm: driverRig.rightArm,
      x: start[0],
      z: start[1],
      heading: h,
      speed: 2.0,
      walkPhase: 0,
      waypoints: [new THREE.Vector2(0, 20), new THREE.Vector2(0, -20)],
      waypointIndex: 0,
      pauseTimer: 0,
      homePos: new THREE.Vector2(start[0], start[1]),
      dialogueLines: ['Watch the road! Plenty of traffic in Talshahar today.'],
      bumpCooldown: 0,
      health: 100,
      state: 'driving',
      knockedTimer: 0,
      hitFlashTimer: 0,
      vehicleId: v.id,
    });
  });

  // 14. Spawn Walking NPCs, Shopkeepers & Police
  const spawnNpc = (
    id: string,
    name: string,
    role: NpcEntity['role'],
    roleLabel: string,
    x: number,
    z: number,
    heading: number,
    shirtColor: number,
    pantsColor: number,
    waypoints: Array<[number, number]>,
    dialogueLines: string[],
    opts?: { hasTopi?: boolean; hasLungi?: boolean; shopItems?: NpcEntity['shopItems'] }
  ) => {
    const rig = createHumanoid({
      shirtColor,
      pantsColor,
      isPolice: role === 'police',
      hasTopi: opts?.hasTopi,
      hasLungi: opts?.hasLungi,
    });
    rig.group.position.set(x, 0, z);
    rig.group.rotation.y = heading;
    worldGroup.add(rig.group);

    npcs.push({
      id,
      name,
      role,
      roleLabel,
      group: rig.group,
      leftLeg: rig.leftLeg,
      rightLeg: rig.rightLeg,
      leftArm: rig.leftArm,
      rightArm: rig.rightArm,
      x,
      z,
      heading,
      speed: role === 'shopkeeper' ? 0 : role === 'police' ? 2.2 : 1.75 + Math.random() * 0.55,
      walkPhase: Math.random() * Math.PI * 2,
      waypoints: waypoints.map(([wx, wz]) => new THREE.Vector2(wx, wz)),
      waypointIndex: 0,
      pauseTimer: 0,
      homePos: new THREE.Vector2(x, z),
      dialogueLines,
      shopItems: opts?.shopItems,
      bumpCooldown: 0,
      health: 100,
      state: 'active',
      knockedTimer: 0,
      hitFlashTimer: 0,
    });
  };

  // Shopkeepers
  spawnNpc(
    'npc-tea-1',
    'Rafiq Mia',
    'shopkeeper',
    'Tea Stall Owner',
    -8.1,
    20,
    Math.PI / 2,
    0xf59e0b,
    0x1e3a8a,
    [],
    ['Assalamu Alaikum! Hot milk cha ready right here. Need a cup to restore your energy?'],
    {
      hasLungi: true,
      shopItems: [
        { label: 'Buy Hot Milk Cha (৳10) · +25 HP', costTaka: 10, reply: 'Steaming hot milk cha! You feel refreshed.', action: 'buy-tea' },
        { label: 'Buy Singara & Cha (৳25) · +50 HP', costTaka: 25, reply: 'Crispy hot singara and sweet cha—great energy boost!', action: 'buy-snack' },
      ],
    }
  );

  spawnNpc(
    'npc-grocery-1',
    'Abdul Karim',
    'shopkeeper',
    'Grocery Shopkeeper',
    -8.1,
    10,
    Math.PI / 2,
    0x0284c7,
    0x334155,
    [],
    ['Welcome to Talshahar Mudir Dokan! Fresh supplies straight from the highway trucks.'],
    {
      hasTopi: true,
      shopItems: [
        { label: 'Buy Energy Biscuits (৳20) · +35 HP', costTaka: 20, reply: 'Fresh biscuits! Enjoy your walk across Talshahar.', action: 'buy-snack' },
      ],
    }
  );

  spawnNpc(
    'npc-hotel-1',
    'Haji Salam',
    'shopkeeper',
    'Restaurant Owner',
    -8.1,
    -10,
    Math.PI / 2,
    0xf8fafc,
    0x065f46,
    [],
    ['Today we cooked Rui fish curry, thick dal, and alu bhorta!'],
    {
      hasTopi: true,
      hasLungi: true,
      shopItems: [
        { label: 'Order Bhat & Fish Meal (৳45) · Full HP', costTaka: 45, reply: 'Delicious village meal! Full health restored.', action: 'buy-snack' },
      ],
    }
  );

  spawnNpc(
    'npc-tea-2',
    'Kamal Bhai',
    'shopkeeper',
    'Tea Corner Vendor',
    8.1,
    21,
    -Math.PI / 2,
    0x16a34a,
    0x1f2937,
    [],
    ['Ginger tea or lemon tea? Watch the CNGs and buses go by on Main Road!'],
    {
      shopItems: [
        { label: 'Buy Ginger Cha (৳10) · +25 HP', costTaka: 10, reply: 'Strong ginger tea! Stay sharp out there.', action: 'buy-tea' },
      ],
    }
  );

  // Pedestrians across all districts
  const pedPresets: Array<[string, string, NpcEntity['role'], string, number, number, number, number, Array<[number, number]>, string[], boolean?, boolean?]> = [
    ['ped-1', 'Tariqul Islam', 'shopper', 'Villager', -6, 28, 0xe0f2fe, 0x1e293b, [[-6, 28], [-6, 6], [6, 6], [6, 28]], ['Talshahar Natun Bazar is bustling with traffic today!'], true, false],
    ['ped-2', 'Mizanur Rahman', 'pedestrian', 'Farmer', 6, -28, 0x84cc16, 0x422006, [[6, -28], [6, 4], [22, 4], [22, -18]], ['Heading toward Boro Pukur ghat to wash up.'], false, true],
    ['ped-3', 'Sohel Rana', 'shopper', 'Student', -6, -6, 0x3b82f6, 0x1e293b, [[-6, -24], [-6, 16], [-22, 4], [-6, -4]], ['Careful on the roads—cars and buses actually drive through now!'], false, false],
    ['ped-4', 'Farid Uddin', 'pedestrian', 'Village Elder', -18, 4, 0xfafaf9, 0xf5f5f4, [[-34, -4], [-8, -4], [14, -4], [-8, -4]], ['Keep peace in our village, traveler.'], true, true],
    ['ped-5', 'Nizam Mia', 'pedestrian', 'Mechanic', 28, 4, 0xdc2626, 0x27272a, [[36, 4], [8, 4], [8, 40], [28, 40]], ['If you cause trouble or hit anyone, Police Thana officers will hunt you down!'], false, false],
    ['ped-6', 'Hashem Ali', 'pedestrian', 'Highway Worker', -22, -132, 0xf97316, 0x334155, [[-44, -132], [12, -132], [44, -132]], ['Buses and trucks pass fast along this northern highway!'], false, false],
    ['ped-7', 'Sadia Akter', 'pedestrian', 'High School Student', -36, 126, 0xec4899, 0xf8fafc, [[-56, 126], [-20, 126], [10, 126]], ['Talshahar High School is right down this avenue.'], false, false],
    ['ped-8', 'Jashim Boatman', 'pedestrian', 'Boatman', 118, 6, 0x0d9488, 0x451a03, [[118, -24], [118, 36], [100, 36], [100, -24]], ['Look at those wooden noukas moored in Talshahar Khal!'], false, true],
    ['ped-9', 'Razzak Mia', 'pedestrian', 'Kiln Worker', -160, -56, 0x78716c, 0x1c1917, [[-174, -56], [-156, -56], [-156, -20]], ['The It Bhatta chimney burns clay bricks for the whole union.'], false, true],
    ['ped-10', 'Babu Mia', 'shopper', 'Villager', -6, 60, 0xa855f7, 0x1e293b, [[-6, 42], [-6, 114], [6, 114], [6, 42]], ['Nice day for a stroll from Dakshin Para up to the Bazar.'], false, false],
  ];

  pedPresets.forEach(([id, name, role, roleLabel, x, z, sc, pc, wps, lines, topi, lungi]) => {
    spawnNpc(id, name, role, roleLabel, x, z, 0, sc, pc, wps, lines, { hasTopi: topi, hasLungi: lungi });
  });

  // Police Officers stationed around Town & Highway
  const policePosts: Array<[string, string, number, number, Array<[number, number]>]> = [
    ['police-1', 'Officer Rahman', 16, 18, [[16, 18], [7, 18], [7, 2], [16, 2]]],
    ['police-2', 'Constable Kabir', 18, 8, [[18, 8], [18, -8], [7, -8], [7, 8]]],
    ['police-3', 'SI Hasan', -8, -132, [[-8, -132], [14, -132], [14, -148], [-8, -148]]],
    ['police-4', 'Constable Alam', -8, 115, [[-8, 115], [14, 115], [14, 128], [-8, 128]]],
  ];
  policePosts.forEach(([id, name, x, z, wps]) => {
    spawnNpc(
      id,
      name,
      'police',
      'Talshahar Police',
      x,
      z,
      -Math.PI / 2,
      0x6b7280,
      0x374151,
      wps,
      ['Obey traffic rules and keep Talshahar peaceful. Assault or carjacking means immediate pursuit!']
    );
  });

  return {
    colliders,
    waterZones,
    vehicles,
    npcs,
    staticBlips,
    waterMesh,
    canalMesh,
    policeSpawn: new THREE.Vector2(18, 14),
    dispose: () => {
      scene.remove(worldGroup);
      worldGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
