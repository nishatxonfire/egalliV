import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VillageAudio } from './audio';
import { HumanoidRig, createHumanoid } from './models';
import { VillageTextures, createVillageTextures } from './textures';
import {
  ActiveDialogue,
  DialogueOption,
  GameSettings,
  HudSnapshot,
  MinimapBlip,
  NearbyPrompt,
  NpcEntity,
  PlayerProgress,
  PoliceCitation,
  TakaPickup,
  VehicleEntity,
} from './types';
import { GeneratedWorld, generateTalshaharWorld, getZoneName } from './world';

const _camDesired = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _skyColor = new THREE.Color();

export interface EngineCallbacks {
  onLoadProgress: (pct: number, stage: string) => void;
  onHudUpdate: (hud: HudSnapshot) => void;
  onDialogueOpen: (dialogue: ActiveDialogue) => void;
  onPoliceCitation: (citation: PoliceCitation) => void;
  onProgressSave: (progress: PlayerProgress) => void;
  onPauseRequest: () => void;
  onContextLost: (lost: boolean) => void;
}

export class TalshaharEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private settings: GameSettings;
  private progress: PlayerProgress;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private textures!: VillageTextures;
  private world!: GeneratedWorld;
  private audio = new VillageAudio();
  private pmremEnvTex: THREE.Texture | null = null;

  private isSoftwareGl = false;
  private disposed = false;
  private paused = false;
  private frameId = 0;
  private clock = new THREE.Clock();

  // Player state
  private playerRig!: HumanoidRig;
  private playerX = -6;
  private playerY = 0;
  private playerZ = 18;
  private playerVy = 0;
  private playerGrounded = true;
  private playerHeading = Math.PI;
  private playerWalkPhase = 0;
  private punchTimer = 0;
  private activeVehicle: VehicleEntity | null = null;

  // Pickups
  private pickups: TakaPickup[] = [];
  private pickupGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12);
  private pickupMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.85,
  });

  // Camera orbit state
  private camYaw = Math.PI;
  private camPitch = 0.24;
  private camCurrentPos = new THREE.Vector3(-6, 4, 26);

  // Input state (Keyboard + Mobile Touch)
  private keys: Record<string, boolean> = {};
  private joyX = 0;
  private joyY = 0;
  private mobileSprint = false;
  private vehThrottle = 0;
  private vehSteer = 0;

  // Police & World Timers
  private wantedLevel = 0;
  private wantedTimer = 0;
  private citationCooldown = 0;
  private playerHitCooldown = 0;
  private timeOfDay = 10.5;
  private hudThrottle = 0;
  private saveThrottle = 0;
  private nearbyTarget: { type: 'vehicle'; entity: VehicleEntity } | { type: 'npc'; entity: NpcEntity } | null = null;
  private activeNpcTalking: NpcEntity | null = null;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    progress: PlayerProgress,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.progress = { ...progress };
    this.callbacks = callbacks;
    this.playerX = progress.playerX;
    this.playerZ = progress.playerZ;
    this.timeOfDay = progress.timeOfDay;
    this.audio.setEnabled(settings.soundEnabled);
  }

  public init(): void {
    this.callbacks.onLoadProgress(15, 'Detecting WebGL hardware...');

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.applyQualityToRenderer();

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.callbacks.onLoadProgress(35, 'Setting up sunlight & atmosphere...');
    this.scene = new THREE.Scene();
    _skyColor.set(0x9bd0e8);
    this.scene.background = _skyColor.clone();
    this.scene.fog = new THREE.FogExp2(0x9bd0e8, 0.0042);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnvTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.pmremEnvTex;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.15, this.settings.drawDistance);

    this.hemiLight = new THREE.HemisphereLight(0xbbe4ff, 0x5c6b3a, 0.74);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.48);
    this.sunLight.position.set(40, 68, 28);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.shadows;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 165;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.callbacks.onLoadProgress(56, 'Creating realistic surface materials...');
    this.textures = createVillageTextures(this.renderer.capabilities.getMaxAnisotropy());

    this.callbacks.onLoadProgress(78, 'Generating Talshahar districts, highways & river...');
    this.world = generateTalshaharWorld(
      this.scene,
      this.textures,
      Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8)
    );

    this.playerRig = createHumanoid({
      shirtColor: 0x0f766e,
      pantsColor: 0x1e293b,
      hasTopi: false,
    });
    this.playerRig.group.position.set(this.playerX, 0, this.playerZ);
    this.scene.add(this.playerRig.group);

    this.camCurrentPos.set(this.playerX, 3.2, this.playerZ + 6.5);
    this.updateCameraVisibility();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.callbacks.onLoadProgress(100, 'Welcome to Talshahar Natun Bazar');
    this.clock.start();
    this.tick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private applyQualityToRenderer(): void {
    if (!this.renderer) return;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const maxPr = this.settings.quality === 'low' ? 1 : this.settings.quality === 'medium' ? 1.35 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));
    this.renderer.shadowMap.enabled = this.settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.sunLight) {
      this.sunLight.castShadow = this.settings.shadows;
    }
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.setEnabled(next.soundEnabled);
    this.applyQualityToRenderer();
    if (this.camera) {
      this.camera.far = next.drawDistance;
      this.camera.updateProjectionMatrix();
    }
    this.updateCameraVisibility();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      this.audio.updateEngine(false, 0, false);
      this.keys = {};
      this.joyX = 0;
      this.joyY = 0;
      this.vehThrottle = 0;
      this.vehSteer = 0;
    } else {
      this.clock.getDelta();
    }
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public setJoystick(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public setMobileSprint(active: boolean): void {
    this.mobileSprint = active;
  }

  public setVehicleControls(throttle: number, steer: number): void {
    this.vehThrottle = throttle;
    this.vehSteer = steer;
  }

  public addCameraLookDelta(dx: number, dy: number): void {
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, -0.25, 1.05);
  }

  public toggleCameraMode(): void {
    this.settings.cameraMode =
      this.settings.cameraMode === 'third-person' ? 'first-person' : 'third-person';
    this.updateCameraVisibility();
    this.audio.playChime();
  }

  private updateCameraVisibility(): void {
    if (!this.playerRig) return;
    if (this.activeVehicle) {
      const isClosed =
        this.activeVehicle.kind === 'car' ||
        this.activeVehicle.kind === 'police' ||
        this.activeVehicle.kind === 'bus' ||
        this.activeVehicle.kind === 'truck';
      this.playerRig.group.visible = this.settings.cameraMode === 'third-person' && !isClosed;
    } else {
      this.playerRig.group.visible = this.settings.cameraMode === 'third-person';
    }
  }

  public triggerJump(): void {
    if (this.paused || this.activeVehicle) return;
    if (this.playerGrounded) {
      this.playerVy = 6.9;
      this.playerGrounded = false;
      this.audio.playJump();
    }
  }

  public triggerPunch(): void {
    if (this.paused || this.activeVehicle || this.punchTimer > 0.08) return;
    this.punchTimer = 0.28;

    let hitAny = false;
    for (const npc of this.world.npcs) {
      if (npc.state === 'driving' || npc.state === 'knocked') continue;
      const dx = npc.x - this.playerX;
      const dz = npc.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.25) {
        hitAny = true;
        this.damageNpc(npc, 36, Math.atan2(dx, dz));
        break;
      }
    }
    this.audio.playPunch(hitAny);
  }

  private damageNpc(npc: NpcEntity, damage: number, pushAngle: number): void {
    npc.health -= damage;
    npc.hitFlashTimer = 0.25;
    npc.x += Math.sin(pushAngle) * 0.9;
    npc.z += Math.cos(pushAngle) * 0.9;
    npc.group.position.set(npc.x, 0, npc.z);

    if (npc.role === 'police') {
      this.raiseWantedLevel(2);
    } else {
      this.raiseWantedLevel(1);
    }

    if (npc.health <= 0) {
      npc.state = 'knocked';
      npc.knockedTimer = 14;
      npc.group.rotation.x = -Math.PI / 2;
      npc.group.position.y = 0.18;
      this.spawnTakaPickup(npc.x, npc.z, 15 + Math.floor(Math.random() * 25));
    } else if (npc.role !== 'police' && npc.role !== 'shopkeeper') {
      npc.state = 'fleeing';
      npc.speed = 4.5;
    }
  }

  private spawnTakaPickup(x: number, z: number, amount: number): void {
    const mesh = new THREE.Mesh(this.pickupGeo, this.pickupMat);
    mesh.position.set(x, 0.45, z);
    mesh.rotation.x = Math.PI / 2;
    this.scene.add(mesh);
    this.pickups.push({
      id: `taka-${Date.now()}-${Math.random()}`,
      x,
      z,
      amount,
      mesh,
      life: 45,
    });
  }

  public triggerHorn(): void {
    if (this.paused || !this.activeVehicle) return;
    this.audio.playHorn(this.activeVehicle.kind);
  }

  public triggerPrimaryAction(): void {
    if (this.paused) return;
    if (this.activeVehicle) {
      this.exitVehicle();
      return;
    }
    if (!this.nearbyTarget) return;

    if (this.nearbyTarget.type === 'vehicle') {
      this.enterVehicle(this.nearbyTarget.entity);
    } else {
      this.talkToNpc(this.nearbyTarget.entity);
    }
  }

  private enterVehicle(v: VehicleEntity): void {
    // GTA-style carjacking if an NPC is currently driving this vehicle!
    if (v.driverNpcId) {
      const driver = this.world.npcs.find((n) => n.id === v.driverNpcId);
      if (driver) {
        driver.state = 'fleeing';
        driver.speed = 4.3;
        driver.vehicleId = undefined;
        driver.group.visible = true;
        const side = v.heading - Math.PI / 2;
        driver.x = v.x + Math.sin(side) * (v.halfWidth + 1.0);
        driver.z = v.z + Math.cos(side) * (v.halfWidth + 1.0);
        driver.group.position.set(driver.x, 0, driver.z);
        this.raiseWantedLevel(v.isPolice ? 2 : 1);
      }
      v.driverNpcId = null;
      v.trafficWaypoints = undefined;
    }

    this.activeVehicle = v;
    this.playerX = v.x;
    this.playerZ = v.z;
    this.playerY = 0;
    this.camYaw = v.heading + Math.PI;
    this.updateCameraVisibility();
    this.audio.playChime();
  }

  private exitVehicle(): void {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    v.speed *= 0.25;
    const sideAngle = v.heading + Math.PI / 2;
    const exitX = v.x + Math.sin(sideAngle) * (v.halfWidth + 0.9);
    const exitZ = v.z + Math.cos(sideAngle) * (v.halfWidth + 0.9);
    const resolved = this.resolveCollisions(exitX, exitZ, 0.45);
    this.playerX = resolved.x;
    this.playerZ = resolved.z;
    this.playerY = 0;
    this.playerGrounded = true;
    this.activeVehicle = null;
    this.audio.updateEngine(false, 0, false);
    this.updateCameraVisibility();
    this.audio.playChime();
  }

  private talkToNpc(npc: NpcEntity): void {
    if (npc.state === 'knocked') return;
    this.activeNpcTalking = npc;
    npc.heading = Math.atan2(this.playerX - npc.x, this.playerZ - npc.z);
    npc.group.rotation.y = npc.heading;
    npc.pauseTimer = 6;
    this.audio.playChime();

    const line = npc.dialogueLines[Math.floor(Math.random() * npc.dialogueLines.length)];
    const options: DialogueOption[] = [...(npc.shopItems ?? []), { label: 'Leave Conversation', action: 'close', reply: '' }];
    this.callbacks.onDialogueOpen({
      npcName: npc.name,
      npcRoleLabel: npc.roleLabel,
      text: line,
      options,
    });
  }

  public applyDialogueAction(option: DialogueOption): { success: boolean; message: string } {
    if (option.costTaka && option.costTaka > 0) {
      if (this.progress.taka < option.costTaka) {
        return { success: false, message: 'Not enough Taka (৳) in your pocket!' };
      }
      this.progress.taka -= option.costTaka;
      if (option.action === 'buy-tea') {
        this.progress.teaDrunk += 1;
        this.progress.health = Math.min(100, this.progress.health + 25);
      } else {
        this.progress.health = Math.min(100, this.progress.health + 50);
      }
      this.audio.playChime();
      this.callbacks.onProgressSave({ ...this.progress });
    }
    return { success: true, message: option.reply };
  }

  public closeDialogue(): void {
    this.activeNpcTalking = null;
  }

  public resetToDefaultPosition(): void {
    if (this.activeVehicle) this.exitVehicle();
    this.playerX = -6;
    this.playerZ = 18;
    this.playerY = 0;
    this.wantedLevel = 0;
    this.wantedTimer = 0;
    this.progress.taka = 250;
    this.progress.health = 100;
    this.progress.teaDrunk = 0;
    this.progress.distanceWalked = 0;
    this.progress.distanceDriven = 0;
  }

  private handleResize = () => {
    if (!this.renderer || !this.camera) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.audio.unlock();
    this.keys[e.code] = true;
    if (e.code === 'Space' && !this.paused) {
      if (!this.activeVehicle) this.triggerJump();
    } else if (e.code === 'KeyE') {
      this.triggerPrimaryAction();
    } else if (e.code === 'KeyF') {
      this.triggerPunch();
    } else if (e.code === 'KeyV') {
      this.toggleCameraMode();
    } else if (e.code === 'KeyH') {
      this.triggerHorn();
    } else if (e.code === 'Escape') {
      this.callbacks.onPauseRequest();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.paused) {
      this.stepSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    this.citationCooldown = Math.max(0, this.citationCooldown - dt);
    this.playerHitCooldown = Math.max(0, this.playerHitCooldown - dt);

    this.timeOfDay += dt * 0.025;
    if (this.timeOfDay >= 19.0) this.timeOfDay = 7.0;
    this.updateAtmosphere();

    this.textures.waterRipple.offset.x = (this.textures.waterRipple.offset.x + dt * 0.03) % 1;
    this.textures.waterRipple.offset.y = (this.textures.waterRipple.offset.y + dt * 0.018) % 1;

    if (this.activeVehicle) {
      this.updateDriving(dt);
    } else {
      this.updatePlayerOnFoot(dt);
    }

    this.updateTrafficVehicles(dt);
    this.updateNpcs(dt);
    this.updatePickups(dt);
    this.updatePoliceSystem(dt);
    this.updateCamera(dt);

    this.sunLight.position.set(this.playerX + 42, 68, this.playerZ + 28);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ);

    this.scanNearbyTargets();

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.emitHudSnapshot();
    }

    this.saveThrottle += dt;
    if (this.saveThrottle >= 3.5) {
      this.saveThrottle = 0;
      this.progress.playerX = Number(this.playerX.toFixed(2));
      this.progress.playerZ = Number(this.playerZ.toFixed(2));
      this.progress.timeOfDay = Number(this.timeOfDay.toFixed(2));
      this.callbacks.onProgressSave({ ...this.progress });
    }
  }

  private updateAtmosphere(): void {
    const t = (this.timeOfDay - 7.0) / 12.0;
    const sunAngle = t * Math.PI * 0.8 + 0.15;
    const isGolden = t > 0.72 || t < 0.15;

    if (isGolden) {
      _skyColor.set(0xdba878).lerp(new THREE.Color(0x9bd0e8), 0.45);
      this.sunLight.color.set(0xffd29d);
      this.sunLight.intensity = 1.28;
    } else {
      _skyColor.set(0x9bd0e8);
      this.sunLight.color.set(0xfff4de);
      this.sunLight.intensity = 1.5;
    }
    this.scene.background = _skyColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyColor);
      this.scene.fog.density = 0.0036 + (1 - Math.sin(sunAngle)) * 0.0014;
    }
  }

  private updatePlayerOnFoot(dt: number): void {
    let moveForward = this.joyY;
    let moveRight = this.joyX;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveForward += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveForward -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveRight += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveRight -= 1;

    const len = Math.hypot(moveForward, moveRight);
    const sprinting = this.mobileSprint || Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const maxWalkSpeed = sprinting ? 9.0 : 5.4;

    if (len > 0.08) {
      const normF = moveForward / Math.max(1, len);
      const normR = moveRight / Math.max(1, len);
      const inputMag = Math.min(1, len);

      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const dirX = fwdX * normF + rightX * normR;
      const dirZ = fwdZ * normF + rightZ * normR;
      const targetHeading = Math.atan2(dirX, dirZ);

      const diff = Math.atan2(Math.sin(targetHeading - this.playerHeading), Math.cos(targetHeading - this.playerHeading));
      this.playerHeading += diff * Math.min(1, dt * 12);

      const stepDist = maxWalkSpeed * inputMag * dt;
      const nextPos = this.resolveCollisions(this.playerX + dirX * stepDist, this.playerZ + dirZ * stepDist, 0.42);
      const actualMoved = Math.hypot(nextPos.x - this.playerX, nextPos.z - this.playerZ);
      this.playerX = nextPos.x;
      this.playerZ = nextPos.z;
      this.progress.distanceWalked += actualMoved;

      this.playerWalkPhase += dt * (sprinting ? 14 : 9.5) * inputMag;
      const swing = Math.sin(this.playerWalkPhase) * (sprinting ? 0.72 : 0.48);
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.85;
      if (this.punchTimer <= 0) {
        this.playerRig.rightArm.rotation.x = swing * 0.85;
      }

      if (this.playerGrounded) {
        this.audio.playStep(sprinting);
      }
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 10, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 10, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 10, dt);
      if (this.punchTimer <= 0) {
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 10, dt);
      }
    }

    // Punch animation
    if (this.punchTimer > 0) {
      this.punchTimer -= dt;
      const pPhase = Math.sin((this.punchTimer / 0.28) * Math.PI);
      this.playerRig.rightArm.rotation.x = -pPhase * 1.65;
    }

    if (!this.playerGrounded || this.playerY > 0) {
      this.playerVy -= 18.5 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.playerGrounded = true;
      }
    }

    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerHeading;
  }

  private updateDriving(dt: number): void {
    const v = this.activeVehicle!;
    let throttle = this.vehThrottle;
    let steer = this.vehSteer;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) throttle += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) throttle -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) steer += 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) steer -= 1;

    if (Math.abs(this.joyY) > 0.15 && throttle === 0) throttle = this.joyY;
    if (Math.abs(this.joyX) > 0.15 && steer === 0) steer = -this.joyX;

    throttle = THREE.MathUtils.clamp(throttle, -1, 1);
    steer = THREE.MathUtils.clamp(steer, -1, 1);

    const handbrake = Boolean(this.keys['Space']);

    if (handbrake) {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 6.5, dt);
    } else if (Math.abs(throttle) > 0.05) {
      v.speed += throttle * v.accel * dt;
    } else {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 2.2, dt);
    }

    v.speed = THREE.MathUtils.clamp(v.speed, -v.maxSpeed * 0.42, v.maxSpeed);

    const targetSteer = steer * 0.52;
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, 9, dt);
    v.frontSteerPivots.forEach((p) => {
      p.rotation.y = v.steerAngle;
    });

    const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) / 4.5, 0, 1);
    const reverseSign = v.speed >= 0 ? 1 : -1;
    v.heading += v.steerAngle * v.turnRate * speedFactor * reverseSign * dt;

    const dx = Math.sin(v.heading) * v.speed * dt;
    const dz = Math.cos(v.heading) * v.speed * dt;

    const colRadius = Math.max(v.halfWidth, v.halfLength * 0.72);
    const nextPos = this.resolveCollisions(v.x + dx, v.z + dz, colRadius);

    const expectedDist = Math.hypot(dx, dz);
    const actualDist = Math.hypot(nextPos.x - v.x, nextPos.z - v.z);
    if (expectedDist > 0.01 && actualDist < expectedDist * 0.45 && Math.abs(v.speed) > 4) {
      v.speed *= -0.25;
    }

    v.x = nextPos.x;
    v.z = nextPos.z;

    // Vehicle-to-vehicle bump collision
    for (const other of this.world.vehicles) {
      if (other === v) continue;
      const odx = v.x - other.x;
      const odz = v.z - other.z;
      const minD = v.halfWidth + other.halfWidth + 0.35;
      const dist = Math.hypot(odx, odz);
      if (dist > 0.01 && dist < minD) {
        const push = (minD - dist) * 0.5;
        v.x += (odx / dist) * push;
        v.z += (odz / dist) * push;
        other.x -= (odx / dist) * push;
        other.z -= (odz / dist) * push;
        other.group.position.set(other.x, 0, other.z);
        v.speed *= 0.65;
      }
    }

    v.group.position.set(v.x, 0, v.z);
    v.group.rotation.y = v.heading;

    const wheelSpin = (v.speed * dt) / 0.3;
    v.wheels.forEach((w) => {
      w.rotation.x += wheelSpin;
    });

    this.playerX = v.x;
    this.playerZ = v.z;
    this.playerHeading = v.heading;
    this.playerRig.group.position.set(
      v.x + Math.sin(v.heading) * v.seatOffset.z,
      v.seatOffset.y,
      v.z + Math.cos(v.heading) * v.seatOffset.z
    );
    this.playerRig.group.rotation.y = v.heading;
    this.playerRig.leftLeg.rotation.x = -1.1;
    this.playerRig.rightLeg.rotation.x = -1.1;
    this.playerRig.leftArm.rotation.x = -0.65;
    this.playerRig.rightArm.rotation.x = -0.65;

    this.progress.distanceDriven += actualDist;
    this.audio.updateEngine(true, v.speed / v.maxSpeed, v.kind === 'bicycle');

    if (
      Math.abs(this.playerX) < 12 &&
      this.playerZ > -28 &&
      this.playerZ < 28 &&
      Math.abs(v.speed) > 15.0 &&
      this.wantedLevel === 0 &&
      this.citationCooldown <= 0
    ) {
      this.raiseWantedLevel(1);
    }

    if (Math.abs(v.speed) > 1.5 && this.settings.cameraMode === 'third-person') {
      const targetCamYaw = v.heading + Math.PI;
      const yawDiff = Math.atan2(Math.sin(targetCamYaw - this.camYaw), Math.cos(targetCamYaw - this.camYaw));
      this.camYaw += yawDiff * Math.min(1, dt * 1.4);
    }
  }

  private updateTrafficVehicles(dt: number): void {
    for (const v of this.world.vehicles) {
      if (this.activeVehicle === v) continue;
      if (v.honkCooldown && v.honkCooldown > 0) v.honkCooldown -= dt;

      // Police patrol vehicle switches to player chase when wanted!
      if (v.isPolice && this.wantedLevel > 0) continue;

      if (!v.driverNpcId || !v.trafficWaypoints || v.trafficWaypoints.length === 0) continue;

      const wp = v.trafficWaypoints[v.trafficWpIndex ?? 0];
      const dx = wp.x - v.x;
      const dz = wp.y - v.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 3.2) {
        v.trafficWpIndex = ((v.trafficWpIndex ?? 0) + 1) % v.trafficWaypoints.length;
      }

      const targetHeading = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(targetHeading - v.heading), Math.cos(targetHeading - v.heading));
      v.heading += diff * Math.min(1, dt * 2.4);

      // Check obstacle ahead (player or another vehicle)
      let blocked = false;
      const pDist = Math.hypot(this.playerX - v.x, this.playerZ - v.z);
      if (pDist < 7.5) {
        const angleToPlayer = Math.atan2(this.playerX - v.x, this.playerZ - v.z);
        const rel = Math.abs(Math.atan2(Math.sin(angleToPlayer - v.heading), Math.cos(angleToPlayer - v.heading)));
        if (rel < 0.55) {
          blocked = true;
          if (!v.honkCooldown || v.honkCooldown <= 0) {
            v.honkCooldown = 3.5;
            if (pDist < 16) this.audio.playHorn(v.kind);
          }
        }
      }

      if (!blocked) {
        for (const other of this.world.vehicles) {
          if (other === v) continue;
          const od = Math.hypot(other.x - v.x, other.z - v.z);
          if (od < 7.5) {
            const a = Math.atan2(other.x - v.x, other.z - v.z);
            const rel = Math.abs(Math.atan2(Math.sin(a - v.heading), Math.cos(a - v.heading)));
            if (rel < 0.5) {
              blocked = true;
              break;
            }
          }
        }
      }

      const desiredSpeed = blocked ? 0 : (v.trafficTargetSpeed ?? 9.0);
      v.speed = THREE.MathUtils.damp(v.speed, desiredSpeed, blocked ? 6 : 2.5, dt);

      const nx = v.x + Math.sin(v.heading) * v.speed * dt;
      const nz = v.z + Math.cos(v.heading) * v.speed * dt;
      v.x = nx;
      v.z = nz;
      v.group.position.set(v.x, 0, v.z);
      v.group.rotation.y = v.heading;

      v.wheels.forEach((w) => {
        w.rotation.x += (v.speed * dt) / 0.34;
      });

      // Keep seated NPC driver synced
      const driver = this.world.npcs.find((n) => n.id === v.driverNpcId);
      if (driver) {
        driver.x = v.x;
        driver.z = v.z;
        driver.heading = v.heading;
        driver.group.position.set(
          v.x + Math.sin(v.heading) * v.seatOffset.z,
          v.seatOffset.y,
          v.z + Math.cos(v.heading) * v.seatOffset.z
        );
        driver.group.rotation.y = v.heading;
      }
    }
  }

  private updateNpcs(dt: number): void {
    const policePursuing = this.wantedLevel > 0;

    for (const npc of this.world.npcs) {
      if (npc.bumpCooldown > 0) npc.bumpCooldown -= dt;
      if (npc.hitFlashTimer > 0) npc.hitFlashTimer -= dt;
      if (npc.state === 'driving') continue;

      // Knocked down recovery
      if (npc.state === 'knocked') {
        npc.knockedTimer -= dt;
        if (npc.knockedTimer <= 0) {
          npc.state = 'active';
          npc.health = 100;
          npc.speed = npc.role === 'police' ? 2.2 : 1.85;
          npc.group.rotation.x = 0;
          npc.group.position.y = 0;
        }
        continue;
      }

      // Player vehicle hitting NPC
      if (this.activeVehicle && Math.abs(this.activeVehicle.speed) > 2.5) {
        const dist = Math.hypot(npc.x - this.activeVehicle.x, npc.z - this.activeVehicle.z);
        if (dist < 1.65 && npc.bumpCooldown <= 0) {
          npc.bumpCooldown = 2.0;
          const pushAngle = Math.atan2(npc.x - this.activeVehicle.x, npc.z - this.activeVehicle.z);
          this.damageNpc(npc, Math.abs(this.activeVehicle.speed) > 7 ? 100 : 45, pushAngle);
          this.activeVehicle.speed *= 0.55;
        }
      }

      if (this.activeNpcTalking === npc) {
        npc.leftLeg.rotation.x = THREE.MathUtils.damp(npc.leftLeg.rotation.x, 0, 10, dt);
        npc.rightLeg.rotation.x = THREE.MathUtils.damp(npc.rightLeg.rotation.x, 0, 10, dt);
        continue;
      }

      if (npc.role === 'shopkeeper' && npc.state === 'active') continue;

      let targetX = npc.x;
      let targetZ = npc.z;
      let moveSpeed = npc.speed;

      if (npc.state === 'fleeing') {
        const awayAngle = Math.atan2(npc.x - this.playerX, npc.z - this.playerZ);
        targetX = npc.x + Math.sin(awayAngle) * 18;
        targetZ = npc.z + Math.cos(awayAngle) * 18;
        moveSpeed = 4.4;
        if (Math.hypot(npc.x - this.playerX, npc.z - this.playerZ) > 36) {
          npc.state = 'active';
          npc.speed = 1.85;
        }
      } else if (npc.role === 'police' && policePursuing) {
        targetX = this.playerX;
        targetZ = this.playerZ;
        moveSpeed = 4.9 + this.wantedLevel * 0.45;
      } else {
        if (npc.pauseTimer > 0) {
          npc.pauseTimer -= dt;
          npc.leftLeg.rotation.x = THREE.MathUtils.damp(npc.leftLeg.rotation.x, 0, 8, dt);
          npc.rightLeg.rotation.x = THREE.MathUtils.damp(npc.rightLeg.rotation.x, 0, 8, dt);
          npc.leftArm.rotation.x = THREE.MathUtils.damp(npc.leftArm.rotation.x, 0, 8, dt);
          npc.rightArm.rotation.x = THREE.MathUtils.damp(npc.rightArm.rotation.x, 0, 8, dt);
          continue;
        }
        const wp = npc.waypoints[npc.waypointIndex];
        if (!wp) continue;
        targetX = wp.x;
        targetZ = wp.y;
      }

      const dx = targetX - npc.x;
      const dz = targetZ - npc.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.1 && npc.state === 'active' && !(npc.role === 'police' && policePursuing)) {
        npc.waypointIndex = (npc.waypointIndex + 1) % npc.waypoints.length;
        npc.pauseTimer = 1.0 + Math.random() * 2.0;
        continue;
      }

      if (dist > 0.1) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        const targetHeading = Math.atan2(dirX, dirZ);
        const hDiff = Math.atan2(Math.sin(targetHeading - npc.heading), Math.cos(targetHeading - npc.heading));
        npc.heading += hDiff * Math.min(1, dt * 8);

        const next = this.resolveCollisions(npc.x + dirX * moveSpeed * dt, npc.z + dirZ * moveSpeed * dt, 0.38);
        npc.x = next.x;
        npc.z = next.z;
        npc.group.position.set(npc.x, 0, npc.z);
        npc.group.rotation.y = npc.heading;

        npc.walkPhase += dt * moveSpeed * 4.4;
        const swing = Math.sin(npc.walkPhase) * 0.48;
        npc.leftLeg.rotation.x = swing;
        npc.rightLeg.rotation.x = -swing;
        npc.leftArm.rotation.x = -swing * 0.72;
        npc.rightArm.rotation.x = swing * 0.72;
      }
    }
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt;
      p.mesh.rotation.z += dt * 3.0;
      p.mesh.position.y = 0.45 + Math.sin(performance.now() * 0.005) * 0.08;

      const dist = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (dist < 1.8) {
        this.progress.taka += p.amount;
        this.audio.playPickup();
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private raiseWantedLevel(amount: number): void {
    this.wantedLevel = Math.min(4, this.wantedLevel + amount);
    this.wantedTimer = 28 + this.wantedLevel * 9;
    this.audio.playPoliceChirp();
  }

  private updatePoliceSystem(dt: number): void {
    if (this.wantedLevel <= 0) return;

    this.wantedTimer -= dt;
    if (this.wantedTimer <= 0) {
      this.wantedLevel = 0;
      return;
    }

    // All Police Vehicles pursue player when wanted
    for (const policeVan of this.world.vehicles) {
      if (!policeVan.isPolice || this.activeVehicle === policeVan) continue;
      const dx = this.playerX - policeVan.x;
      const dz = this.playerZ - policeVan.z;
      const dist = Math.hypot(dx, dz);

      if (policeVan.sirenMesh) {
        const mat = policeVan.sirenMesh.material as THREE.MeshStandardMaterial;
        const flash = Math.sin(performance.now() * 0.016) > 0;
        mat.color.setHex(flash ? 0x2563eb : 0xef4444);
        mat.emissive.setHex(flash ? 0x3b82f6 : 0xdc2626);
      }

      if (dist > 4.2 && dist < 170) {
        const targetHeading = Math.atan2(dx, dz);
        const diff = Math.atan2(Math.sin(targetHeading - policeVan.heading), Math.cos(targetHeading - policeVan.heading));
        policeVan.heading += diff * Math.min(1, dt * 2.8);
        const chaseSpeed = 9.8 + this.wantedLevel * 1.9;
        const nx = policeVan.x + Math.sin(policeVan.heading) * chaseSpeed * dt;
        const nz = policeVan.z + Math.cos(policeVan.heading) * chaseSpeed * dt;
        const resolved = this.resolveCollisions(nx, nz, 1.55);
        policeVan.x = resolved.x;
        policeVan.z = resolved.z;
        policeVan.group.position.set(policeVan.x, 0, policeVan.z);
        policeVan.group.rotation.y = policeVan.heading;
        policeVan.wheels.forEach((w) => {
          w.rotation.x += (chaseSpeed * dt) / 0.34;
        });
      }

      if (dist < 48) {
        this.audio.playPoliceChirp();
      }
    }

    // Arrest / Bust check
    const playerSpeed = this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 0;
    if (playerSpeed < 8.0 && this.citationCooldown <= 0) {
      let caught = false;
      for (const npc of this.world.npcs) {
        if (npc.role === 'police' && npc.state === 'active') {
          if (Math.hypot(npc.x - this.playerX, npc.z - this.playerZ) < 2.15) {
            caught = true;
            break;
          }
        }
      }
      if (!caught) {
        for (const pv of this.world.vehicles) {
          if (pv.isPolice && this.activeVehicle !== pv) {
            if (Math.hypot(pv.x - this.playerX, pv.z - this.playerZ) < 3.4) {
              caught = true;
              break;
            }
          }
        }
      }

      if (caught) {
        const fine = Math.min(this.progress.taka, 30 * this.wantedLevel);
        this.progress.taka = Math.max(0, this.progress.taka - fine);
        this.progress.health = 100;
        this.wantedLevel = 0;
        this.wantedTimer = 0;
        this.citationCooldown = 6;
        if (this.activeVehicle) this.exitVehicle();
        this.playerX = this.world.policeSpawn.x;
        this.playerZ = this.world.policeSpawn.y;
        this.playerY = 0;
        this.callbacks.onProgressSave({ ...this.progress });
        this.callbacks.onPoliceCitation({
          fineTaka: fine,
          reason: 'Busted by Talshahar Police Thana for disturbing the peace or reckless driving.',
        });
      }
    }
  }

  private resolveCollisions(nx: number, nz: number, radius: number): { x: number; z: number } {
    let x = THREE.MathUtils.clamp(nx, -350, 350);
    let z = THREE.MathUtils.clamp(nz, -350, 350);

    for (const box of this.world.colliders) {
      const closestX = THREE.MathUtils.clamp(x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(z, box.minZ, box.maxZ);
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          const dLeft = Math.abs(x - box.minX);
          const dRight = Math.abs(box.maxX - x);
          const dTop = Math.abs(z - box.minZ);
          const dBot = Math.abs(box.maxZ - z);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) x = box.minX - radius;
          else if (m === dRight) x = box.maxX + radius;
          else if (m === dTop) z = box.minZ - radius;
          else z = box.maxZ + radius;
        }
      }
    }

    for (const wz of this.world.waterZones) {
      const closestX = THREE.MathUtils.clamp(x, wz.minX, wz.maxX);
      const closestZ = THREE.MathUtils.clamp(z, wz.minZ, wz.maxZ);
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          x = wz.minX - radius;
        }
      }
    }

    return { x, z };
  }

  private updateCamera(dt: number): void {
    const isFirstPerson = this.settings.cameraMode === 'first-person';

    if (isFirstPerson) {
      const eyeY = this.activeVehicle ? this.activeVehicle.seatOffset.y + 0.92 : this.playerY + 1.66;
      const eyeX = this.activeVehicle
        ? this.activeVehicle.x + Math.sin(this.activeVehicle.heading) * this.activeVehicle.seatOffset.z
        : this.playerX;
      const eyeZ = this.activeVehicle
        ? this.activeVehicle.z + Math.cos(this.activeVehicle.heading) * this.activeVehicle.seatOffset.z
        : this.playerZ;

      this.camera.position.set(eyeX, eyeY, eyeZ);
      _lookTarget.set(
        eyeX - Math.sin(this.camYaw) * Math.cos(this.camPitch) * 10,
        eyeY - Math.sin(this.camPitch) * 10,
        eyeZ - Math.cos(this.camYaw) * Math.cos(this.camPitch) * 10
      );
      this.camera.lookAt(_lookTarget);
      return;
    }

    const dist = this.activeVehicle
      ? this.activeVehicle.kind === 'bus' || this.activeVehicle.kind === 'truck'
        ? 9.8
        : this.activeVehicle.kind === 'car' || this.activeVehicle.kind === 'police'
        ? 7.8
        : 5.8
      : 5.2;
    const targetY = this.activeVehicle ? 1.55 : this.playerY + 1.48;

    const horizDist = Math.cos(this.camPitch) * dist;
    const vertDist = Math.sin(this.camPitch) * dist;

    _camDesired.set(
      this.playerX + Math.sin(this.camYaw) * horizDist,
      Math.max(0.85, targetY + vertDist),
      this.playerZ + Math.cos(this.camYaw) * horizDist
    );

    const lambda = 10;
    this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, _camDesired.x, lambda, dt);
    this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, _camDesired.y, lambda, dt);
    this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, _camDesired.z, lambda, dt);

    this.camera.position.copy(this.camCurrentPos);
    _lookTarget.set(this.playerX, targetY, this.playerZ);
    this.camera.lookAt(_lookTarget);
  }

  private scanNearbyTargets(): void {
    if (this.activeVehicle) {
      this.nearbyTarget = null;
      return;
    }
    let bestDist = 4.0;
    let best: typeof this.nearbyTarget = null;

    for (const v of this.world.vehicles) {
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        best = { type: 'vehicle', entity: v };
      }
    }

    for (const npc of this.world.npcs) {
      if (npc.state === 'driving' || npc.state === 'knocked') continue;
      const d = Math.hypot(npc.x - this.playerX, npc.z - this.playerZ);
      if (d < Math.min(bestDist, 3.2)) {
        bestDist = d;
        best = { type: 'npc', entity: npc };
      }
    }

    this.nearbyTarget = best;
  }

  private emitHudSnapshot(): void {
    let prompt: NearbyPrompt | null = null;
    if (this.nearbyTarget) {
      if (this.nearbyTarget.type === 'vehicle') {
        const v = this.nearbyTarget.entity;
        prompt = {
          type: 'vehicle',
          id: v.id,
          label: v.driverNpcId ? `Take ${v.label}` : `Drive ${v.label}`,
        };
      } else {
        prompt = {
          type: 'npc',
          id: this.nearbyTarget.entity.id,
          label: `Talk to ${this.nearbyTarget.entity.name}`,
        };
      }
    }

    const hrs = Math.floor(this.timeOfDay);
    const mins = Math.floor((this.timeOfDay - hrs) * 60);
    const ampm = hrs >= 12 ? 'PM' : 'AM';
    const h12 = hrs % 12 === 0 ? 12 : hrs % 12;
    const timeLabel = `${h12}:${mins.toString().padStart(2, '0')} ${ampm}`;

    const speedKmh = this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0;
    const deg = ((THREE.MathUtils.radToDeg(this.camYaw) % 360) + 360) % 360;

    // Collect minimap blips within 130m radar range
    const blips: MinimapBlip[] = [];
    for (const lb of this.world.staticBlips) {
      if (Math.abs(lb.x - this.playerX) < 130 && Math.abs(lb.z - this.playerZ) < 130) {
        blips.push(lb);
      }
    }
    for (const v of this.world.vehicles) {
      if (v === this.activeVehicle) continue;
      if (Math.abs(v.x - this.playerX) < 130 && Math.abs(v.z - this.playerZ) < 130) {
        blips.push({ x: v.x, z: v.z, kind: v.isPolice ? 'police' : 'vehicle' });
      }
    }
    for (const n of this.world.npcs) {
      if (n.role === 'police' && n.state === 'active') {
        if (Math.abs(n.x - this.playerX) < 130 && Math.abs(n.z - this.playerZ) < 130) {
          blips.push({ x: n.x, z: n.z, kind: 'police' });
        }
      }
    }
    for (const p of this.pickups) {
      if (Math.abs(p.x - this.playerX) < 130 && Math.abs(p.z - this.playerZ) < 130) {
        blips.push({ x: p.x, z: p.z, kind: 'pickup' });
      }
    }

    this.callbacks.onHudUpdate({
      zoneName: getZoneName(this.playerX, this.playerZ),
      taka: this.progress.taka,
      health: this.progress.health,
      wantedLevel: this.wantedLevel,
      wantedTimer: Math.ceil(this.wantedTimer),
      cameraMode: this.settings.cameraMode,
      inVehicle: Boolean(this.activeVehicle),
      vehicleLabel: this.activeVehicle?.label ?? '',
      speedKmh,
      timeLabel,
      nearbyPrompt: prompt,
      headingDeg: Math.round(deg),
      playerHeadingRad: this.playerHeading,
      playerX: Math.round(this.playerX),
      playerZ: Math.round(this.playerZ),
      blips,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }

    this.pickupGeo.dispose();
    this.pickupMat.dispose();
    this.audio.dispose();
    this.world?.dispose();
    this.textures?.dispose();
    this.pmremEnvTex?.dispose();
    this.renderer?.dispose();

    if (this.renderer?.domElement && this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
