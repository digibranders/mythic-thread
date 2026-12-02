import * as THREE from 'three';

export interface CorridorOptions {
  canvas: HTMLCanvasElement;
  plates: readonly HTMLCanvasElement[];
  onActive: (index: number) => void;
}

const SPACING = 7;
const FIRST_Z = -4;
const THREAD_COLOUR = 0x8d2a1a;
const TUBE_SEGMENTS = 600;

/**
 * A spatial gallery: sketch plates hang in fog along a red thread, and the
 * camera rides the thread as the page scrolls.
 */
export class Corridor {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(46, 1, 0.1, 80);
  private readonly curve: THREE.CatmullRomCurve3;
  private readonly meshes: THREE.Group[] = [];
  private readonly plateZ: number[] = [];
  private readonly tube: THREE.Mesh;
  private readonly tubeIndexCount: number;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2(9, 9);
  private readonly smoothPointer = new THREE.Vector2();
  private readonly hoverTargets: THREE.Object3D[] = [];
  private target = 0;
  private current = 0;
  private active = -1;
  private hovered = -1;
  private running = false;
  private raf = 0;
  private last = 0;
  private narrow = false;
  private viewW = 1;
  private viewH = 1;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(private readonly opts: CorridorOptions) {
    const { canvas, plates } = opts;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setClearColor(0x000000, 0);
    this.scene.fog = new THREE.FogExp2(0xe0d7c3, 0.03);

    const count = plates.length;
    const lastZ = FIRST_Z - (count - 1) * SPACING;
    const waypoints: THREE.Vector3[] = [];
    const startZ = 2.2;
    const endZ = lastZ + 2.4;
    const steps = Math.ceil((startZ - endZ) / 3.4);
    // phones: keep the thread, and so the camera, close to the centre line
    const sway = window.innerWidth < 1000 ? 0.16 : 0.95;
    for (let k = 0; k <= steps; k++) {
      const z = startZ + ((endZ - startZ) * k) / steps;
      waypoints.push(new THREE.Vector3(Math.sin(k * 1.05) * sway, 0.1 + Math.sin(k * 0.7) * 0.28, z));
    }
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
    const frameGeo = new THREE.PlaneGeometry(2.45, 3.25);
    this.disposables.push(plateGeo, frameGeo);
    plates.forEach((source, i) => {
      const tex = new THREE.CanvasTexture(source);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const frameMat = new THREE.MeshBasicMaterial({ color: 0x2a1d10, transparent: true, opacity: 0.22 });
      const plate = new THREE.Mesh(plateGeo, mat);
      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.set(0.1, -0.12, -0.06);
      const group = new THREE.Group();
      group.add(frame, plate);
      const side = i % 2 === 0 ? -1 : 1;
      const z = FIRST_Z - i * SPACING;
      group.userData = { side, baseX: side * 2.15, baseY: 0.1 + (i % 3) * 0.12, z, index: i };
      group.position.set(group.userData.baseX as number, group.userData.baseY as number, z);
      group.rotation.y = -side * 0.34;
      this.scene.add(group);
      this.meshes.push(group);
      this.plateZ.push(z);
      this.hoverTargets.push(plate);
      plate.userData = { index: i };
      this.disposables.push(tex, mat, frameMat);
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
    this.viewW = w;
    this.viewH = h;
    this.applyView(0);
    this.meshes.forEach((g) => {
      const side = g.userData.side as number;
      const baseX = side * (this.narrow ? 0.95 : 2.05);
      g.userData.baseX = baseX;
      g.scale.setScalar(this.narrow ? 0.66 : 0.74);
    });
    this.renderOnce();
  };

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.current += (this.target - this.current) * (1 - Math.exp(-dt * 5));
    this.smoothPointer.lerp(this.pointer.x > 5 ? this.smoothPointer : this.pointer, 1 - Math.exp(-dt * 4));
    this.update(now / 1000);
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.tick);
  };

  private renderOnce(): void {
    this.update(performance.now() / 1000);
    this.renderer.render(this.scene, this.camera);
  }

  /** The first print hangs right of centre beside the headline, then drifts to centre as the gallery begins. */
  private applyView(p: number): void {
    const settle = Math.min(1, p / 0.07);
    // desktop: the print hangs right of the headline. phone: it hangs centred above it.
    const x = this.narrow ? -this.viewW * 0.42 * (1 - settle) : -this.viewW * 0.43 * (1 - settle);
    const y = this.narrow ? this.viewH * 0.3 * (1 - settle) : 0;
    this.camera.setViewOffset(this.viewW, this.viewH, x, y, this.viewW, this.viewH);
    this.camera.updateProjectionMatrix();
  }

  private update(t: number): void {
    const p = this.current;
    this.applyView(p);
    const at = this.curve.getPointAt(p);
    const ahead = this.curve.getPointAt(Math.min(1, p + 0.035));
    // ride just above the thread so it trails ahead as a fine line, not a wedge
    this.camera.position.set(at.x, at.y + 0.55, at.z);
    this.camera.lookAt(ahead.x * 0.6, ahead.y + 0.45, ahead.z);
    this.camera.translateX(this.smoothPointer.x * 0.5);
    this.camera.translateY(this.smoothPointer.y * 0.28);
    this.camera.rotateY(-this.smoothPointer.x * 0.05);
    this.camera.rotateX(this.smoothPointer.y * 0.03);

    // draw the thread only ahead of the camera, so it trails away from the viewer
    const startSeg = Math.min(TUBE_SEGMENTS - 1, Math.floor(Math.min(1, p + 0.008) * TUBE_SEGMENTS));
    const startIndex = startSeg * 36;
    this.tube.geometry.setDrawRange(startIndex, Math.max(0, this.tubeIndexCount - startIndex));

    // hover
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.hoverTargets, false)[0];
    this.hovered = hit ? (hit.object.userData.index as number) : -1;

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
      g.rotation.y = -side * (0.34 - nk * 0.16) + this.smoothPointer.x * 0.06;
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
