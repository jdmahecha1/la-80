import * as THREE from 'three';
import { letrero } from './texturas';

/**
 * Vehículos de pocos polígonos hechos con perfiles laterales extruidos a lo
 * ancho: así se reconoce la forma (capó, parabrisas inclinado, techo, baúl)
 * sin modelos externos. El frente de todos mira hacia +x.
 */

type Punto = [number, number];

const lambert = (color: number, map: THREE.Texture | null = null) => new THREE.MeshLambertMaterial({ color, map });
const VIDRIO = new THREE.MeshLambertMaterial({ color: 0x0a0f16 });
const NEGRO = lambert(0x151515);
const CROMO = lambert(0x9aa0a6);

/** Extruye un perfil lateral (x, y) a lo ancho, centrado en z = 0. */
function perfil(puntos: Punto[], ancho: number, mat: THREE.Material): THREE.Mesh {
  const forma = new THREE.Shape(puntos.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(forma, { depth: ancho, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -ancho / 2);
  return new THREE.Mesh(geo, mat);
}

function caja(w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x: number, y: number, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function ruedas(g: THREE.Group, xs: number[], z: number, r: number, dobles = false): void {
  const llanta = new THREE.CylinderGeometry(r, r, 0.24, 9);
  const rin = new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.26, 7);
  for (const x of xs)
    for (const lado of [-1, 1])
      for (const extra of dobles && x < 0 ? [0, 0.26] : [0]) {
        const l = new THREE.Mesh(llanta, NEGRO);
        l.rotation.x = Math.PI / 2;
        l.position.set(x, r, lado * (z - extra));
        const c = new THREE.Mesh(rin, CROMO);
        c.rotation.x = Math.PI / 2;
        c.position.set(x, r, lado * (z - extra + 0.005));
        g.add(l, c);
      }
}

/** Farolas, stops, placas y la luz que alumbra adelante. */
function luces(g: THREE.Group, frente: number, atras: number, yF: number, yA: number, mitad: number, placa: string | null): void {
  const faro = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
  const stop = new THREE.MeshBasicMaterial({ color: 0xa8261c });
  for (const lado of [-1, 1]) {
    g.add(caja(0.06, 0.14, 0.28, faro, frente + 0.01, yF, lado * (mitad - 0.22)));
    g.add(caja(0.06, 0.16, 0.24, stop, atras - 0.01, yA, lado * (mitad - 0.2)));
  }
  if (placa) {
    // Placa amarilla, como las de los carros particulares en Colombia.
    const tex = letrero(placa, '#e8c22a', '#141414', 48, 16);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.14), mat);
    p1.position.set(frente + 0.02, yF - 0.22, 0);
    p1.rotation.y = Math.PI / 2;
    const p2 = p1.clone();
    p2.position.set(atras - 0.02, yA - 0.2, 0);
    p2.rotation.y = -Math.PI / 2;
    g.add(p1, p2);
  }
  const luz = new THREE.SpotLight(0xfff2c0, 18, 22, 0.55, 0.6, 1.2);
  luz.position.set(frente, yF, 0);
  luz.target.position.set(frente + 6, 0, 0);
  g.add(luz, luz.target);
}

/** Sedán de cuatro puertas: el carro blanco. */
export function sedan(color: number, placa: string | null): THREE.Group {
  const g = new THREE.Group();
  const cuerpo = lambert(color);
  const ancho = 1.72;
  // Parte baja: defensa, capó, cintura y baúl.
  g.add(perfil([[-2.2, 0.32], [2.18, 0.32], [2.24, 0.56], [2.14, 0.78], [1.15, 0.92], [-1.7, 0.95], [-2.18, 0.9], [-2.24, 0.58]], ancho, cuerpo));
  // Cabina de vidrio, un poco más angosta arriba.
  g.add(perfil([[1.15, 0.92], [0.42, 1.34], [-0.95, 1.36], [-1.7, 0.95]], ancho - 0.14, VIDRIO));
  // Techo y parales.
  g.add(perfil([[0.46, 1.32], [0.4, 1.4], [-0.96, 1.42], [-0.98, 1.34]], ancho - 0.12, cuerpo));
  g.add(caja(0.09, 0.44, ancho - 0.12, cuerpo, -0.25, 1.15));
  g.add(perfil([[1.15, 0.92], [1.08, 0.92], [0.37, 1.36], [0.44, 1.36]], ancho - 0.1, cuerpo));
  // Defensas y espejos.
  g.add(caja(0.12, 0.16, ancho + 0.04, NEGRO, 2.22, 0.42), caja(0.12, 0.16, ancho + 0.04, NEGRO, -2.24, 0.44));
  for (const lado of [-1, 1]) g.add(caja(0.12, 0.08, 0.14, cuerpo, 1.05, 1.0, lado * (ancho / 2 + 0.06)));
  ruedas(g, [1.38, -1.4], 0.8, 0.33);
  luces(g, 2.2, -2.24, 0.66, 0.76, ancho / 2, placa);
  g.userData['largo'] = 4.5;
  return g;
}

