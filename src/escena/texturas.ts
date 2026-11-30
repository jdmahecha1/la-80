import * as THREE from 'three';

/** Texturas pintadas en canvas, de baja resolución y sin suavizado (estilo retro). */

function lienzo(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function textura(c: HTMLCanvasElement, repetir: [number, number] = [1, 1]): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repetir);
  return t;
}

/** Ruido suave para que nada se vea plano. */
function ensuciar(ctx: CanvasRenderingContext2D, w: number, h: number, cantidad: number, color: string): void {
  ctx.fillStyle = color;
  for (let i = 0; i < cantidad; i++) ctx.fillRect(Math.floor(Math.random() * w), Math.floor(Math.random() * h), 1, 1);
}

/** Baldosa de tienda: cuadros crema y gris, con mugre en las juntas. */
export function piso(repetir: [number, number]): THREE.CanvasTexture {
  const [c, ctx] = lienzo(32, 32);
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 2; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#b9b09a' : '#8d8a80';
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
  ctx.fillStyle = '#5d5a52';
  ctx.fillRect(0, 0, 32, 1);
  ctx.fillRect(0, 16, 32, 1);
  ctx.fillRect(0, 0, 1, 32);
  ctx.fillRect(16, 0, 1, 32);
  ensuciar(ctx, 32, 32, 60, 'rgba(40,35,30,0.25)');
  return textura(c, repetir);
}

/** Pared pintada a media altura: verde abajo, crema arriba, como las tiendas de barrio. */
export function pared(repetir: [number, number]): THREE.CanvasTexture {
  const [c, ctx] = lienzo(32, 64);
  ctx.fillStyle = '#d9cfae';
  ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = '#3f6b55';
  ctx.fillRect(0, 36, 32, 28);
  ctx.fillStyle = '#2f5242';
  ctx.fillRect(0, 36, 32, 2);
  ensuciar(ctx, 32, 64, 90, 'rgba(60,50,30,0.18)');
  // Chorreones de humedad.
  ctx.fillStyle = 'rgba(90,80,50,0.18)';
  ctx.fillRect(7, 0, 2, 14);
  ctx.fillRect(22, 0, 1, 22);
  return textura(c, repetir);
}

export function techo(repetir: [number, number]): THREE.CanvasTexture {
  const [c, ctx] = lienzo(32, 32);
  ctx.fillStyle = '#c9c4b4';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#a9a394';
  ctx.fillRect(0, 0, 32, 1);
  ctx.fillRect(0, 0, 1, 32);
  ensuciar(ctx, 32, 32, 40, 'rgba(70,60,40,0.2)');
  return textura(c, repetir);
}

export function madera(repetir: [number, number]): THREE.CanvasTexture {
  const [c, ctx] = lienzo(32, 32);
  ctx.fillStyle = '#6b4a30';
  ctx.fillRect(0, 0, 32, 32);
  for (let y = 0; y < 32; y += 4) {
    ctx.fillStyle = y % 8 ? '#5e4029' : '#74523a';
    ctx.fillRect(0, y, 32, 1);
  }
  ensuciar(ctx, 32, 32, 50, 'rgba(30,20,10,0.3)');
  return textura(c, repetir);
}

/** La noche por la ventana: oscuridad con un par de luces lejanas de la carretera. */
export function noche(): THREE.CanvasTexture {
  const [c, ctx] = lienzo(64, 32);
  ctx.fillStyle = '#05070b';
  ctx.fillRect(0, 0, 64, 32);
  ctx.fillStyle = '#0b1018';
  ctx.fillRect(0, 20, 64, 12);
  ctx.fillStyle = '#e8c46a';
  ctx.fillRect(48, 21, 1, 1);
  ctx.fillStyle = '#c24a3a';
  ctx.fillRect(12, 18, 1, 1);
  return textura(c);
}

/** Concreto del patio de la bomba, con manchas de aceite. */
export function concreto(repetir: [number, number]): THREE.CanvasTexture {
  const [c, ctx] = lienzo(32, 32);
  ctx.fillStyle = '#7d7b74';
  ctx.fillRect(0, 0, 32, 32);
  ensuciar(ctx, 32, 32, 160, 'rgba(40,40,40,0.18)');
  ensuciar(ctx, 32, 32, 60, 'rgba(200,200,190,0.12)');
  ctx.fillStyle = 'rgba(20,20,25,0.35)';
  ctx.fillRect(9, 12, 6, 3);
  ctx.fillRect(11, 11, 3, 5);
  ctx.fillStyle = '#5f5d57';
  ctx.fillRect(0, 31, 32, 1);
  ctx.fillRect(31, 0, 1, 32);
  return textura(c, repetir);
}

