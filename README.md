# La 80

Es tu primera noche cubriendo el turno de tu papá en La 80, una bomba de gasolina en el kilómetro 80 de una carretera de montaña. Él te dejó un cuaderno con cuatro reglas. Por esta vía anda desde hace años un carro blanco sin placas, y cada vez que aparece alguien no llega a su casa.

Terror corto en primera persona (20 a 30 minutos) con estética de consola vieja. Lo que decidas con cada persona que llega a la bomba cambia cómo termina la noche. Hay cuatro finales.

**[Jugar en el navegador](https://jdmahecha1.github.io/la-80/)**: gratis, sin instalar nada. Se juega en computador, con mouse y teclado. Mejor con audífonos.

![Los surtidores de La 80 de noche, con el camión de la leche parqueado](docs/captura.png)

## Cómo se juega

| Tecla | Qué hace |
|---|---|
| Mouse | Mirar |
| W A S D | Caminar |
| E o clic | Usar lo que tienes en la mira |
| Espacio | Pasar el diálogo |
| 1 2 3 4 | Elegir qué decir o hacer |
| Q | Releer el cuaderno de tu papá |
| Esc | Pausa |

Arriba a la izquierda siempre está tu tarea, y un rombo amarillo te señala dónde hacerla.

## Cómo está hecho

- **Three.js + TypeScript + Vite.**
- **Nada se descarga:**
  - la bomba, los carros y las personas se arman con geometría en el código;
  - las texturas se pintan en canvas;
  - todo el sonido (viento, voces, teléfono, el latido) se genera con Web Audio.
- **El aspecto de consola vieja** sale de un filtro propio: baja resolución, pocos colores con tramado, grano, viñeta y el temblor de los vértices.
- **La historia es un grafo de nodos en `src/historia`**, separado de la escena. Las pruebas recorren miles de noches al azar para comprobar que todas llegan a un final y que los cuatro finales se pueden alcanzar.
- **Pruebas de punta a punta con Playwright** que juegan la noche completa antes de publicar.

```bash
npm install
npm run dev        # servidor local
npm test           # pruebas de la historia
npm run test:e2e   # la noche completa en el navegador
```

## Créditos

Historia, código, arte y sonido: toriikarii.

## Licencia

Todos los derechos reservados. Ver [LICENSE](LICENSE).
