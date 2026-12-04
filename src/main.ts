import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/special-elite/400.css';
import './ui/estilos.css';
import * as THREE from 'three';
import { Bomba, type Usable } from './escena/bomba';
import { Jugador } from './escena/jugador';
import { Retro, sombras, temblorPS1 } from './escena/retro';
import { Sonido } from './audio/sonido';
import { Controlador } from './juego';
import { LIGERO, VELOZ } from './tiempo';
import { Interfaz } from './ui/interfaz';
import { panelAjustes } from './ui/ajustes';
import { caraSusto } from './escena/texturas';
import { escalar } from './tiempo';
import { FINALES, finalesVistos } from './historia/finales';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Solo para computador: un celular o tablet sin mouse ve un aviso en vez del juego. */
const sinMouse = !window.matchMedia('(any-pointer: fine)').matches;

/** Se dibuja a baja resolución y se agranda sin suavizar: píxeles grandes, estilo retro. */
const PIXEL = LIGERO ? 5 : 3;

const lienzo = $<HTMLCanvasElement>('escena');
const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
render.setPixelRatio(1);
render.outputColorSpace = THREE.SRGBColorSpace;
render.shadowMap.enabled = !LIGERO;
render.shadowMap.type = THREE.BasicShadowMap;
const retro = new Retro(render);

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x05070b);
escena.background = new THREE.Color(0x020306);
escena.fog = new THREE.Fog(0x020306, 6, 30);

let reloj = 0;
function avisar(texto: string): void {
  const a = $('aviso');
  a.textContent = texto;
  a.classList.add('visible');
  window.clearTimeout(reloj);
  reloj = window.setTimeout(() => a.classList.remove('visible'), Math.max(2800, texto.length * 60));
}

const bomba = new Bomba(escena);
escena.add(bomba.grupo);
sombras(bomba.grupo);
temblorPS1(bomba.grupo);

const jugador = new Jugador(lienzo, bomba.choques, bomba.usables, (u: Usable | null) => {
  const p = $('apuntado');
  p.hidden = !u;
  p.textContent = u ? `E  ${u.nombre}` : '';
  $('mira').classList.toggle('sobre', Boolean(u));
});
// Empieza adentro, mirando hacia la reja, donde Wilson se despide.
jugador.camara.position.set(0, 1.6, 1.2);
jugador.mirarA(-0.6, 1.5, 5.2);

const sonido = new Sonido();
const ui = new Interfaz();
let tareaObjeto: string | null = null;
bomba.alSusto = () => retro.susto();
bomba.alTension = (n) => retro.ponerTension(n);
const control = new Controlador(bomba, ui, sonido, avisar, () => jugador.camara.position.z < 3.3, (objeto) => {
  jugador.prioridad = objeto;
  tareaObjeto = objeto;
});

/** Primeros segundos: enseñar a mirar y a caminar. */
let paso: 'mirar' | 'caminar' | 'listo' = 'mirar';
let guiaDesde = 0;
let giro = 0;
let ultimoYaw = 0;
const inicio = new THREE.Vector3();
function guiar(): void {
  const g = $('guia');
  if (!guiaDesde && jugador.activo) guiaDesde = performance.now();
  // La guía se quita sola a los 25 segundos, aunque no se haya seguido.
  if (guiaDesde && performance.now() - guiaDesde > 25000) paso = 'listo';
  if (paso === 'listo' || !jugador.activo) {
    g.hidden = true;
    return;
  }
  const cam = jugador.camara;
  if (paso === 'mirar') {
    giro += Math.abs(cam.rotation.y - ultimoYaw);
    ultimoYaw = cam.rotation.y;
    g.hidden = false;
    g.textContent = 'Mueve el mouse para mirar alrededor';
    if (giro > 0.8) {
      paso = 'caminar';
      inicio.copy(cam.position);
    }
  } else if (paso === 'caminar') {
    g.textContent = 'Camina con W A S D';
    if (cam.position.distanceTo(inicio) > 1) paso = 'listo';
  }
}

/** El rombo que señala dónde está la tarea, con la distancia. */
const proyeccion = new THREE.Vector3();
function marcar(): void {
  const m = $('marcador');
  const pos = tareaObjeto ? bomba.posicionDe(tareaObjeto) : null;
  if (!pos || !jugador.activo || $('apuntado').textContent) {
    m.hidden = true;
    return;
  }
  const cam = jugador.camara;
  const dist = cam.position.distanceTo(pos);
  proyeccion.copy(pos).project(cam);
  const detras = proyeccion.z > 1;
  let x = proyeccion.x;
  let y = proyeccion.y;
  if (detras) {
    x = -x;
    y = -y;
  }
  // Si está fuera de la pantalla (o detrás), se pega al borde.
  const fuera = detras || Math.abs(x) > 0.92 || Math.abs(y) > 0.85;
  if (fuera) {
    const k = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.85, 1e-3);
    x /= k;
    y /= k;
  }
  m.hidden = false;
  m.classList.toggle('borde', fuera);
  m.style.left = `${((x + 1) / 2) * 100}%`;
  m.style.top = `${((1 - y) / 2) * 100}%`;
  $('marcador-dist').textContent = `${Math.max(1, Math.round(dist))} m`;
}

function ajustar(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const bw = Math.max(1, Math.round(w / PIXEL));
  const bh = Math.max(1, Math.round(h / PIXEL));
  render.setSize(bw, bh, false);
  retro.tamano(bw, bh);
  jugador.camara.aspect = w / h;
  jugador.camara.updateProjectionMatrix();
}
window.addEventListener('resize', ajustar);
ajustar();