/** Asfalto de la vía con la línea amarilla doble al centro. */
export function asfalto(repetir: [number, number]): THREE.CanvasTexture {
  const [c, ctx] = lienzo(32, 32);
  ctx.fillStyle = '#26282b';
  ctx.fillRect(0, 0, 32, 32);
  ensuciar(ctx, 32, 32, 140, 'rgba(70,70,75,0.4)');
  ctx.fillStyle = '#c9a63a';
  ctx.fillRect(0, 14, 20, 1);
  ctx.fillRect(0, 17, 20, 1);
  ctx.fillStyle = '#d8d6cc';
  ctx.fillRect(0, 1, 32, 1);
  ctx.fillRect(0, 30, 32, 1);
  return textura(c, repetir);
}

/** Reja de varillas: se ve lo que hay afuera, pero no se puede pasar. */
export function reja(): THREE.CanvasTexture {
  const [c, ctx] = lienzo(32, 32);
  ctx.clearRect(0, 0, 32, 32);
  for (let x = 1; x < 32; x += 4) {
    ctx.fillStyle = '#6a7078';
    ctx.fillRect(x, 0, 1, 32);
    ctx.fillStyle = '#4a4f56';
    ctx.fillRect(x + 1, 0, 1, 32);
  }
  for (const y of [3, 19]) {
    ctx.fillStyle = '#5a6068';
    ctx.fillRect(0, y, 32, 2);
  }
  ensuciar(ctx, 32, 32, 25, 'rgba(120,70,40,0.6)');
  return textura(c, [3, 4]);
}

