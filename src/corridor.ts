import * as THREE from 'three';

export interface CorridorOptions {
  canvas: HTMLCanvasElement;
  plates: readonly HTMLCanvasElement[];
  onActive: (index: number) => void;
}

const SPACING = 7;
const FIRST_Z = -4;
const THREAD_COLOUR = 0xc84b31;
const TUBE_SEGMENTS = 600;

/** A blurred dark rectangle: the soft contact shadow a print casts on a wall. */
function softShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');
  ctx.shadowColor = 'rgba(40, 28, 14, 1)';
  ctx.shadowBlur = 38;
  ctx.fillStyle = '#000';
  ctx.fillRect(-1000 + 56, 62, 144, 190);
  ctx.shadowOffsetX = 1000;
  ctx.fillRect(-1000 + 56, 62, 144, 190);
  return new THREE.CanvasTexture(c);
}

/**
 * A spatial gallery: sketch plates hang in fog along a red thread, and the
 * camera rides the thread as the page scrolls.
 */
export class Corridor {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(46, 1, 0.1, 80);
  private readonly curve: THREE.CatmullRomCurve3;
  /** The last plate. Near the end of the ride the camera turns to face it squarely. */
  private readonly endFocus = new THREE.Vector3();
  private readonly meshes: THREE.Group[] = [];
  private readonly plateZ: number[] = [];
  private readonly tube: THREE.Mesh;
  private readonly tubeIndexCount: number;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2(9, 9);
  private readonly smoothPointer = new THREE.Vector2();
  private readonly hoverTargets: THREE.Object3D[] = [];
  /** Invisible stand-ins that never move, so the hover test cannot be thrown off by the hover lift. */
  private readonly hitProxies: THREE.Mesh[] = [];
  private lastMoveAt = 0;
  private prevCurrent = 0;
  private target = 0;
  private current = 0;
  private active = -1;
  private hovered = -1;
  private running = false;
  private raf = 0;
  private last = 0;
  private narrow = false;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(private readonly opts: CorridorOptions) {
    const { canvas, plates } = opts;
    // phones get a lighter renderer: no multisampling and a lower pixel ratio. The plates are flat and
    // textured, so edges stay clean, and the saved fill rate keeps the scroll smooth.
    const phone = window.innerWidth < 1000;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, phone ? 1.25 : 1.5));
    this.renderer.setClearColor(0x000000, 0);
    this.scene.fog = new THREE.FogExp2(0xf1ece2, 0.03);

    const count = plates.length;
    const lastZ = FIRST_Z - (count - 1) * SPACING;
    const waypoints: THREE.Vector3[] = [];
    const startZ = 2.2;
    const narrow = window.innerWidth < 1000;
    // the ride ends well back from the last plate, so it can be seen whole and left standing
    const endZ = lastZ + (narrow ? 4.0 : 7.6);
    const steps = Math.ceil((startZ - endZ) / 3.4);
    // phones: keep the thread, and so the camera, close to the centre line
    const sway = narrow ? 0.16 : 0.95;
    for (let k = 0; k <= steps; k++) {
      const z = startZ + ((endZ - startZ) * k) / steps;
      waypoints.push(new THREE.Vector3(Math.sin(k * 1.05) * sway, 0.1 + Math.sin(k * 0.7) * 0.28, z));
    }
    // the last plate: where the camera will finally settle its gaze
    const lastIndex = count - 1;
    const lastSide = lastIndex % 2 === 0 ? -1 : 1;
    this.endFocus.set(lastSide * (narrow ? 0.95 : 1.95), 0.1 + (lastIndex % 3) * 0.12, lastZ);
    const finalWaypoint = waypoints[waypoints.length - 1];
    if (finalWaypoint) finalWaypoint.x = this.endFocus.x * 0.5;
    this.curve = new THREE.CatmullRomCurve3(waypoints, false, 'catmullrom', 0.5);

    // thread
    const tubeGeo = new THREE.TubeGeometry(this.curve, TUBE_SEGMENTS, 0.009, 6, false);
    const tubeMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(THREAD_COLOUR) } },
      vertexShader: `varying float vDepth;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 uColor;
        varying float vDepth;
        void main() {
          float a = smoothstep(1.2, 6.5, vDepth) * (1.0 - smoothstep(26.0, 44.0, vDepth));
          gl_FragColor = vec4(uColor, a);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.tube = new THREE.Mesh(tubeGeo, tubeMat);
    this.tubeIndexCount = tubeGeo.index?.count ?? 0;
    this.scene.add(this.tube);
    this.disposables.push(tubeGeo, tubeMat);

    // plates
    const plateGeo = new THREE.PlaneGeometry(2.4, 3.2);
    const shadowGeo = new THREE.PlaneGeometry(3.1, 3.9);
    const shadowTex = softShadowTexture();
    this.disposables.push(plateGeo, shadowGeo, shadowTex);
    plates.forEach((source, i) => {
      const tex = new THREE.CanvasTexture(source);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(phone ? 4 : 8, this.renderer.capabilities.getMaxAnisotropy());
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.5, depthWrite: false });
      const plate = new THREE.Mesh(plateGeo, mat);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.set(0.02, -0.16, -0.05);
      const group = new THREE.Group();
      group.add(shadow, plate);
      const side = i % 2 === 0 ? -1 : 1;
      const z = FIRST_Z - i * SPACING;
      group.userData = { side, baseX: side * 2.15, baseY: 0.1 + (i % 3) * 0.12, z, index: i };
      group.position.set(group.userData.baseX as number, group.userData.baseY as number, z);
      group.rotation.y = -side * 0.1;
      this.scene.add(group);
      this.meshes.push(group);
      this.plateZ.push(z);
      const proxy = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({ visible: false }));
      proxy.position.set(group.userData.baseX as number, group.userData.baseY as number, z);
      proxy.rotation.y = -side * 0.1;
      proxy.userData = { index: i };
      this.scene.add(proxy);
      this.hitProxies.push(proxy);
      this.disposables.push(proxy.material as THREE.Material);
      this.hoverTargets.push(proxy);
      this.disposables.push(tex, mat, shadowMat);
    });

    window.addEventListener('pointermove', this.onPointer, { passive: true });
    window.addEventListener('resize', this.resize);
    this.resize();
    this.renderOnce();
  }

  setProgress(p: number): void {
    this.target = Math.min(1, Math.max(0, p));
  }

  setRunning(on: boolean): void {
    if (on === this.running) return;
    this.running = on;
    if (on) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    } else {
      cancelAnimationFrame(this.raf);
    }
  }

  dispose(): void {
    this.setRunning(false);
    window.removeEventListener('pointermove', this.onPointer);
    window.removeEventListener('resize', this.resize);
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
  }

  private readonly onPointer = (e: PointerEvent): void => {
    this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
  };

  private readonly resize = (): void => {
    const w = this.opts.canvas.clientWidth || window.innerWidth;
    const h = this.opts.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.narrow = window.innerWidth < 1000;
    this.camera.fov = this.narrow ? 62 : 46;
    this.camera.updateProjectionMatrix();
    this.meshes.forEach((g) => {
      const side = g.userData.side as number;
      const baseX = side * (this.narrow ? 0.95 : 1.95);
      g.userData.baseX = baseX;
      g.scale.setScalar(this.narrow ? 0.86 : 1.28);
      const proxy = this.hitProxies[this.meshes.indexOf(g)];
      if (proxy) {
        proxy.position.x = baseX;
        proxy.scale.setScalar(g.scale.x);
      }
    });
    this.renderOnce();
  };

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.current += (this.target - this.current) * (1 - Math.exp(-dt * 6.5));
    this.smoothPointer.lerp(this.pointer.x > 5 ? this.smoothPointer : this.pointer, 1 - Math.exp(-dt * 4));
    this.update(now / 1000);
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.tick);
  };

  private renderOnce(): void {
    this.update(performance.now() / 1000);
    this.renderer.render(this.scene, this.camera);
  }

  private update(t: number): void {
    const p = this.current;
    const at = this.curve.getPointAt(p);
    const ahead = this.curve.getPointAt(Math.min(1, p + 0.035));
    // ride just above the thread so it trails ahead as a fine line, not a wedge
    this.camera.position.set(at.x, at.y + 0.55, at.z);
    // over the last stretch the gaze eases from "down the thread" to "the last plate, head on"
    const k = Math.min(1, Math.max(0, (p - 0.6) / 0.3));
    const e = k * k * (3 - 2 * k);
    this.camera.lookAt(
      THREE.MathUtils.lerp(ahead.x * 0.6, this.endFocus.x, e),
      THREE.MathUtils.lerp(ahead.y + 0.45, this.endFocus.y + 0.1, e),
      THREE.MathUtils.lerp(ahead.z, this.endFocus.z, e),
    );
    this.camera.translateX(this.smoothPointer.x * 0.5);
    this.camera.translateY(this.smoothPointer.y * 0.28);
    this.camera.rotateY(-this.smoothPointer.x * 0.05);
    this.camera.rotateX(this.smoothPointer.y * 0.03);

    // draw the thread only ahead of the camera, so it trails away from the viewer
    const startSeg = Math.min(TUBE_SEGMENTS - 1, Math.floor(Math.min(1, p + 0.008) * TUBE_SEGMENTS));
    const startIndex = startSeg * 36;
    this.tube.geometry.setDrawRange(startIndex, Math.max(0, this.tubeIndexCount - startIndex));

    // hover, but only while the camera is at rest: a plate sliding under a resting pointer would
    // otherwise flicker in and out of hover, and look like a shake
    const now = performance.now();
    if (Math.abs(p - this.prevCurrent) > 0.00012) this.lastMoveAt = now;
    this.prevCurrent = p;
    if (now - this.lastMoveAt > 220) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObjects(this.hoverTargets, false)[0];
      this.hovered = hit ? (hit.object.userData.index as number) : -1;
    } else {
      this.hovered = -1;
    }

    let nearest = 0;
    let best = Infinity;
    this.meshes.forEach((g, i) => {
      const lift = i === this.hovered ? 1 : 0;
      const k = (g.userData.lift as number | undefined) ?? 0;
      const nk = k + (lift - k) * 0.12;
      g.userData.lift = nk;
      const side = g.userData.side as number;
      g.position.x = (g.userData.baseX as number) - side * nk * 0.25;
      g.position.y = (g.userData.baseY as number) + Math.sin(t * 0.6 + i) * 0.05;
      g.position.z = (g.userData.z as number) + nk * 0.5;
      g.rotation.y = -side * (0.1 - nk * 0.05) + this.smoothPointer.x * 0.04;
      const d = Math.abs(at.z - ((g.userData.z as number) + 4.6));
      if (d < best) {
        best = d;
        nearest = i;
      }
    });
    if (nearest !== this.active) {
      this.active = nearest;
      this.opts.onActive(nearest);
    }
  }
}
