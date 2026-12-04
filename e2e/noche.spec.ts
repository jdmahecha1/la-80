import { devices, expect, test, type Page } from '@playwright/test';

interface Gancho {
  jugador: { camara: { position: { x: number; y: number; z: number } }; mirarA: (x: number, y: number, z: number) => void };
  control: { tareaPendiente: string | null };
  usar?: (id: string) => void;
}
const mirar = (page: Page, x: number, y: number, z: number) =>
  page.evaluate(([a, b, c]) => (window as unknown as { __noche: Gancho }).__noche.jugador.mirarA(a!, b!, c!), [x, y, z]);

/** Juega la noche entera en modo veloz. `elegir` decide la opción según el texto de las opciones. */
async function jugarNoche(page: Page, elegir: (ops: string[]) => number, fotos: Record<string, string> = {}, pararEn?: string) {
  const tomadas = new Set<string>();
  for (let paso = 0; paso < 3000; paso++) {
    if (pararEn && (await page.evaluate(() => (window as unknown as { __noche: Gancho }).__noche.control.tareaPendiente)) === pararEn) return;
    if (await page.locator('#final-caja.visible').count()) return;
    const texto = (await page.locator('#sub-texto').textContent()) ?? '';
    for (const [clave, archivo] of Object.entries(fotos))
      if (!tomadas.has(clave) && texto.includes(clave)) {
        tomadas.add(clave);
        await page.screenshot({ path: `test-results/${archivo}` });
      }
    const ops = page.locator('#opciones button');
    const n = await ops.count();
    if (n && (await page.locator('#opciones').isVisible())) {
      const textos = await ops.allTextContents();
      await page.keyboard.press(String(elegir(textos) + 1));
    } else {
      const tarea = await page.evaluate(() => (window as unknown as { __noche: Gancho }).__noche.control.tareaPendiente);
      if (tarea && tarea === pararEn) return;
      if (tarea) await page.evaluate((t) => (window as unknown as { __noche: Gancho }).__noche.usar!(t), tarea);
    }
    await page.waitForTimeout(40);
  }
  throw new Error('La noche no terminó');
}

const prefiero = (lista: string[]) => (ops: string[]) => {
  for (const p of lista) {
    const i = ops.findIndex((o) => o.includes(p));
    if (i >= 0) return i;
  }
  return 0;
};

test('una noche cumpliendo el cuaderno termina en "Amanece"', async ({ page }) => {
  test.setTimeout(600_000);
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto('/?veloz');
  await page.getByRole('button', { name: 'Empezar el turno' }).click();
  let llamadas = 0;
  await jugarNoche(
    page,
    (ops) => {
      if (ops.some((o) => o.includes('Dejarlo sonar'))) return llamadas++ === 0 ? ops.findIndex((o) => o.includes('Dejarlo')) : ops.findIndex((o) => o.includes('Contestar'));
      return prefiero(['Soy la hija', 'Déjeme ver', 'Llamo una ambulancia', 'Se acabó', 'te paso agua', 'carné', 'prender la planta'])(ops);
    },
    {
      'Ese pito lo conozco': 'camion.png',
      'Huele a tierra mojada': 'blanco.png',
      'Descalza': 'nina.png',
      'La luz no': 'apagon.png',
      'Está aclarando': 'amanecer.png',
    },
  );
  await expect(page.locator('#final-titulo')).toHaveText('Amanece');
  await page.screenshot({ path: 'test-results/final.png' });
  expect(errores).toEqual([]);
  // El final queda guardado en la galería del inicio.
  await page.getByRole('button', { name: 'Volver a hacer el turno' }).click();
  await page.getByRole('button', { name: /Finales: 1 de 4/ }).click();
  await expect(page.locator('#lista-finales li.visto')).toHaveText(/Amanece/);
  await page.screenshot({ path: 'test-results/galeria.png' });
});

test('abrirle la reja a la niña termina en "Kilómetro 80"', async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto('/?veloz');
  await page.getByRole('button', { name: 'Empezar el turno' }).click();
  await jugarNoche(page, prefiero(['Ya te abro']));
  await expect(page.locator('#final-titulo')).toHaveText('Kilómetro 80');
});

test('caminando de verdad hasta el cuaderno se puede leer con E', async ({ page }) => {
  test.setTimeout(400_000);
  await page.goto('/?ligero');
  await page.getByRole('button', { name: 'Empezar el turno' }).click();
  await expect(page.locator('#tarea')).toContainText('cuaderno', { timeout: 180_000 });
  await mirar(page, -1.3, 1.6, -1.15);
  // Camina hasta quedar frente al mostrador (en un servidor lento tarda más).
  await page.keyboard.down('KeyW');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __noche: Gancho }).__noche.jugador.camara.position.z), { timeout: 60_000 })
    .toBeLessThan(-0.2);
  await page.keyboard.up('KeyW');
  await mirar(page, -1.3, 1.08, -1.15);
  await expect(page.locator('#apuntado')).toContainText('Cuaderno');
  await page.screenshot({ path: 'test-results/cuaderno-apuntado.png' });
  await page.keyboard.press('KeyE');
  await expect(page.locator('#sub-quien')).toHaveText('El cuaderno');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/cuaderno-leyendo.png' });
  // Con Q se puede releer lo que ya se leyó del cuaderno.
  await expect(page.locator('#pista-q')).toBeVisible();
  await page.keyboard.press('KeyQ');
  await expect(page.locator('#hoja')).toContainText('Turno de noche');
  await page.screenshot({ path: 'test-results/cuaderno-hoja.png' });
  await page.keyboard.press('KeyQ');
  await expect(page.locator('#hoja')).toBeHidden();
});

test('con la reja abajo, a la niña se le puede apuntar y hablar con E', async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto('/?veloz');
  await page.getByRole('button', { name: 'Empezar el turno' }).click();
  await jugarNoche(page, prefiero(['Soy la hija', 'Déjeme ver', 'Llame', 'Se acabó']), {}, 'nina');
  // Adentro, frente a la reja, mirando a la niña.
  await page.evaluate(() => {
    const j = (window as unknown as { __noche: Gancho }).__noche.jugador;
    j.camara.position.x = 0.4;
    j.camara.position.z = 2.9;
    j.mirarA(0.4, 0.95, 4.15);
  });
  // Esperar a que la mira se actualice con la nueva posición.
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/nina-apuntada.png' });
  await expect(page.locator('#apuntado')).toContainText('niña');
  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __noche: Gancho }).__noche.control.tareaPendiente)).toBeNull();
});

test('las opciones se guardan y el radio del mostrador suena con su boletín', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?veloz');
  await page.getByRole('button', { name: 'Opciones' }).click();
  await page.locator('#aj-brillo').fill('1.5');
  await page.locator('#aj-calidad').selectOption('baja');
  await page.screenshot({ path: 'test-results/opciones.png' });
  await page.getByRole('button', { name: 'Listo' }).click();
  await page.reload();
  await expect(page.locator('#aj-brillo')).toHaveValue('1.5');
  await expect(page.locator('#aj-calidad')).toHaveValue('baja');

  await page.getByRole('button', { name: 'Empezar el turno' }).click();
  await page.evaluate(() => (window as unknown as { __noche: Gancho }).__noche.usar!('radio'));
  await expect(page.locator('#aviso')).toContainText('Cordillera');
  await page.screenshot({ path: 'test-results/radio.png' });
});

test.describe('en un celular', () => {
  const { defaultBrowserType: _, ...celular } = devices['Pixel 7']!;
  test.use(celular);
  test('muestra que se juega en computador', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#solo-pc')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Empezar el turno' })).toBeHidden();
  });
});
