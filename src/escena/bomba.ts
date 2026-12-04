import * as THREE from 'three';
import { escalar } from '../tiempo';
import { camion, sedan, viejo } from './vehiculos';
import { avisoLacteos, asfalto, cara, concreto, letrero, madera, nevera, noche, pared, piso, reja, RelojPared, techo } from './texturas';

/** Caja de choque en el plano del piso (x, z). */
export interface Caja {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Lo que se puede usar con E o con clic. */
export interface Usable {
  id: string;
  nombre: string;
  usar: () => void;
}

/*
 * Plano de La 80 (metros). El piso de la tienda va de x -4 a 4 y de z -3.5 a 3.5.
 * La reja está al frente (z = 3.5, x de -1.5 a 1.5) y mira hacia los surtidores
 * y la carretera (z mayor). La bodega queda detrás, a la derecha.
 */
const ALTO = 3;
const G = 0.2; // grueso de las paredes
const PARADA = new THREE.Vector3(1.2, 0, 10.6); // donde se parquean los carros
const VIA_Z = 17.6;

const lambert = (map: THREE.Texture | null, color = 0xffffff) => new THREE.MeshLambertMaterial({ map, color });
/** Caja partida en pedazos de un metro, para que ningún polígono sea enorme. */
const seg = (n: number) => Math.max(1, Math.min(24, Math.ceil(n)));
const caja = (w: number, h: number, d: number, mat: THREE.Material | THREE.Material[]) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)), mat);
const plano = (w: number, h: number, mat: THREE.Material) => new THREE.Mesh(new THREE.PlaneGeometry(w, h, seg(w / 2), seg(h / 2)), mat);
const esperar = (ms: number) => new Promise<void>((ok) => window.setTimeout(ok, escalar(ms)));
const suave = (t: number) => t * t * (3 - 2 * t);

/** Anima un valor de 0 a 1 en `ms` milisegundos. */
function animar(duracion: number, paso: (t: number) => void): Promise<void> {
  const ms = escalar(duracion);
  return new Promise((ok) => {
    const t0 = performance.now();
    const f = (ahora: number) => {
      const t = Math.min(1, (ahora - t0) / ms);
      paso(t);
      if (t < 1) requestAnimationFrame(f);
      else ok();
    };
    requestAnimationFrame(f);
  });
}

interface Persona {
  grupo: THREE.Group;
  cabeza: THREE.Mesh;
}

interface Aspecto {
  piel: string;
  camisa: number;
  pantalon: number;
  pelo: number;
  alto?: number;
  rara?: boolean;
  peinado?: 'corto' | 'largo' | 'gorra';
  falda?: number;
  medias?: number;
  zapatos?: number;
}

/** Una persona de pocos polígonos: piernas, torso, brazos a los lados, manos y cabeza con cara. */
function persona(o: Aspecto): Persona {
  const g = new THREE.Group();
  const s = o.alto ?? 1;
  const piel = lambert(null, new THREE.Color(o.piel).getHex());
  const pelo = lambert(null, o.pelo);
  const ropa = lambert(null, o.camisa);
  const pieza = (w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x: number, y: number, z = 0) => {
    const m = caja(w * s, h * s, d * s, mat);
    m.position.set(x * s, y * s, z * s);
    g.add(m);
    return m;
  };
  // Piernas (o medias, si lleva falda) y zapatos.
  for (const x of [-0.1, 0.1]) {
    pieza(0.14, 0.78, 0.16, lambert(null, o.medias ?? o.pantalon), x, 0.43);
    pieza(0.15, 0.08, 0.24, lambert(null, o.zapatos ?? 0x1a1614), x, 0.04, 0.04);
  }
  if (o.falda !== undefined) pieza(0.48, 0.32, 0.3, lambert(null, o.falda), 0, 0.72);
  pieza(0.42, 0.62, 0.24, ropa, 0, 1.12);
  // Brazos colgando a los lados, con las manos.
  for (const x of [-0.29, 0.29]) {
    pieza(0.13, 0.56, 0.15, ropa, x, 1.13);
    pieza(0.11, 0.12, 0.12, piel, x, 0.8);
  }
  pieza(0.12, 0.08, 0.12, piel, 0, 1.47);
  const caraMat = lambert(cara(o.piel, '#141414', o.rara));
  // Caras de la caja: +x, -x, +y, -y, +z (frente), -z.
  const cabeza = pieza(0.26, 0.28, 0.26, [piel, piel, pelo, piel, caraMat, pelo], 0, 1.65);
  const peinado = o.peinado ?? 'corto';
  pieza(0.28, 0.07, 0.28, pelo, 0, 1.8);
  if (peinado === 'largo') {
    // Pelo largo y liso que cae por la espalda y a los lados de la cara.
    pieza(0.28, 0.5, 0.06, pelo, 0, 1.52, -0.15);
    pieza(0.05, 0.36, 0.2, pelo, -0.155, 1.6, -0.02);
    pieza(0.05, 0.36, 0.2, pelo, 0.155, 1.6, -0.02);
  } else if (peinado === 'gorra') {
    pieza(0.29, 0.1, 0.29, lambert(null, 0x1e2a1e), 0, 1.82);
    pieza(0.24, 0.03, 0.14, lambert(null, 0x1e2a1e), 0, 1.78, 0.18);
  }
  return { grupo: g, cabeza };
}

