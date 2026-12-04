import * as THREE from 'three';

/**
 * El filtro de La 80: se dibuja la escena a baja resolución en una textura y
 * después se pasa por un sombreador que le da el aspecto de una consola vieja
 * grabada en VHS: colores duros, sombras azuladas, grano, viñeta, tramado y
 * pocos colores. Además, los vértices tiemblan como en la PS1.
 */

const VERTICE = `
  #include <project_vertex>
  // Los vértices saltan a una rejilla: el temblor de las consolas viejas.
  // Solo a los que están bien delante de la cámara; los de atrás (w <= 0) o
  // casi pegados darían divisiones absurdas y voltearían los triángulos.
  if (gl_Position.w > 0.05) {
    vec2 rejilla = vec2(320.0, 180.0);
    vec2 ajustado = floor(gl_Position.xy / gl_Position.w * rejilla + 0.5) / rejilla * gl_Position.w;
    // Cerca de la cámara el temblor se desvanece en vez de cortarse de golpe.
    gl_Position.xy = mix(gl_Position.xy, ajustado, smoothstep(0.3, 1.5, gl_Position.w));
  }
`;

/** Aplica el temblor de vértices a todos los materiales de la escena. */
export function temblorPS1(raiz: THREE.Object3D): void {
  const hechos = new Set<THREE.Material>();
  raiz.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (hechos.has(m)) continue;
      hechos.add(m);
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', VERTICE);
      };
      m.needsUpdate = true;
    }
  });
}

/** Sombras duras y pixeladas: todo proyecta y recibe, menos el cielo. */
export function sombras(raiz: THREE.Object3D): void {
  raiz.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const plano = mesh.geometry.type === 'PlaneGeometry' || mesh.geometry.type === 'CircleGeometry';
    mesh.castShadow = !plano;
    mesh.receiveShadow = true;
  });
}

const FRAGMENTO = `
  uniform sampler2D tDiffuse;
  uniform float uTiempo;
  uniform float uMiedo;
  uniform float uBrillo;
  varying vec2 vUv;

  float bayer(vec2 p) {
    vec2 q = mod(floor(p), 4.0);
    float i = q.x + q.y * 4.0;
    // Matriz de Bayer 4x4 en orden de fila.
    if (i < 1.0) return 0.0; if (i < 2.0) return 8.0; if (i < 3.0) return 2.0; if (i < 4.0) return 10.0;
    if (i < 5.0) return 12.0; if (i < 6.0) return 4.0; if (i < 7.0) return 14.0; if (i < 8.0) return 6.0;
    if (i < 9.0) return 3.0; if (i < 10.0) return 11.0; if (i < 11.0) return 1.0; if (i < 12.0) return 9.0;
    if (i < 13.0) return 15.0; if (i < 14.0) return 7.0; if (i < 15.0) return 13.0; return 5.0;
  }

  void main() {
    vec2 d = vUv - 0.5;
    // Los colores se separan un poco hacia los bordes (y más cuando hay miedo).
    float ab = 0.0025 + uMiedo * 0.006;
    vec3 c;
    c.r = texture2D(tDiffuse, vUv + d * ab).r;
    c.g = texture2D(tDiffuse, vUv).g;
    c.b = texture2D(tDiffuse, vUv - d * ab).b;
    // El brillo del jugador aclara las sombras más que las luces.
    c = pow(max(c, 0.0), vec3(1.0 / (2.2 * uBrillo)));

    // Gradación: sombras frías y verdosas, luces cálidas, negros aplastados.
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c * vec3(0.78, 0.95, 1.08), c * vec3(1.08, 1.0, 0.86), smoothstep(0.15, 0.7, l));
    // Curva en S suave: más contraste sin que los oscuros se vuelvan negro puro.
    c = clamp(c, 0.0, 1.0);
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.55);
    c = c * 0.97 + 0.015;

    // Viñeta fuerte, que se cierra un poco con el miedo.
    c *= 1.0 - smoothstep(0.35 - uMiedo * 0.12, 1.0, length(d) * 1.35) * 0.72;

    // Grano de película.
    float n = fract(sin(dot(gl_FragCoord.xy + uTiempo * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
    c += (n - 0.5) * (0.05 + uMiedo * 0.05);

    // Pocos colores con tramado ordenado, como en la PS1.
    float b = bayer(gl_FragCoord.xy) / 16.0 - 0.5;
    c = floor(c * 24.0 + b + 0.5) / 24.0;

    // Líneas de barrido muy suaves.
    c *= 0.93 + 0.07 * mod(gl_FragCoord.y, 2.0);
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }
`;

export class Retro {
  private destino: THREE.WebGLRenderTarget;
  private escenaFinal = new THREE.Scene();
  private camaraFinal = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private material: THREE.ShaderMaterial;
  /** De 0 a 1: más grano, más viñeta y más color corrido en los momentos de miedo. */
  miedo = 0;
  private miedoObjetivo = 0;

  constructor(private readonly render: THREE.WebGLRenderer) {
    this.destino = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    this.material = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: this.destino.texture }, uTiempo: { value: 0 }, uMiedo: { value: 0 }, uBrillo: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FRAGMENTO,
      depthTest: false,
      depthWrite: false,
    });
    this.escenaFinal.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
  }

  set brillo(v: number) {
    this.material.uniforms['uBrillo']!.value = v;
  }

  tamano(w: number, h: number): void {
    this.destino.setSize(w, h);
  }

  /** Un golpe de miedo: el filtro se pone feo y vuelve despacio. */
  susto(): void {
    this.miedo = 1;
  }

  ponerTension(n: number): void {
    this.miedoObjetivo = n;
  }

  dibujar(escena: THREE.Scene, camara: THREE.Camera, t: number, dt: number): void {
    this.miedo += (this.miedoObjetivo * 0.35 - this.miedo) * Math.min(1, dt * 1.2);
    this.material.uniforms['uTiempo']!.value = t;
    this.material.uniforms['uMiedo']!.value = this.miedo;
    this.render.setRenderTarget(this.destino);
    this.render.render(escena, camara);
    this.render.setRenderTarget(null);
    this.render.render(this.escenaFinal, this.camaraFinal);
  }
}
