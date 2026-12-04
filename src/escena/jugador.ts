import * as THREE from 'three';
import type { Caja, Usable } from './bomba';

const OJOS = 1.6;
const RADIO = 0.3;
const VELOCIDAD = 2.1;
const ALCANCE = 2.1;
const SENSIBILIDAD_BASE = 0.0022;

/**
 * Primera persona para computador: mirar con el mouse (pointer lock), caminar
 * con WASD o las flechas, y usar lo que se tiene enfrente con E o clic.
 */
export class Jugador {
  readonly camara: THREE.PerspectiveCamera;
  private yaw = 0;
  private pitch = 0;
  private teclas = new Set<string>();
  private rayo = new THREE.Raycaster();
  private apuntado: Usable | null = null;
  private paso = 0;
  private reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  /** Cuando es false (menú, diálogo), no se mueve ni mira. */
  activo = false;
  /** El objeto de la tarea actual: si está en la mira, gana aunque haya algo delante. */
  prioridad: string | null = null;
  /** Multiplicador de la sensibilidad del mouse (opciones). */
  sensibilidad = 1;
  /** Se llama en cada pisada, para el sonido de los pasos. */
  alPisar?: () => void;

  constructor(
    private readonly lienzo: HTMLCanvasElement,
    private readonly choques: Caja[],
    private readonly usables: THREE.Object3D[],
    private readonly alApuntar: (u: Usable | null) => void,
  ) {
    this.camara = new THREE.PerspectiveCamera(70, 16 / 9, 0.15, 60);
    this.camara.position.set(1.2, OJOS, 1.8);
    this.camara.rotation.order = 'YXZ';
    this.rayo.far = ALCANCE;
    this.escuchar();
  }

  private escuchar(): void {
    window.addEventListener('keydown', (e) => {
      if (!this.activo) return;
      this.teclas.add(e.code);
      if (e.code === 'KeyE') this.usar();
    });
    window.addEventListener('keyup', (e) => this.teclas.delete(e.code));
    window.addEventListener('blur', () => this.teclas.clear());

    // PC: el clic captura el mouse; con el mouse capturado, el clic usa.
    this.lienzo.addEventListener('mousedown', () => {
      if (!this.activo) return;
      if (document.pointerLockElement === this.lienzo) this.usar();
      else void this.lienzo.requestPointerLock?.();
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.activo || document.pointerLockElement !== this.lienzo) return;
      const k = SENSIBILIDAD_BASE * this.sensibilidad;
      this.girar(e.movementX * k, e.movementY * k);
    });
  }

  private girar(dx: number, dy: number): void {
    this.yaw -= dx;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy));
  }

  private usar(): void {
    this.apuntado?.usar();
  }

  private choca(x: number, z: number): boolean {
    return this.choques.some((c) => x + RADIO > c.minX && x - RADIO < c.maxX && z + RADIO > c.minZ && z - RADIO < c.maxZ);
  }

  actualizar(dt: number): void {
    const cam = this.camara;
    cam.rotation.set(this.pitch, this.yaw, 0);
    if (!this.activo) return;

    // Dirección deseada en el plano del piso.
    let adelante = 0;
    let lado = 0;
    const k = this.teclas;
    if (k.has('KeyW') || k.has('ArrowUp')) adelante += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) adelante -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) lado += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) lado -= 1;
    const largo = Math.hypot(adelante, lado);
    if (largo > 0) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      const vx = ((-sin * adelante + cos * lado) / largo) * VELOCIDAD * dt;
      const vz = ((-cos * adelante - sin * lado) / largo) * VELOCIDAD * dt;
      // Se resuelve por eje para poder deslizarse pegado a una pared.
      if (!this.choca(cam.position.x + vx, cam.position.z)) cam.position.x += vx;
      if (!this.choca(cam.position.x, cam.position.z + vz)) cam.position.z += vz;
      const antes = Math.sin(this.paso);
      this.paso += dt * 9;
      if (Math.sign(antes) !== Math.sign(Math.sin(this.paso))) this.alPisar?.();
    }
    // Balanceo suave de la cabeza al caminar.
    cam.position.y = OJOS + (this.reducido ? 0 : Math.sin(this.paso) * 0.025 * (largo > 0 ? 1 : 0));

    // Qué hay enfrente, al centro de la mira.
    this.rayo.setFromCamera(new THREE.Vector2(0, 0), cam);
    // Lo que pide la tarea tiene prioridad: así la reja no tapa a quien está detrás de ella.
    let u: Usable | null = null;
    for (const golpe of this.rayo.intersectObjects(this.usables, true)) {
      let encontrado: Usable | null = null;
      for (let o: THREE.Object3D | null = golpe.object; o; o = o.parent) {
        if (o.userData['usable']) {
          encontrado = o.userData['usable'] as Usable;
          break;
        }
      }
      if (!encontrado) continue;
      if (!u) u = encontrado;
      if (encontrado.id === this.prioridad) {
        u = encontrado;
        break;
      }
    }
    if (u !== this.apuntado) {
      this.apuntado = u;
      this.alApuntar(u);
    }
  }

  /** Mira hacia un punto (para el arranque y para escenas guiadas). */
  mirarA(x: number, y: number, z: number): void {
    const p = this.camara.position;
    this.yaw = Math.atan2(-(x - p.x), -(z - p.z));
    this.pitch = Math.atan2(y - p.y, Math.hypot(x - p.x, z - p.z));
  }
}