/** Un visitante: lo que se ve, dónde queda y cómo llega. */
interface Visita {
  obj: THREE.Object3D;
  nombre: string;
  tipo: 'carro' | 'persona';
  destino: THREE.Vector3;
  mira: number;
  choque?: Caja;
  /** Para las personas: desde dónde aparecen caminando. */
  desde?: THREE.Vector3;
}

export class Bomba {
  readonly grupo = new THREE.Group();
  readonly choques: Caja[] = [];
  readonly usables: THREE.Object3D[] = [];
  /** La linterna del celular; main.ts la pega a la cámara. */
  readonly linterna = new THREE.SpotLight(0xf4f0e0, 0, 14, 0.5, 0.75, 1.6);
  /** Se llama cuando el jugador usa algo. Lo asigna el controlador. */
  alUsar: (id: string) => void = () => {};
  /** Ganchos para el filtro de imagen. */
  alSusto: () => void = () => {};
  alTension: (n: number) => void = () => {};
  /** Avisa el espacio que ocupa un carro al parquearse (para no dejar al jugador adentro). */
  alParquear: (c: Caja) => void = () => {};

  private reloj = new RelojPared();
  private visitas = new Map<string, Visita>();
  private rejaMesh!: THREE.Mesh;
  private rejaChoque: Caja = { minX: -1.5, maxX: 1.5, minZ: 3.4, maxZ: 3.62 };
  private telefono!: THREE.Group;
  private timbrando = false;
  private caraVentana!: THREE.Mesh;
  private luzTienda!: THREE.PointLight;
  private tubo!: THREE.MeshBasicMaterial;
  private lucesTecho: THREE.PointLight[] = [];
  private lucesVia: THREE.SpotLight[] = [];
  private panelesTecho: THREE.MeshBasicMaterial[] = [];
  private avisoMat!: THREE.MeshBasicMaterial;
  private luzAviso!: THREE.PointLight;
  private neveraMat!: THREE.MeshBasicMaterial;
  private luzBodega!: THREE.PointLight;
  private luzEntrada!: THREE.PointLight;
  private ambiente!: THREE.HemisphereLight;
  private hayLuz = true;
  private radioLuz!: THREE.MeshBasicMaterial;
  private carroOscuro?: THREE.Group;
  private silueta?: THREE.Group;
  private titileo = 0;

  constructor(private readonly escena: THREE.Scene) {
    this.tienda();
    this.bodega();
    this.afuera();
    this.crearVisitas();
    this.grupo.add(this.linterna, this.linterna.target);
  }

  // ── Construcción ─────────────────────────────────────────

  private choque(minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.choques.push({ minX, maxX, minZ, maxZ });
  }

  /** Pared a lo largo de x (al frente o al fondo) o de z (a los lados). */
  private muro(eje: 'x' | 'z', desde: number, hasta: number, fijo: number, y0 = 0, y1 = ALTO, choca = true): void {
    const largo = hasta - desde;
    const h = y1 - y0;
    const m = caja(eje === 'x' ? largo : G, h, eje === 'x' ? G : largo, lambert(pared([largo / 1.5, h / ALTO])));
    const centro = (desde + hasta) / 2;
    m.position.set(eje === 'x' ? centro : fijo, y0 + h / 2, eje === 'x' ? fijo : centro);
    this.grupo.add(m);
    if (choca && y0 < 1.2) {
      if (eje === 'x') this.choque(desde, hasta, fijo - G / 2, fijo + G / 2);
      else this.choque(fijo - G / 2, fijo + G / 2, desde, hasta);
    }
  }

  private usable(obj: THREE.Object3D, id: string, nombre: string): void {
    obj.userData['usable'] = { id, nombre, usar: () => this.alUsar(id) } satisfies Usable;
    this.usables.push(obj);
  }