/** Texto en un letrero: fondo, letras grandes y un borde. */
export function letrero(texto: string, fondo: string, color: string, w = 64, h = 24): THREE.CanvasTexture {
  const [c, ctx] = lienzo(w, h);
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = color;
  ctx.font = `bold ${Math.floor(h * 0.62)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, w / 2, h / 2 + 1);
  ctx.strokeStyle = color;
  ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
  return textura(c);
}

/** Frente de la nevera: vidrio con botellas de colores adentro. */
export function nevera(): THREE.CanvasTexture {
  const [c, ctx] = lienzo(32, 64);
  ctx.fillStyle = '#cfe4e8';
  ctx.fillRect(0, 0, 32, 64);
  const colores = ['#c24a3a', '#2f6b3a', '#d9b765', '#3f6d9a', '#e8e2d4', '#5a2a1a'];
  for (let fila = 0; fila < 5; fila++) {
    ctx.fillStyle = '#9aa8ac';
    ctx.fillRect(2, 6 + fila * 12 + 9, 28, 1);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = colores[(fila + i * 2) % colores.length]!;
      ctx.fillRect(3 + i * 5, 6 + fila * 12, 3, 9);
    }
  }
  ctx.fillStyle = '#6a7478';
  ctx.fillRect(0, 0, 32, 2);
  ctx.fillRect(15, 0, 1, 64);
  return textura(c);
}

/** Cara sencilla para las figuras: ojos y boca de pocos píxeles. */
export function cara(piel: string, ojos = '#141414', rara = false): THREE.CanvasTexture {
  const [c, ctx] = lienzo(8, 8);
  ctx.fillStyle = piel;
  ctx.fillRect(0, 0, 8, 8);
  ctx.fillStyle = ojos;
  ctx.fillRect(2, 3, 1, rara ? 2 : 1);
  ctx.fillRect(5, 3, 1, rara ? 2 : 1);
  ctx.fillStyle = rara ? '#2a0c0c' : 'rgba(80,40,30,0.7)';
  ctx.fillRect(rara ? 2 : 3, 6, rara ? 4 : 2, 1);
  return textura(c);
}

/** Reloj de pared que muestra la hora de la noche. Se repinta cuando cambia. */
export class RelojPared {
  readonly textura: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    const [c, ctx] = lienzo(32, 32);
    this.ctx = ctx;
    this.textura = textura(c);
    this.poner(22 * 60);
  }

  poner(minutos: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#efe9da';
    ctx.fillRect(0, 0, 32, 32);
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(16, 16, 14, 0, Math.PI * 2);
    ctx.stroke();
    const m = minutos % 60;
    const h = (minutos / 60) % 12;
    const aguja = (ang: number, largo: number, ancho: number) => {
      ctx.lineWidth = ancho;
      ctx.beginPath();
      ctx.moveTo(16, 16);
      ctx.lineTo(16 + Math.sin(ang) * largo, 16 - Math.cos(ang) * largo);
      ctx.stroke();
    };
    aguja((h / 12) * Math.PI * 2, 7, 2);
    aguja((m / 60) * Math.PI * 2, 11, 1);
    this.textura.needsUpdate = true;
  }
}

/** El costado del furgón de la lechera: franja azul, nombre y una vaquita de pocos píxeles. */
export function avisoLacteos(): THREE.CanvasTexture {
  const [c, ctx] = lienzo(128, 64);
  ctx.fillStyle = '#ece8dc';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#2f5f8a';
  ctx.fillRect(0, 48, 128, 10);
  ctx.fillStyle = '#7ab0d8';
  ctx.fillRect(0, 44, 128, 3);
  ctx.fillStyle = '#2f5f8a';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LÁCTEOS', 76, 20);
  ctx.fillText('LA VEGA', 76, 37);
  // Vaquita.
  ctx.fillStyle = '#f8f8f8';
  ctx.fillRect(8, 18, 22, 12);
  ctx.fillRect(28, 14, 8, 8);
  ctx.fillStyle = '#141414';
  ctx.fillRect(12, 20, 5, 4);
  ctx.fillRect(21, 24, 6, 4);
  ctx.fillRect(10, 30, 3, 6);
  ctx.fillRect(25, 30, 3, 6);
  ctx.fillRect(32, 16, 2, 2);
  ensuciar(ctx, 128, 64, 120, 'rgba(60,50,30,0.15)');
  return textura(c);
}

/** La cara del susto: pálida, cuencas hundidas, la boca estirada y el pelo mojado encima. */
export function caraSusto(): THREE.CanvasTexture {
  const [c, ctx] = lienzo(64, 80);
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 64, 80);
  // Cabeza alargada con sombra hacia los bordes.
  const piel = ctx.createRadialGradient(32, 36, 4, 32, 40, 34);
  piel.addColorStop(0, '#a8a894');
  piel.addColorStop(0.55, '#77796a');
  piel.addColorStop(1, '#1a1c16');
  ctx.fillStyle = piel;
  ctx.beginPath();
  ctx.ellipse(32, 40, 22, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cuencas hundidas.
  const cuenca = (x: number, y: number, rx: number, ry: number) => {
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx + 3);
    g.addColorStop(0, '#000');
    g.addColorStop(0.7, '#0a0a08');
    g.addColorStop(1, 'rgba(10,10,8,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx + 3, ry + 3, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  cuenca(22, 32, 7, 8);
  cuenca(43, 31, 7, 9);
  // Dos puntos de luz desiguales, como reflejo.
  ctx.fillStyle = '#e8e4d0';
  ctx.fillRect(23, 32, 2, 2);
  ctx.fillRect(42, 30, 1, 2);
  // Nariz apenas marcada.
  ctx.fillStyle = '#2a2a22';
  ctx.fillRect(30, 44, 2, 3);
  ctx.fillRect(34, 44, 2, 3);
  // Boca estirada hacia abajo, gritando.
  const boca = ctx.createRadialGradient(32, 60, 2, 32, 60, 12);
  boca.addColorStop(0, '#000');
  boca.addColorStop(0.8, '#120404');
  boca.addColorStop(1, '#3a2a22');
  ctx.fillStyle = boca;
  ctx.beginPath();
  ctx.ellipse(32, 60, 9, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8c0a4';
  for (const [x, y, h] of [[26, 49, 3], [29, 48, 4], [33, 48, 3], [36, 49, 4], [38, 51, 2]] as const) ctx.fillRect(x, y, 2, h);
  // Pelo mojado cayendo por encima.
  ctx.strokeStyle = '#060606';
  for (let i = 0; i < 26; i++) {
    const x = 8 + Math.random() * 48;
    const largo = 20 + Math.random() * 44;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 8, largo / 2, x + (x < 32 ? -3 : 3), largo);
    // El centro de la cara queda más despejado.
    if (Math.abs(x - 32) > 9 || largo < 26) ctx.stroke();
  }
  // Manchas y grietas.
  ensuciar(ctx, 64, 80, 260, 'rgba(20,24,16,0.35)');
  ctx.strokeStyle = 'rgba(30,10,10,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(14, 44);
  ctx.lineTo(18, 52);
  ctx.lineTo(16, 60);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
