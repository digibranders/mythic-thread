import * as THREE from 'three';
import gsap from 'gsap';
import { printLayer, type Artwork } from './art';
import { drawGarment, GARMENT_SIZE, type GarmentState } from './garment';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uTilt;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.01) discard;
  float g = hash(floor(vUv * 820.0));
  c.rgb *= 0.965 + g * 0.07;
  float light = (vUv.x - 0.5) * uTilt.x * 0.22 + (0.5 - vUv.y) * uTilt.y * 0.12;
  c.rgb *= 1.0 + light;
  gl_FragColor = vec4(c.rgb, c.a);
  #include <colorspace_fragment>
}`;

/** The "wear" stage: a cloth-like garment, the sketch it came from, and a stitched thread between them. */
const STAGE_Z = 10.8;

export class ShirtStage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  private readonly cloth: THREE.Group = new THREE.Group();
  private readonly material: THREE.ShaderMaterial;
  private readonly garmentCanvas = document.createElement('canvas');
  private garmentTexture: THREE.CanvasTexture;
  private readonly plateMat: THREE.MeshBasicMaterial;
  private readonly plateGroup = new THREE.Group();
  private readonly thread: THREE.Line;
  private readonly spin = { v: 0 };
  private readonly threadDraw = { n: 0 };
  private tilt = new THREE.Vector2();
  private tiltTarget = new THREE.Vector2();
  private running = false;
  private raf = 0;
  private narrow = false;
  private requestId = 0;
  private readonly threadPoints: THREE.Vector3[];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly hit: HTMLElement,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setClearColor(0x000000, 0);
    this.camera.position.set(0, 0.1, STAGE_Z);

    this.garmentCanvas.width = GARMENT_SIZE;
    this.garmentCanvas.height = GARMENT_SIZE;
    this.garmentTexture = new THREE.CanvasTexture(this.garmentCanvas);
    this.garmentTexture.colorSpace = THREE.SRGBColorSpace;
    this.garmentTexture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.garmentTexture },
        uTilt: { value: this.tilt },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
    });
    const geo = new THREE.PlaneGeometry(5, 5);
    this.cloth.add(new THREE.Mesh(geo, this.material));
    this.scene.add(this.cloth);

    // sketch plate, hung behind and to the left of the garment
    const plateGeo = new THREE.PlaneGeometry(1.35, 1.8);
    const frameGeo = new THREE.PlaneGeometry(1.47, 1.92);
    this.plateMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const frame = new THREE.Mesh(frameGeo, new THREE.MeshBasicMaterial({ color: 0xfaf8f5 }));
    frame.position.z = -0.03;
    this.plateGroup.add(frame, new THREE.Mesh(plateGeo, this.plateMat));
    this.plateGroup.position.set(-2.4, 0.45, -0.6);
    this.plateGroup.rotation.y = 0.32;
    this.scene.add(this.plateGroup);

    // the stitched thread, from the plate's edge to the print on the chest
    this.threadPoints = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.72, 0.9, -0.5),
      new THREE.Vector3(-1.15, 1.6, 0.2),
      new THREE.Vector3(-0.5, 1.4, 0.3),
      new THREE.Vector3(-0.2, 0.55, 0.12),
    ]).getPoints(80);
    const tGeo = new THREE.BufferGeometry().setFromPoints(this.threadPoints);
    const tMat = new THREE.LineDashedMaterial({ color: 0xc84b31, dashSize: 0.1, gapSize: 0.07 });
    this.thread = new THREE.Line(tGeo, tMat);
    this.thread.computeLineDistances();
    this.scene.add(this.thread);

    this.hit.addEventListener('pointermove', this.onMove);
    this.hit.addEventListener('pointerleave', this.onLeave);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  /** Redraw the garment and plate for a new selection. */
  async setState(state: GarmentState, artwork: Artwork, plate: HTMLCanvasElement, animate = true): Promise<void> {
    const id = ++this.requestId;
    const art = await printLayer(artwork, { ink: state.swatch.print, accent: state.swatch.accent });
    if (id !== this.requestId) return;
    drawGarment(this.garmentCanvas, state, art);
    this.garmentTexture.needsUpdate = true;

    const tex = new THREE.CanvasTexture(plate);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const old = this.plateMat.map;
    this.plateMat.map = tex;
    this.plateMat.needsUpdate = true;
    old?.dispose();

    if (animate) {
      gsap.fromTo(this.spin, { v: -1.1 }, { v: 0, duration: 1.1, ease: 'expo.out', overwrite: true });
      gsap.fromTo(this.cloth.scale, { x: 0.92, y: 0.92 }, { x: 1, y: 1, duration: 0.9, ease: 'expo.out', overwrite: true });
      this.threadDraw.n = 0;
      gsap.to(this.threadDraw, {
        n: this.threadPoints.length,
        duration: 1.1,
        ease: 'power2.inOut',
        overwrite: true,
        onUpdate: () => this.thread.geometry.setDrawRange(0, Math.max(2, Math.round(this.threadDraw.n))),
      });
    } else {
      this.thread.geometry.setDrawRange(0, this.threadPoints.length);
    }
    this.renderOnce();
  }

  setRunning(on: boolean): void {
    if (on === this.running) return;
    this.running = on;
    if (on) this.raf = requestAnimationFrame(this.tick);
    else cancelAnimationFrame(this.raf);
  }

  dispose(): void {
    this.setRunning(false);
    this.hit.removeEventListener('pointermove', this.onMove);
    this.hit.removeEventListener('pointerleave', this.onLeave);
    window.removeEventListener('resize', this.resize);
    this.renderer.dispose();
  }

  private readonly onMove = (e: PointerEvent): void => {
    const r = this.hit.getBoundingClientRect();
    this.tiltTarget.set(((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2);
  };

  private readonly onLeave = (): void => {
    this.tiltTarget.set(0, 0);
  };

  private readonly resize = (): void => {
    const w = this.canvas.clientWidth || 600;
    const h = this.canvas.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.narrow = this.camera.aspect < 0.95;
    // keep the garment fully in frame on tall screens
    this.camera.position.z = this.narrow ? STAGE_Z / Math.min(1, this.camera.aspect * 1.05) : STAGE_Z;
    this.cloth.position.x = this.narrow ? 0 : 0.55;
    this.plateGroup.visible = !this.narrow;
    this.thread.visible = !this.narrow;
    this.camera.updateProjectionMatrix();
    this.renderOnce();
  };

  private readonly tick = (): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    this.tilt.lerp(this.tiltTarget, 0.07);
    this.draw();
  };

  private renderOnce(): void {
    this.draw();
  }

  private draw(): void {
    // the garment holds still; only a slight turn follows the pointer
    this.cloth.rotation.y = this.tilt.x * 0.18 + this.spin.v;
    this.cloth.rotation.x = this.tilt.y * 0.05;
    this.plateGroup.rotation.y = 0.32 + this.tilt.x * 0.05;
    this.renderer.render(this.scene, this.camera);
  }
}