  private tienda(): void {
    const g = this.grupo;
    const suelo = plano(8, 7, lambert(piso([6.6, 5.8])));
    suelo.rotation.x = -Math.PI / 2;
    g.add(suelo);
    const cielo = plano(8, 7, lambert(techo([5, 4.5])));
    cielo.rotation.x = Math.PI / 2;
    cielo.position.y = ALTO;
    g.add(cielo);

    // Paredes. Fondo con la puerta a la bodega (x de 2.2 a 3.4).
    this.muro('x', -4, 2.2, -3.5);
    this.muro('x', 3.4, 4, -3.5);
    this.muro('x', 2.2, 3.4, -3.5, 2.3, ALTO, false);
    this.muro('z', -3.5, 3.5, -4);
    // Derecha, con la ventana que da al lado de la carretera.
    this.muro('z', -3.5, -1, 4);
    this.muro('z', 1, 3.5, 4);
    this.muro('z', -1, 1, 4, 0, 1);
    this.muro('z', -1, 1, 4, 2.4, ALTO, false);
    const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.4), new THREE.MeshBasicMaterial({ map: noche() }));
    vidrio.position.set(4.11, 1.7, 0);
    vidrio.rotation.y = Math.PI / 2;
    g.add(vidrio);
    const vidrioAdentro = vidrio.clone();
    vidrioAdentro.position.x = 3.89;
    vidrioAdentro.rotation.y = -Math.PI / 2;
    g.add(vidrioAdentro);
    // La cara que se asoma en el apagón.
    const caraV = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), new THREE.MeshBasicMaterial({ map: cara('#cfc8bc', '#000000', true) }));
    caraV.position.set(4.02, 1.7, 0.2);
    caraV.rotation.y = -Math.PI / 2;
    caraV.visible = false;
    g.add(caraV);
    this.caraVentana = caraV;

    // Frente: reja en el centro y ventanilla a la derecha (x de 2 a 2.8).
    this.muro('x', -4, -1.5, 3.5);
    this.muro('x', 1.5, 2, 3.5);
    this.muro('x', 2.8, 4, 3.5);
    this.muro('x', 2, 2.8, 3.5, 0, 1);
    this.muro('x', 2, 2.8, 3.5, 1.6, ALTO, false);
    this.muro('x', -1.5, 1.5, 3.5, 2.6, ALTO, false);
    const barra = lambert(null, 0x3a3d42);
    for (let i = 0; i < 4; i++) {
      const b = caja(0.03, 0.6, 0.03, barra);
      b.position.set(2.1 + i * 0.2, 1.3, 3.55);
      g.add(b);
    }
    // Aviso de la tienda por fuera, sobre la reja.
    const aviso = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.5), new THREE.MeshBasicMaterial({ map: letrero('TIENDA LA 80', '#1d4d8a', '#f2f2f2', 96, 16) }));
    aviso.position.set(0, 2.85, 3.62);
    g.add(aviso);

    // El bombillo de la entrada: alumbra a quien llegue a la reja.
    const bombillo = caja(0.12, 0.12, 0.12, new THREE.MeshBasicMaterial({ color: 0xffe2a0 }));
    bombillo.position.set(0.9, 2.7, 3.75);
    g.add(bombillo);
    this.luzEntrada = new THREE.PointLight(0xffc878, 5, 6, 1.5);
    this.luzEntrada.position.set(0.9, 2.55, 4.0);
    g.add(this.luzEntrada);

    // Reja de enrollar: arriba (abierta) al empezar la noche.
    this.rejaMesh = caja(3, 2.6, 0.05, new THREE.MeshLambertMaterial({ map: reja(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.rejaMesh.position.set(0, 1.3 + 2.4, 3.55);
    this.rejaMesh.scale.y = 0.08;
    g.add(this.rejaMesh);
    const rejaUso = caja(3, 2.6, 0.3, new THREE.MeshBasicMaterial({ visible: false }));
    rejaUso.position.set(0, 1.3, 3.5);
    g.add(rejaUso);
    this.usable(rejaUso, 'reja', 'La reja');

    // Mostrador, registradora, cuaderno y teléfono.
    const mostrador = caja(3.2, 1, 0.7, lambert(madera([2, 1])));
    mostrador.position.set(-1.6, 0.5, -1.2);
    g.add(mostrador);
    this.choque(-3.2, 0, -1.55, -0.85);
    const tablero = caja(3.3, 0.06, 0.8, lambert(null, 0x8a8f86));
    tablero.position.set(-1.6, 1.03, -1.2);
    g.add(tablero);
    const registradora = caja(0.45, 0.25, 0.35, lambert(null, 0x2b2f35));
    registradora.position.set(-2.4, 1.18, -1.25);
    g.add(registradora);
    const cuaderno = caja(0.26, 0.04, 0.34, lambert(null, 0xc9b892));
    cuaderno.position.set(-1.3, 1.08, -1.15);
    cuaderno.rotation.y = 0.2;
    g.add(cuaderno);
    this.usable(cuaderno, 'cuaderno', 'Cuaderno de turno');

    this.telefono = new THREE.Group();
    const base = caja(0.22, 0.07, 0.18, lambert(null, 0x7a2b22));
    const auricular = caja(0.26, 0.06, 0.07, lambert(null, 0x7a2b22));
    auricular.position.y = 0.07;
    this.telefono.add(base, auricular);
    this.telefono.position.set(-0.45, 1.1, -1.2);
    g.add(this.telefono);
    this.usable(this.telefono, 'telefono', 'Teléfono');

    // Reloj de pared con la hora de la noche.
    const reloj = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), new THREE.MeshBasicMaterial({ map: this.reloj.textura }));
    reloj.position.set(-1.4, 2.3, -3.39);
    g.add(reloj);

    // Nevera iluminada y estantería.
    const marco = lambert(null, 0xd8d8d0);
    this.neveraMat = new THREE.MeshBasicMaterial({ map: nevera() });
    const nev = caja(0.7, 2, 1, [this.neveraMat, marco, marco, marco, marco, marco]);
    nev.position.set(-3.55, 1, -2.6);
    g.add(nev);
    this.choque(-4, -3.15, -3.2, -2);
    this.usable(nev, 'nevera', 'Nevera');
    const estante = caja(0.5, 2, 2.6, lambert(null, 0x50555c));
    estante.position.set(-3.65, 1, 1.4);
    g.add(estante);
    this.usable(estante, 'estante', 'Estantería');
    this.choque(-4, -3.35, 0.1, 2.7);
    const colores = [0xc24a3a, 0xd9b765, 0x3f8f86, 0xe8e2d4, 0x3f6d9a];
    for (let fila = 0; fila < 4; fila++)
      for (let i = 0; i < 6; i++) {
        const p = caja(0.18, 0.28, 0.3, lambert(null, colores[(fila * 3 + i) % colores.length]));
        p.position.set(-3.33, 0.35 + fila * 0.5, 0.35 + i * 0.4);
        g.add(p);
      }

    // Canastas de cerveza apiladas, caneca, tablero de precios, calendario y radio.
    for (let i = 0; i < 4; i++) {
      const c = caja(0.6, 0.3, 0.42, lambert(null, i % 2 ? 0xd9a52a : 0xc9951a));
      c.position.set(3.4, 0.15 + i * 0.3, -2.6);
      c.rotation.y = (i % 2) * 0.08;
      g.add(c);
    }
    this.choque(3.05, 3.75, -2.85, -2.35);
    const caneca = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.6, 7), lambert(null, 0x2f6b3a));
    caneca.position.set(0.4, 0.3, -1.3);
    g.add(caneca);
    const precios = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), new THREE.MeshBasicMaterial({ map: letrero('ACPM 11.200  CTE 15.900', '#141414', '#e8d27a', 128, 32) }));
    precios.position.set(0.6, 2.2, -3.39);
    g.add(precios);
    const calendario = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshBasicMaterial({ map: letrero('NOV', '#b02a20', '#f2f2f2', 32, 44) }));
    calendario.position.set(-3.89, 1.8, -1);
    calendario.rotation.y = Math.PI / 2;
    g.add(calendario);
    const radio = caja(0.34, 0.18, 0.14, lambert(null, 0x3a2a1e));
    radio.position.set(-2.95, 1.15, -1.3);
    g.add(radio);
    this.usable(radio, 'radio', 'Radio');
    this.radioLuz = new THREE.MeshBasicMaterial({ color: 0x2a0a08 });
    const piloto = caja(0.03, 0.03, 0.02, this.radioLuz);
    piloto.position.set(-2.85, 1.2, -1.22);
    g.add(piloto);

    // Tubo de luz.
    this.tubo = new THREE.MeshBasicMaterial({ color: 0xf2f6e8 });
    const tubo = caja(1.4, 0.06, 0.12, this.tubo);
    tubo.position.set(0, ALTO - 0.05, -0.3);
    g.add(tubo);
    this.luzTienda = new THREE.PointLight(0xe9f2dc, 7, 11, 1.4);
    this.luzTienda.castShadow = true;
    this.luzTienda.shadow.mapSize.set(512, 512);
    this.luzTienda.shadow.bias = -0.002;
    this.luzTienda.shadow.normalBias = 0.03;
    this.luzTienda.shadow.camera.near = 0.2;
    this.luzTienda.position.set(0, ALTO - 0.3, -0.3);
    g.add(this.luzTienda);
  }

  private bodega(): void {
    const g = this.grupo;
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.7), lambert(null, 0x5a5850));
    suelo.rotation.x = -Math.PI / 2;
    suelo.position.set(2.8, 0.001, -4.85);
    g.add(suelo);
    const cielo = suelo.clone();
    cielo.rotation.x = Math.PI / 2;
    cielo.position.y = ALTO;
    g.add(cielo);
    this.muro('x', 1.6, 4, -6.2);
    this.muro('z', -6.2, -3.5, 1.6);
    this.muro('z', -6.2, -3.5, 4);
    // La planta eléctrica.
    const planta = new THREE.Group();
    const cuerpo = caja(1, 0.7, 0.6, lambert(null, 0xc9a23a));
    cuerpo.position.y = 0.45;
    const motor = caja(0.5, 0.4, 0.5, lambert(null, 0x2b2f35));
    motor.position.set(-0.2, 0.95, 0);
    planta.add(cuerpo, motor);
    planta.position.set(3, 0, -5.4);
    g.add(planta);
    this.choque(2.4, 3.6, -5.8, -5);
    this.usable(planta, 'planta', 'Planta eléctrica');
    this.luzBodega = new THREE.PointLight(0xffd9a0, 1.6, 5, 1.6);
    this.luzBodega.position.set(2.8, 2.6, -4.8);
    g.add(this.luzBodega);
  }

  private afuera(): void {
    const g = this.grupo;
    // Pasto oscuro, patio de concreto y la vía.
    const pasto = plano(200, 140, lambert(null, 0x182016));
    pasto.rotation.x = -Math.PI / 2;
    pasto.position.set(0, -0.02, 10);
    g.add(pasto);
    const patio = plano(32, 10.5, lambert(concreto([10, 3.4])));
    patio.rotation.x = -Math.PI / 2;
    patio.position.set(0, -0.005, 8.75);
    g.add(patio);
    const via = plano(200, 7, lambert(asfalto([50, 1])));
    via.rotation.x = -Math.PI / 2;
    via.position.set(0, -0.004, VIA_Z);
    g.add(via);

    // Techo de la bomba con sus luces.
    const techoB = caja(11, 0.45, 6.5, lambert(null, 0xe8e4d8));
    techoB.position.set(1.2, 4.6, 8.6);
    g.add(techoB);
    const franja = caja(11.05, 0.2, 6.55, lambert(null, 0x1d4d8a));
    franja.position.set(1.2, 4.45, 8.6);
    g.add(franja);
    for (const x of [-2.6, 5]) {
      const p = caja(0.35, 4.4, 0.35, lambert(null, 0xd8d4c8));
      p.position.set(x, 2.2, 8.6);
      g.add(p);
      this.choque(x - 0.2, x + 0.2, 8.4, 8.8);
    }
    for (const x of [-0.6, 3]) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xf4f6ee });
      const panel = caja(1.6, 0.04, 1, mat);
      panel.position.set(x, 4.36, 8.6);
      g.add(panel);
      this.panelesTecho.push(mat);
      const l = new THREE.PointLight(0xf0f2e6, 16, 16, 1.3);
      l.position.set(x, 4.1, 8.6);
      l.castShadow = true;
      l.shadow.mapSize.set(512, 512);
      l.shadow.bias = -0.002;
      l.shadow.normalBias = 0.03;
      l.shadow.camera.near = 0.2;
      g.add(l);
      this.lucesTecho.push(l);
    }
    // Isla con los dos surtidores.
    const isla = caja(4.2, 0.2, 1, lambert(null, 0xb8b4a8));
    isla.position.set(1.2, 0.1, 8.6);
    g.add(isla);
    this.choque(-0.9, 3.3, 8.1, 9.1);
    const surtidor = (x: number, nombre: string, color: string) => {
      const frente = new THREE.MeshBasicMaterial({ map: letrero(nombre, color, '#f2f2f2', 48, 16) });
      const cuerpo = lambert(null, 0xe8e4d8);
      const s = caja(0.8, 1.7, 0.55, [cuerpo, cuerpo, cuerpo, cuerpo, frente, frente]);
      s.position.set(x, 1.05, 8.6);
      g.add(s);
    };
    surtidor(0.2, 'ACPM', '#2b7a3a');
    surtidor(2.2, 'CORRIENTE', '#b02a20');

    // El aviso alto de LA 80 en su poste.
    const poste = caja(0.3, 7, 0.3, lambert(null, 0x6a6e74));
    poste.position.set(-8, 3.5, 12.4);
    g.add(poste);
    this.choque(-8.2, -7.8, 12.2, 12.6);
    this.avisoMat = new THREE.MeshBasicMaterial({ map: letrero('LA 80', '#1d4d8a', '#f2f2f2', 64, 32) });
    const aviso = caja(2.6, 1.3, 0.3, this.avisoMat);
    aviso.position.set(-8, 7.4, 12.4);
    g.add(aviso);
    this.luzAviso = new THREE.PointLight(0x6a9ae0, 6, 12, 1.4);
    this.luzAviso.position.set(-8, 6.4, 13);
    g.add(this.luzAviso);

    // Postes de luz de sodio a lado y lado de la vía: islas naranjas en la oscuridad.
    for (const x of [-18, 20]) {
      const p = caja(0.2, 6.5, 0.2, lambert(null, 0x5a5e64));
      p.position.set(x, 3.25, 21.6);
      const brazo = caja(0.1, 0.1, 1.8, lambert(null, 0x5a5e64));
      brazo.position.set(x, 6.45, 20.8);
      const foco = caja(0.5, 0.12, 0.3, new THREE.MeshBasicMaterial({ color: 0xffb04a }));
      foco.position.set(x, 6.35, 20);
      g.add(p, brazo, foco);
      const l = new THREE.SpotLight(0xff9a3a, 160, 22, 0.75, 0.6, 1.3);
      l.position.set(x, 6.3, 20);
      l.target.position.set(x, 0, 18.5);
      g.add(l, l.target);
      this.lucesVia.push(l);
    }

    // Árboles oscuros alrededor, siempre en el mismo lugar.
    let semilla = 9;
    const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
    const verde = lambert(null, 0x10180f);
    for (let i = 0; i < 70; i++) {
      const x = -70 + azar() * 140;
      const z = azar() < 0.5 ? -9 - azar() * 30 : 23 + azar() * 30;
      const alto = 4 + azar() * 6;
      const arbol = new THREE.Mesh(new THREE.ConeGeometry(1 + azar() * 1.2, alto, 6), verde);
      arbol.position.set(x, alto / 2, z);
      g.add(arbol);
    }

    // Bordes del mundo: el sardinel de la vía, los lados y la parte de atrás.
    this.choque(-16, 16, 13.6, 13.9);
    this.choque(-16.3, -16, -7, 14);
    this.choque(16, 16.3, -7, 14);
    this.choque(-16, 16, -7.3, -7);

    this.ambiente = new THREE.HemisphereLight(0x2a3550, 0x0c0f0a, 0.35);
    g.add(this.ambiente);
  }

  private crearVisitas(): void {
    const camionV = camion(0x2f5f8a, avisoLacteos(), 'SXK 418');
    const viejoV = viejo(0x7a3b2e, 'FGT 207');
    const blanco = sedan(0xe8ecef, null);
    const sombra = new THREE.MeshBasicMaterial({ color: 0x050506 });
    const cuerpoS = caja(0.5, 0.55, 0.45, sombra);
    cuerpoS.position.set(0.35, 1.15, -0.4);
    const cabezaS = caja(0.26, 0.3, 0.26, sombra);
    cabezaS.position.set(0.35, 1.55, -0.4);
    const cobija = caja(1, 0.35, 1.3, lambert(null, 0x4a3a2a));
    cobija.position.set(-0.9, 1.0, 0);
    blanco.add(cuerpoS, cabezaS, cobija);
    const parado = (cx: number, largo: number): Caja => ({ minX: cx - largo / 2, maxX: cx + largo / 2, minZ: PARADA.z - 1, maxZ: PARADA.z + 1 });

    const mujer = persona({ piel: '#c99a78', camisa: 0x6a4a7a, pantalon: 0x2a2a30, pelo: 0x1a1210, peinado: 'largo' });
    const bulto = caja(0.42, 0.22, 0.24, lambert(null, 0xd8c8a8));
    bulto.position.set(0, 1.12, 0.2);
    mujer.grupo.add(bulto);
    // Uniforme de colegio: camisa blanca, falda azul, medias blancas. Pelo largo, mojado y pegado.
    const nina = persona({ piel: '#d2c6ba', camisa: 0xe8e8f0, pantalon: 0x2a3a6a, pelo: 0x0e0c0c, alto: 0.68, rara: true, peinado: 'largo', falda: 0x26386a, medias: 0xe8e8e8, zapatos: 0x2a2018 });
    const agente = persona({ piel: '#b08060', camisa: 0x2b3a2a, pantalon: 0x1e2620, pelo: 0x101010, peinado: 'gorra' });
    const chaleco = caja(0.46, 0.5, 0.27, new THREE.MeshBasicMaterial({ color: 0xd8e04a }));
    chaleco.position.y = 1.12;
    agente.grupo.add(chaleco);
    const lamp = new THREE.SpotLight(0xffffff, 10, 9, 0.35, 0.5, 1.2);
    lamp.position.set(0.25, 1.3, 0.2);
    lamp.target.position.set(0, 1.2, -4);
    agente.grupo.add(lamp, lamp.target);
    agente.grupo.userData['linterna'] = lamp;
    agente.grupo.userData['cabeza'] = agente.cabeza;
    const wilson = persona({ piel: '#a87050', camisa: 0x9a3a2a, pantalon: 0x2a2a30, pelo: 0x101010 });
    const casco = caja(0.32, 0.2, 0.32, lambert(null, 0x101010));
    casco.position.y = 1.78;
    wilson.grupo.add(casco);

    const v = (id: string, obj: THREE.Object3D, nombre: string, tipo: Visita['tipo'], destino: THREE.Vector3, mira: number, extra: Partial<Visita> = {}) => {
      obj.visible = false;
      this.grupo.add(obj);
      this.visitas.set(id, { obj, nombre, tipo, destino, mira, ...extra });
    };
    v('camion', camionV, 'El camión de don Octavio', 'carro', PARADA.clone(), 0, { choque: parado(PARADA.x, 6.3) });
    v('carro-viejo', viejoV, 'El carro de la señora', 'carro', PARADA.clone(), 0, { choque: parado(PARADA.x, 3.9) });
    v('carro-blanco', blanco, 'El carro blanco', 'carro', PARADA.clone(), 0, { choque: parado(PARADA.x, 4.5) });
    v('mujer', mujer.grupo, 'La señora del bebé', 'persona', new THREE.Vector3(-1.2, 0, -0.1), Math.PI, { desde: new THREE.Vector3(0, 0, 6) });
    v('nina', nina.grupo, 'La niña de la reja', 'persona', new THREE.Vector3(0.4, 0, 4.15), Math.PI, { desde: new THREE.Vector3(3, 0, 13) });
    v('agente', agente.grupo, 'El agente', 'persona', new THREE.Vector3(2.4, 0, 4.2), Math.PI, { desde: new THREE.Vector3(-6, 0, 13.4) });
    v('wilson', wilson.grupo, 'Wilson', 'persona', new THREE.Vector3(-0.6, 0, 5.2), Math.PI, { desde: new THREE.Vector3(-6, 0, 11) });
    // Wilson está al empezar, despidiéndose afuera de la reja.
    const w = this.visitas.get('wilson')!;
    w.obj.visible = true;
    w.obj.position.copy(w.destino);
    w.obj.rotation.y = w.mira;
    this.usable(w.obj, 'wilson', 'Wilson');
  }

  // ── API para el controlador ──────────────────────────────

  async llega(id: string): Promise<void> {
    const v = this.visitas.get(id);
    if (!v || (v.obj.visible && v.obj.position.distanceTo(v.destino) < 0.1)) return;
    v.obj.visible = true;
    if (v.tipo === 'carro') {
      const p0 = new THREE.Vector3(-45, 0, VIA_Z + 1.6);
      const p1 = new THREE.Vector3(-9, 0, VIA_Z + 1.6);
      const p2 = v.destino;
      v.obj.rotation.y = 0;
      await animar(2600, (t) => v.obj.position.lerpVectors(p0, p1, t));
      // Entra a la bomba en curva hasta el surtidor.
      await animar(2400, (t) => {
        const s = suave(t);
        const x = p1.x + (p2.x - p1.x) * s;
        const z = p1.z + (p2.z - p1.z) * Math.sin((s * Math.PI) / 2);
        const antes = v.obj.position.clone();
        v.obj.position.set(x, 0, z);
        const d = v.obj.position.clone().sub(antes);
        if (d.lengthSq() > 1e-6) v.obj.rotation.y = Math.atan2(-d.z, d.x);
      });
      v.obj.rotation.y = 0;
      v.obj.position.copy(p2);
      if (v.choque) {
        this.choques.push(v.choque);
        this.alParquear(v.choque);
      }
    } else {
      const desde = v.desde ?? v.destino.clone().add(new THREE.Vector3(0, 0, 3));
      v.obj.position.copy(desde);
      v.obj.rotation.y = Math.atan2(v.destino.x - desde.x, v.destino.z - desde.z);
      await animar(desde.distanceTo(v.destino) * 650, (t) => {
        v.obj.position.lerpVectors(desde, v.destino, t);
        v.obj.position.y = Math.abs(Math.sin(t * 18)) * 0.04;
      });
      v.obj.rotation.y = v.mira;
    }
    this.usable(v.obj, id, v.nombre);
  }

  async seVa(id: string): Promise<void> {
    const v = this.visitas.get(id);
    if (!v || !v.obj.visible) return;
    const i = this.usables.indexOf(v.obj);
    if (i >= 0) this.usables.splice(i, 1);
    if (v.choque) {
      const k = this.choques.indexOf(v.choque);
      if (k >= 0) this.choques.splice(k, 1);
    }
    if (v.tipo === 'carro') {
      const p0 = v.obj.position.clone();
      const p1 = new THREE.Vector3(12, 0, VIA_Z - 1.6);
      await animar(2200, (t) => {
        const s = t * t;
        v.obj.position.set(p0.x + (p1.x - p0.x) * s, 0, p0.z + (p1.z - p0.z) * Math.sin((s * Math.PI) / 2));
        v.obj.rotation.y = -0.5 * Math.sin(Math.PI * s);
      });
      const p2 = new THREE.Vector3(60, 0, VIA_Z - 1.6);
      v.obj.rotation.y = 0;
      await animar(2200, (t) => v.obj.position.lerpVectors(p1, p2, t));
    } else {
      const hacia = v.desde ?? v.obj.position.clone().add(new THREE.Vector3(0, 0, 4));
      const desde = v.obj.position.clone();
      v.obj.rotation.y = Math.atan2(hacia.x - desde.x, hacia.z - desde.z);
      await animar(desde.distanceTo(hacia) * 650, (t) => v.obj.position.lerpVectors(desde, hacia, t));
    }
    v.obj.visible = false;
  }

  async rejaCerrada(cerrada: boolean): Promise<void> {
    const r = this.rejaMesh;
    const desde = r.scale.y;
    const hasta = cerrada ? 1 : 0.08;
    if (Math.abs(desde - hasta) < 0.01) return;
    if (!cerrada) {
      const k = this.choques.indexOf(this.rejaChoque);
      if (k >= 0) this.choques.splice(k, 1);
    }
    await animar(1300, (t) => {
      r.scale.y = desde + (hasta - desde) * suave(t);
      r.position.y = 2.6 - (2.6 * r.scale.y) / 2;
    });
    if (cerrada && !this.choques.includes(this.rejaChoque)) this.choques.push(this.rejaChoque);
  }

  get conLuz(): boolean {
    return this.hayLuz;
  }

  /** El piloto rojo del radio. */
  radioPrendido(on: boolean): void {
    this.radioLuz.color.setHex(on ? 0xff3a20 : 0x2a0a08);
  }

  /**
   * Cosas raras de fondo, sin sustos: un carro sin luces por la vía, una
   * silueta bajo el poste, la nevera que se apaga, el teléfono que timbra una vez.
   */
  async rareza(tipo: 'carro' | 'silueta' | 'nevera' | 'telefono'): Promise<void> {
    if (tipo === 'carro') {
      if (!this.carroOscuro) {
        this.carroOscuro = sedan(0x16171b, null);
        this.carroOscuro.traverse((o) => {
          if (o instanceof THREE.SpotLight) o.intensity = 0;
          const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
          if (m && m.type === 'MeshBasicMaterial') m.color.setHex(0x1a1a1a);
        });
        this.grupo.add(this.carroOscuro);
      }
      const c = this.carroOscuro;
      c.visible = true;
      c.rotation.y = 0;
      await animar(7000, (t) => c.position.set(-70 + 140 * t, 0, VIA_Z + 1.6));
      c.visible = false;
    } else if (tipo === 'silueta') {
      if (!this.silueta) {
        this.silueta = persona({ piel: '#050505', camisa: 0x060606, pantalon: 0x060606, pelo: 0x050505, alto: 1.12, zapatos: 0x050505 }).grupo;
        // Parada justo en el charco de luz del poste, de cara a la bomba.
        this.silueta.position.set(-14.5, 0, 15.6);
        this.silueta.rotation.y = Math.PI;
        this.grupo.add(this.silueta);
      }
      this.silueta.visible = true;
      await esperar(2800);
      this.silueta.visible = false;
    } else if (tipo === 'nevera') {
      if (!this.hayLuz) return;
      this.neveraMat.color.setHex(0x2a2e30);
      await esperar(3200);
      if (this.hayLuz) this.neveraMat.color.setHex(0xffffff);
    } else {
      this.timbre(true);
      await esperar(1000);
      this.timbre(false);
    }
  }

  /** Dónde está algo que se puede usar, para el marcador de la tarea. */
  posicionDe(id: string): THREE.Vector3 | null {
    const obj = this.usables.find((o) => (o.userData['usable'] as Usable | undefined)?.id === id);
    if (!obj) return null;
    return new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
  }

  /** Mueve un carro parqueado al parqueadero del lado de la tienda (sin animación: pasó mientras tanto). */
  mover(id: string): void {
    const v = this.visitas.get(id);
    if (!v || !v.obj.visible) return;
    if (v.choque) {
      const k = this.choques.indexOf(v.choque);
      if (k >= 0) this.choques.splice(k, 1);
    }
    v.obj.position.set(-9.5, 0, 6.2);
    v.obj.rotation.y = Math.PI / 2;
    v.obj.traverse((o) => {
      if (o instanceof THREE.SpotLight) o.intensity = 0;
    });
    const c: Caja = { minX: -10.5, maxX: -8.5, minZ: 4.2, maxZ: 8.2 };
    v.choque = c;
    this.choques.push(c);
  }

  /** El carro blanco parqueado en la curva, con las luces apagadas. */
  carroLejos(ver: boolean): void {
    const v = this.visitas.get('carro-blanco');
    if (!v) return;
    if (ver) {
      v.obj.visible = true;
      v.obj.position.set(24, 0, VIA_Z + 2.4);
      v.obj.rotation.y = Math.PI;
      v.obj.traverse((o) => {
        if (o instanceof THREE.SpotLight) o.intensity = 0;
      });
    } else {
      v.obj.visible = false;
      v.obj.traverse((o) => {
        if (o instanceof THREE.SpotLight) o.intensity = 18;
      });
    }
  }

  get rejaAbajo(): boolean {
    return this.choques.includes(this.rejaChoque);
  }

  timbre(suena: boolean): void {
    this.timbrando = suena;
    if (!suena) this.telefono.rotation.set(0, 0, 0);
  }

  ponerHora(minutos: number): void {
    this.reloj.poner(minutos);
  }

  /** Se va la luz o vuelve. Sin luz, la linterna del celular se prende sola. */
  luz(prendida: boolean): void {
    this.hayLuz = prendida;
    for (const l of this.lucesTecho) l.intensity = prendida ? 14 : 0;
    for (const l of this.lucesVia) l.intensity = prendida ? 160 : 0;
    for (const m of this.panelesTecho) m.color.setHex(prendida ? 0xf4f6ee : 0x1a1c1e);
    this.avisoMat.color.setHex(prendida ? 0xffffff : 0x202020);
    this.luzAviso.intensity = prendida ? 6 : 0;
    this.neveraMat.color.setHex(prendida ? 0xffffff : 0x2a2e30);
    this.luzBodega.intensity = prendida ? 1.6 : 0;
    this.luzEntrada.intensity = prendida ? 5 : 0;
    this.linterna.intensity = prendida ? 0 : 11;
  }

  parpadeo(ms = 1500): void {
    this.titileo = performance.now() + ms;
  }

  amanecer(): void {
    const fondo = new THREE.Color(0x4a5a78);
    this.escena.background = fondo;
    if (this.escena.fog) (this.escena.fog as THREE.Fog).color = fondo;
    (this.escena.fog as THREE.Fog).far = 40;
    this.ambiente.intensity = 2.2;
    this.ambiente.color.setHex(0x8a9ac0);
    this.luz(true);
  }

  async susto(cual: string): Promise<void> {
    this.alSusto();
    if (cual === 'ventana') {
      this.caraVentana.visible = true;
      await esperar(320);
      this.caraVentana.visible = false;
    } else if (cual === 'agente') {
      const v = this.visitas.get('agente')!;
      const l = v.obj.userData['linterna'] as THREE.SpotLight;
      l.intensity = 60;
      this.parpadeo(900);
      await esperar(900);
      l.intensity = 10;
    } else if (cual === 'oscuridad') {
      this.luz(false);
      this.linterna.intensity = 0;
      this.luzTienda.intensity = 0;
    } else {
      this.parpadeo(700);
      await esperar(700);
    }
  }

  /** Llamar en cada cuadro. */
  actualizar(t: number): void {
    // El tubo de la tienda titila solo; más cuando hay un parpadeo forzado.
    const forzado = performance.now() < this.titileo;
    const corte = forzado ? Math.sin(t * 40) > 0.1 : Math.sin(t * 13.1) > 0.97 && Math.sin(t * 2.3) > 0.4;
    const prendido = this.hayLuz && !corte;
    this.luzTienda.intensity = prendido ? 7 : this.hayLuz ? 0.5 : 0;
    this.tubo.color.setHex(prendido ? 0xf2f6e8 : 0x3a3f38);
    if (forzado) for (const l of this.lucesTecho) l.intensity = this.hayLuz && Math.sin(t * 31) > 0 ? 14 : 0;
    else if (this.hayLuz) for (const l of this.lucesTecho) l.intensity = 14;
    if (this.timbrando) this.telefono.rotation.z = Math.sin(t * 60) * 0.06 * (Math.sin(t * 4) > 0 ? 1 : 0);
  }
}
