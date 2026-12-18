import type * as THREE from 'three';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type CameraMode = 'third-person' | 'first-person';
export type VehicleKind = 'cng' | 'motorcycle' | 'bicycle' | 'car' | 'police' | 'truck' | 'bus';
export type NpcRole = 'pedestrian' | 'shopkeeper' | 'shopper' | 'police' | 'driver';

export interface GameSettings {
  quality: GraphicsQuality;
  shadows: boolean;
  drawDistance: number;
  soundEnabled: boolean;
  cameraMode: CameraMode;
  joystickSensitivity: number;
}

export interface PlayerProgress {
  taka: number;
  health: number;
  teaDrunk: number;
  distanceWalked: number;
  distanceDriven: number;
  playerX: number;
  playerZ: number;
  timeOfDay: number;
}

export interface DialogueOption {
  label: string;
  costTaka?: number;
  reply: string;
  action?: 'buy-tea' | 'buy-snack' | 'close';
}

export interface ActiveDialogue {
  npcName: string;
  npcRoleLabel: string;
  text: string;
  options: DialogueOption[];
}

export interface PoliceCitation {
  fineTaka: number;
  reason: string;
}

export interface NearbyPrompt {
  type: 'vehicle' | 'npc';
  id: string;
  label: string;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'vehicle' | 'police' | 'landmark' | 'pickup';
}

export interface HudSnapshot {
  zoneName: string;
  taka: number;
  health: number;
  wantedLevel: number; // 0..4
  wantedTimer: number;
  cameraMode: CameraMode;
  inVehicle: boolean;
  vehicleLabel: string;
  speedKmh: number;
  timeLabel: string;
  nearbyPrompt: NearbyPrompt | null;
  headingDeg: number;
  playerHeadingRad: number;
  playerX: number;
  playerZ: number;
  blips: MinimapBlip[];
}

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY?: number;
  tag?: string;
}

export interface WaterZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface VehicleEntity {
  id: string;
  kind: VehicleKind;
  label: string;
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  steerAngle: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  halfWidth: number;
  halfLength: number;
  seatOffset: THREE.Vector3;
  isPolice: boolean;
  sirenMesh?: THREE.Mesh;
  driverNpcId: string | null;
  trafficWaypoints?: THREE.Vector2[];
  trafficWpIndex?: number;
  trafficTargetSpeed?: number;
  honkCooldown?: number;
}

export interface NpcEntity {
  id: string;
  name: string;
  role: NpcRole;
  roleLabel: string;
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  x: number;
  z: number;
  heading: number;
  speed: number;
  walkPhase: number;
  waypoints: THREE.Vector2[];
  waypointIndex: number;
  pauseTimer: number;
  homePos: THREE.Vector2;
  dialogueLines: string[];
  shopItems?: DialogueOption[];
  bumpCooldown: number;
  health: number;
  state: 'active' | 'knocked' | 'fleeing' | 'driving';
  knockedTimer: number;
  hitFlashTimer: number;
  vehicleId?: string;
}

export interface TakaPickup {
  id: string;
  x: number;
  z: number;
  amount: number;
  mesh: THREE.Mesh;
  life: number;
}