$('btn-empezar').hidden = sinMouse;
$('version').textContent = `v${__VERSION__} · por toriikarii · arte y sonido hechos en código`;
$('solo-pc').hidden = !sinMouse;

$('btn-empezar').addEventListener('click', () => {
  $('inicio').hidden = true;
  $('hud').hidden = false;
  jugador.activo = true;
  sonido.iniciar();
  void lienzo.requestPointerLock?.();
  void control.jugar();
});
$('btn-otra').addEventListener('click', () => location.reload());

// El screamer: una cara pegada a la cámara, que tiembla, y después negro.
const susto = new THREE.Mesh(
  new THREE.PlaneGeometry(0.62, 0.78),
  new THREE.MeshBasicMaterial({ map: caraSusto(), depthTest: false, fog: false }),
);
susto.renderOrder = 999;
susto.visible = false;
escena.add(susto);
control.alScreamer = async () => {
  const cam = jugador.camara;
  const frente = cam.getWorldDirection(new THREE.Vector3());
  const t0 = performance.now();
  susto.visible = true;
  document.body.classList.add('screamer');
  retro.susto();
  const dur = escalar(900);
  await new Promise<void>((ok) => {
    const paso = () => {
      const t = (performance.now() - t0) / dur;
      // Se acerca de golpe y tiembla.
      const d = 0.75 - Math.min(1, t * 4) * 0.4;
      susto.position.copy(cam.position).addScaledVector(frente, d);
      susto.position.x += (Math.random() - 0.5) * 0.04;
      susto.position.y += (Math.random() - 0.5) * 0.04;
      susto.quaternion.copy(cam.quaternion);
      if (t < 1) requestAnimationFrame(paso);
      else ok();
    };
    paso();
  });
  susto.visible = false;
  document.body.classList.remove('screamer');
};

// Galería de finales en la pantalla de inicio.
$('btn-finales').textContent = `Finales: ${finalesVistos().length} de ${FINALES.length}`;
$('btn-finales').addEventListener('click', () => {
  const vistos = finalesVistos();
  $('lista-finales').replaceChildren(
    ...FINALES.map((f) => {
      const li = document.createElement('li');
      const visto = vistos.includes(f.id);
      li.className = visto ? 'visto' : '';
      const t = document.createElement('strong');
      t.textContent = visto ? f.titulo : 'Sin descubrir';
      const p = document.createElement('p');
      p.textContent = visto ? f.resumen : 'Otra forma de pasar la noche en La 80.';
      li.append(t, p);
      return li;
    }),
  );
  $('galeria').hidden = false;
});
$('btn-cerrar-galeria').addEventListener('click', () => ($('galeria').hidden = true));

// Pasos: baldosa adentro de la tienda, concreto afuera.
jugador.alPisar = () => {
  const p = jugador.camara.position;
  sonido.paso(Math.abs(p.x) < 4 && p.z < 3.5 && p.z > -6.2);
};

// Si un carro llega a parquearse donde está el jugador, lo corre hacia la tienda.
bomba.alParquear = (c) => {
  const p = jugador.camara.position;
  if (p.x > c.minX - 0.35 && p.x < c.maxX + 0.35 && p.z > c.minZ - 0.35 && p.z < c.maxZ + 0.35) p.z = c.minZ - 0.6;
};

// Si se suelta el mouse, un clic en la escena lo vuelve a tomar.
document.addEventListener('pointerlockchange', () => {
  const suelto = document.pointerLockElement !== lienzo;
  const jugando = $('inicio').hidden && $('telon').hidden;
  $('pausa').hidden = !(suelto && jugando && !VELOZ);
  ui.pausa = suelto && jugando && !VELOZ;
  jugador.activo = jugando && (!suelto || VELOZ);
});
$('pausa').addEventListener('click', () => void lienzo.requestPointerLock?.());

// Opciones: brillo, sensibilidad, volumen y calidad, aplicadas al instante.
let calidadActual = '';
const ajustes = panelAjustes((a) => {
  retro.brillo = a.brillo;
  jugador.sensibilidad = a.sensibilidad;
  sonido.volumen(a.volumen);
  const con = a.calidad === 'alta' && !LIGERO;
  if (calidadActual !== a.calidad) {
    calidadActual = a.calidad;
    render.shadowMap.enabled = con;
    // Los materiales se recompilan para tomar (o soltar) las sombras.
    escena.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true;
    });
  }
});
$('btn-ajustes').addEventListener('click', () => ajustes.abrir());
$('btn-ajustes-pausa').addEventListener('click', (e) => {
  e.stopPropagation();
  ajustes.abrir();
});

let antes = performance.now();
render.setAnimationLoop((ahora) => {
  const dt = Math.min(0.05, (ahora - antes) / 1000);
  antes = ahora;
  jugador.actualizar(dt);
  bomba.actualizar(ahora / 1000);
  guiar();
  marcar();
  // La linterna del celular sigue a la mirada.
  const cam = jugador.camara;
  bomba.linterna.position.copy(cam.position);
  bomba.linterna.target.position.copy(cam.position).add(cam.getWorldDirection(new THREE.Vector3()));
  retro.dibujar(escena, jugador.camara, ahora / 1000, dt);
});

// Gancho para las pruebas automáticas. Usar un objeto a distancia solo existe en modo veloz.
(window as unknown as { __noche: unknown }).__noche = { jugador, escena, control, usar: VELOZ ? (id: string) => control.usar(id) : undefined };