/** Carro viejo y cuadrado, de compuerta atrás: el de la señora. */
export function viejo(color: number, placa: string): THREE.Group {
  const g = new THREE.Group();
  const cuerpo = lambert(color);
  const oxido = lambert(0x5a3020);
  const ancho = 1.56;
  g.add(perfil([[-1.92, 0.34], [1.9, 0.34], [1.96, 0.6], [1.9, 0.86], [1.0, 0.92], [-1.88, 0.96], [-1.96, 0.6]], ancho, cuerpo));
  g.add(perfil([[1.0, 0.92], [0.66, 1.5], [-1.76, 1.52], [-1.88, 0.96]], ancho - 0.12, VIDRIO));
  g.add(perfil([[0.7, 1.47], [0.66, 1.55], [-1.78, 1.57], [-1.79, 1.49]], ancho - 0.1, cuerpo));
  for (const x of [-0.45, -1.5]) g.add(caja(0.08, 0.56, ancho - 0.1, cuerpo, x, 1.22));
  g.add(perfil([[1.0, 0.92], [0.94, 0.92], [0.6, 1.52], [0.67, 1.52]], ancho - 0.08, cuerpo));
  // Manchas de óxido en la parte baja.
  for (const [x, z] of [[1.2, 1], [-1.3, -1], [0.2, -1]] as const) g.add(caja(0.4, 0.14, 0.02, oxido, x, 0.48, z * (ancho / 2 + 0.005)));
  g.add(caja(0.1, 0.14, ancho + 0.04, CROMO, 1.95, 0.44), caja(0.1, 0.14, ancho + 0.04, CROMO, -1.96, 0.46));
  ruedas(g, [1.25, -1.3], 0.72, 0.31);
  luces(g, 1.94, -1.96, 0.7, 0.78, ancho / 2, placa);
  g.userData['largo'] = 3.9;
  return g;
}

/** Camión de reparto de leche: cabina, chasís y furgón con el aviso de la empresa. */
export function camion(color: number, aviso: THREE.Texture, placa: string): THREE.Group {
  const g = new THREE.Group();
  const cuerpo = lambert(color);
  const blanco = lambert(0xe8e4d8);
  const lado = lambert(0xffffff, aviso);
  const ancho = 2.0;
  // Chasís.
  g.add(caja(5.9, 0.18, 1.2, NEGRO, -0.05, 0.62));
  // Cabina: parte baja con la parrilla y parte alta con el parabrisas inclinado.
  g.add(perfil([[1.25, 0.55], [3.08, 0.55], [3.12, 1.3], [3.02, 1.38], [1.25, 1.38]], ancho, cuerpo));
  g.add(perfil([[1.25, 1.38], [3.02, 1.38], [2.8, 2.4], [1.28, 2.44]], ancho, cuerpo));
  g.add(perfil([[3.035, 1.45], [2.83, 2.33], [2.86, 2.34], [3.065, 1.46]], ancho - 0.2, VIDRIO));
  g.add(caja(0.8, 0.7, ancho + 0.02, VIDRIO, 2.28, 1.88));
  g.add(caja(0.06, 0.4, 1.3, NEGRO, 3.13, 0.95));
  g.add(caja(0.16, 0.22, ancho + 0.1, NEGRO, 3.15, 0.55));
  for (const s of [-1, 1]) g.add(caja(0.08, 0.36, 0.06, NEGRO, 2.6, 1.9, s * (ancho / 2 + 0.18)));
  // Visera sobre el parabrisas y tanques de combustible entre los ejes.
  g.add(caja(0.5, 0.06, ancho + 0.04, NEGRO, 2.85, 2.46));
  const tanque = new THREE.CylinderGeometry(0.24, 0.24, 0.9, 8);
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(tanque, CROMO);
    t.rotation.z = Math.PI / 2;
    t.position.set(0.55, 0.78, s * 0.78);
    g.add(t);
  }
  // Furgón con el aviso a los lados.
  g.add(caja(4.2, 2.3, 2.3, [blanco, blanco, blanco, blanco, lado, lado], -1.0, 1.88));
  g.add(caja(4.22, 0.12, 2.32, cuerpo, -1.0, 0.8));
  ruedas(g, [2.35, -1.75], 0.98, 0.46, true);
  luces(g, 3.13, -3.11, 1.05, 1.0, ancho / 2, placa);
  g.userData['largo'] = 6.3;
  return g;
}
