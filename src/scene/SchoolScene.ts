import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  OVERVIEW_CAMERA,
  SCHOOL_LOCATIONS,
  SchoolLocation,
} from '../data/locations';
import { buildCampus, CampusBuildResult } from './buildCampus';
import { createMaterialPalette, MaterialPalette } from './materials';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorNightSky = new THREE.Color(0x0b152c);
const _colorDawnSky = new THREE.Color(0xfba979);
const _colorDaySky = new THREE.Color(0x8fd3f4);
const _colorDuskSky = new THREE.Color(0xf97316);
const _colorSunDay = new THREE.Color(0xfff5db);
const _colorSunSunset = new THREE.Color(0xff9248);
const _colorMoon = new THREE.Color(0x93c5fd);
const _colorHemiDaySky = new THREE.Color(0xb8e4ff);
const _colorHemiDayGround = new THREE.Color(0x65a30d);
const _colorHemiNightSky = new THREE.Color(0x1e293b);
const _colorHemiNightGround = new THREE.Color(0x0f172a);

export interface SchoolSceneCallbacks {
  onSelectLocation: (loc: SchoolLocation | null) => void;
  onHoverLocation: (id: string | null) => void;
  onContextLost: (lost: boolean) => void;
}

export class SchoolScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private palette: MaterialPalette;
  private campus: CampusBuildResult;
  private envRT: THREE.WebGLRenderTarget;

  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private cameraFlying = false;
  private desiredCamPos = new THREE.Vector3(...OVERVIEW_CAMERA.position);
  private desiredTarget = new THREE.Vector3(...OVERVIEW_CAMERA.target);

  private timeOfDay = 10.5;
  private autoRotate = false;
  private labelElements = new Map<string, HTMLElement>();
  private locationMap = new Map<string, SchoolLocation>();
  private callbacks: SchoolSceneCallbacks;

  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private lastHoverRaycast = 0;

  constructor(container: HTMLElement, callbacks: SchoolSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    SCHOOL_LOCATIONS.forEach((loc) => this.locationMap.set(loc.id, loc));

    // Software WebGL detection (never user-agent)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8fd3f4);
    this.fog = new THREE.FogExp2(0x8fd3f4, 0.0026);
    this.scene.fog = this.fog;

    // Studio procedural Environment Map via PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 480);
    this.camera.position.set(...OVERVIEW_CAMERA.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 148;
    this.controls.minPolarAngle = 0.1;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.target.set(...OVERVIEW_CAMERA.target);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      // Yield immediately to user gesture
      this.cameraFlying = false;
    });

    // 3-point outdoor warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xb8e4ff, 0x65a30d, 0.72);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5db, 1.85);
    this.sunLight.position.set(45, 70, 50);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.camera.left = -75;
    this.sunLight.shadow.camera.right = 75;
    this.sunLight.shadow.camera.top = 75;
    this.sunLight.shadow.camera.bottom = -75;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0xa5d8ff, 0.42);
    this.fillLight.position.set(-50, 35, -45);
    this.scene.add(this.fillLight);

    // Build Low-Poly Campus
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.palette = createMaterialPalette(maxAniso, this.isSoftwareGl);
    this.campus = buildCampus(this.palette);
    this.scene.add(this.campus.root);

    // Pre-warm shaders on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Apply initial daytime lighting
    this.applyTimeLighting();

    // Event listeners
    this.onResizeBound = () => this.handleResize();
    this.onPointerDownBound = (e) => {
      this.pointerDownPos.x = e.clientX;
      this.pointerDownPos.y = e.clientY;
    };
    this.onPointerUpBound = (e) => this.handlePointerUp(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    this.onContextRestoredBound = () => {
      this.callbacks.onContextLost(false);
    };

    window.addEventListener('resize', this.onResizeBound);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDownBound);
    canvas.addEventListener('pointerup', this.onPointerUpBound);
    canvas.addEventListener('pointermove', this.onPointerMoveBound);
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.startLoop();
  }

  public setLabelMap(map: Map<string, HTMLElement>) {
    this.labelElements = map;
  }

  public registerLabelElement(id: string, el: HTMLElement | null) {
    if (el) {
      this.labelElements.set(id, el);
    } else {
      this.labelElements.delete(id);
    }
  }

  public setTimeOfDay(hour: number) {
    this.timeOfDay = Math.max(0, Math.min(24, hour));
    this.applyTimeLighting();
  }

  public setAutoRotate(enabled: boolean) {
    this.autoRotate = enabled;
    this.controls.autoRotate = !this.isSoftwareGl && enabled;
    this.controls.autoRotateSpeed = 0.85;
  }

  public flyToLocation(location: SchoolLocation) {
    this.desiredCamPos.set(...location.cameraPosition);
    this.desiredTarget.set(...location.cameraTarget);
    this.cameraFlying = true;
  }

  public resetOverview() {
    this.desiredCamPos.set(...OVERVIEW_CAMERA.position);
    this.desiredTarget.set(...OVERVIEW_CAMERA.target);
    this.cameraFlying = true;
  }

  private applyTimeLighting() {
    const h = this.timeOfDay;
    // Solar elevation: peaks at 12:00 (1.0), crosses horizon at 6:00 and 18:00 (0.0)
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const sunY = Math.sin(sunAngle);
    const sunX = -Math.cos(sunAngle) * 115;
    const sunZ = 48;

    this.campus.sunMesh.position.set(sunX, sunY * 105, sunZ);
    this.campus.sunMesh.visible = sunY > -0.08;

    // Moon opposite to sun
    const moonY = -sunY;
    this.campus.moonMesh.position.set(-sunX * 0.9, moonY * 95, -42);
    this.campus.moonMesh.visible = moonY > -0.05;

    // Key directional light follows sun in daytime, moon at night
    if (sunY > 0.02) {
      this.sunLight.position.set(
        sunX * 0.65,
        Math.max(18, sunY * 85),
        46
      );
    } else {
      this.sunLight.position.set(
        -sunX * 0.5,
        Math.max(22, moonY * 72),
        -32
      );
    }

    // Smooth day/night factor: 0 = full night, 1 = full day
    const dayFactor = THREE.MathUtils.smoothstep(sunY, -0.18, 0.25);
    const goldenFactor = Math.exp(-Math.pow((sunY - 0.06) / 0.14, 2));
    const nightFactor = 1 - dayFactor;

    // Sky & Fog color interpolation
    if (h < 12) {
      _colorA.copy(_colorNightSky).lerp(_colorDawnSky, goldenFactor * 0.85);
    } else {
      _colorA.copy(_colorNightSky).lerp(_colorDuskSky, goldenFactor * 0.85);
    }
    _colorB.copy(_colorA).lerp(_colorDaySky, dayFactor);
    (this.scene.background as THREE.Color).copy(_colorB);
    this.fog.color.copy(_colorB);
    this.fog.density = THREE.MathUtils.lerp(0.0036, 0.0022, dayFactor);

    // Sun / Moon directional light color & intensity
    _colorA.copy(_colorMoon).lerp(_colorSunSunset, goldenFactor);
    _colorA.lerp(_colorSunDay, Math.max(0, dayFactor - goldenFactor * 0.4));
    this.sunLight.color.copy(_colorA);
    this.sunLight.intensity = THREE.MathUtils.lerp(0.45, 1.9, dayFactor);

    // Hemisphere fill light
    this.hemiLight.color.copy(_colorHemiNightSky).lerp(_colorHemiDaySky, dayFactor);
    this.hemiLight.groundColor
      .copy(_colorHemiNightGround)
      .lerp(_colorHemiDayGround, dayFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.38, 0.78, dayFactor);
    this.fillLight.intensity = THREE.MathUtils.lerp(0.18, 0.45, dayFactor);

    // Stars visibility
    this.campus.starsMat.opacity = Math.max(0, (nightFactor - 0.25) / 0.75) * 0.92;
    this.campus.starsInstanced.visible = this.campus.starsMat.opacity > 0.02;

    // Night Illumination: building windows, warm corridor lights, streetlamp bulbs, point lights
    const lampGlow = THREE.MathUtils.smoothstep(nightFactor, 0.25, 0.75);
    this.palette.windowDayNightMat.emissiveIntensity = 0.05 + lampGlow * 1.45;
    this.palette.warmInteriorMat.emissiveIntensity = lampGlow * 1.1;
    this.palette.lampBulbMat.emissiveIntensity = 0.06 + lampGlow * 2.2;

    this.campus.nightPointLights.forEach((pt, idx) => {
      // Dome & front gate slightly brighter
      const mult = idx <= 1 ? 18 : 11;
      pt.intensity = lampGlow * mult;
    });

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.95, 1.1, dayFactor);
  }

  private handleResize() {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private pickLocationAt(clientX: number, clientY: number): SchoolLocation | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.campus.interactables, true);
    for (const hit of hits) {
      const id = hit.object.userData?.locationId as string | undefined;
      if (id && this.locationMap.has(id)) {
        return this.locationMap.get(id)!;
      }
    }
    return null;
  }

  private handlePointerUp(e: PointerEvent) {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 25) return; // Ignore camera orbit drags

    const loc = this.pickLocationAt(e.clientX, e.clientY);
    if (loc) {
      this.flyToLocation(loc);
      this.callbacks.onSelectLocation(loc);
    }
  }

  private handlePointerMove(e: PointerEvent) {
    const now = performance.now();
    if (now - this.lastHoverRaycast < 65) return;
    this.lastHoverRaycast = now;

    const loc = this.pickLocationAt(e.clientX, e.clientY);
    this.renderer.domElement.style.cursor = loc ? 'pointer' : 'grab';
    this.callbacks.onHoverLocation(loc ? loc.id : null);
  }

  private updateFloatingLabels() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    for (const loc of SCHOOL_LOCATIONS) {
      const el = this.labelElements.get(loc.id);
      if (!el) continue;

      _vec3A.set(
        loc.position[0],
        loc.position[1] + loc.labelOffsetY,
        loc.position[2]
      );
      _vec3A.project(this.camera);

      const inFront = _vec3A.z < 1 && _vec3A.z > -1;
      const sx = (_vec3A.x * 0.5 + 0.5) * width;
      const sy = (-_vec3A.y * 0.5 + 0.5) * height;
      const inBounds = sx > -80 && sx < width + 80 && sy > -40 && sy < height + 40;

      if (!inFront || !inBounds) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      } else {
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }
  }

  private animateStep(delta: number, elapsed: number) {
    // 1. Smooth exponential damping for camera flights
    if (this.cameraFlying) {
      const lambda = 5.5;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.desiredCamPos.x,
        lambda,
        delta
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.desiredCamPos.y,
        lambda,
        delta
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.desiredCamPos.z,
        lambda,
        delta
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.desiredTarget.x,
        lambda,
        delta
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.desiredTarget.y,
        lambda,
        delta
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.desiredTarget.z,
        lambda,
        delta
      );

      _vec3A.copy(this.camera.position).sub(this.desiredCamPos);
      _vec3B.copy(this.controls.target).sub(this.desiredTarget);
      if (_vec3A.lengthSq() < 0.04 && _vec3B.lengthSq() < 0.02) {
        this.camera.position.copy(this.desiredCamPos);
        this.controls.target.copy(this.desiredTarget);
        this.cameraFlying = false;
      }
    }

    this.controls.update();

    // 2. Gentle waving Thai flag
    const posAttr = this.campus.flagMesh.geometry.attributes.position;
    const base = this.campus.flagBasePositions;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      // Pin left edge near pole (bx = -1.6)
      const factor = (bx + 1.6) / 3.2;
      const wave =
        Math.sin(elapsed * 4.2 - bx * 2.1 + by * 0.6) * 0.16 * factor;
      posAttr.setZ(i, wave);
    }
    posAttr.needsUpdate = true;

    // 3. Gently drifting clouds
    this.campus.clouds.forEach((cloud, idx) => {
      cloud.position.x += delta * (0.45 + idx * 0.08);
      if (cloud.position.x > 115) cloud.position.x = -115;
    });

    // 4. Cars gently cruising along Main Road
    this.campus.movingCars.forEach((car) => {
      car.group.position.x += car.dir * car.speed * delta;
      if (car.dir === 1 && car.group.position.x > 110) {
        car.group.position.x = -110;
      } else if (car.dir === -1 && car.group.position.x < -110) {
        car.group.position.x = 110;
      }
    });

    // 5. Project 3D building positions to floating Thai labels
    this.updateFloatingLabels();
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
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

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const delta = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.getElapsedTime();

      this.animateStep(delta, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      tick();
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    canvas.removeEventListener('pointerup', this.onPointerUpBound);
    canvas.removeEventListener('pointermove', this.onPointerMoveBound);
    canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.controls.dispose();
    this.campus.dispose();
    this.palette.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
