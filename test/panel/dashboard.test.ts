import assert from 'node:assert/strict';
import { after, before, test, type TestContext } from 'node:test';
import { chromium, type Browser, type Page } from 'playwright';
import { seedDemo } from '../../prisma/seed-demo';
import { createDatabase } from '../../src/database/client';
import { startServer } from '../api/server';
import { testDatabaseUrl } from '../database';

const db = createDatabase(testDatabaseUrl());
let browser: Browser;
let server: Awaited<ReturnType<typeof startServer>>;

before(async () => {
  await seedDemo(db);
  server = await startServer();
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => {
  await browser?.close();
  await server?.close();
  await db.$disconnect();
});

async function openPanel(t: TestContext, width = 1366) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, locale: 'es-ES' });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(5000);
  await page.goto(server.origin + '/panel');
  await page.getByRole('heading', { name: 'Clientes', exact: true }).waitFor();
  return page;
}

function profile(page: Page) {
  return page.getByRole('region', { name: 'Ficha de cliente' });
}

function storedCard(code: string) {
  return db.customer.findFirstOrThrow({
    where: { cardCode: code, business: { slug: 'bruma-coffee' } },
    include: { movements: true },
  });
}

test('search by name or code, filter rewards and page through the directory', async (t) => {
  const page = await openPanel(t);
  const search = page.getByRole('searchbox', { name: 'Buscar clientes' });
  await page.getByRole('button', { name: 'Página siguiente' }).click();
  await page.getByText('BRU-012', { exact: true }).first().waitFor();
  await search.fill('lucia perez');
  await profile(page).getByRole('heading', { name: 'Lucía Pérez' }).waitFor();
  await search.fill('bru-004');
  await profile(page).getByRole('heading', { name: 'Daniel Martín' }).waitFor();
  assert.ok(await profile(page).getByRole('button', { name: 'Canjear' }).isDisabled());
  await search.fill('no-existe');
  await page.getByText('Sin resultados', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await page.getByLabel('Filtrar clientes').selectOption({ label: 'Con recompensa' });
  await page.getByText('BRU-005', { exact: true }).first().waitFor();
  assert.equal(await page.getByText('Ana García', { exact: true }).count(), 0);
});

test('one stamp unlocks redemption, cancellation writes nothing, confirmation and history persist', async (t) => {
  const page = await openPanel(t);
  const detail = profile(page);
  await detail.getByRole('heading', { name: 'Ana García' }).waitFor();
  const redeem = detail.getByRole('button', { name: 'Canjear' });
  assert.ok(await redeem.isDisabled());
  await detail.getByRole('button', { name: 'Añadir sello' }).click();
  await page
    .getByRole('status')
    .getByText(/Sello añadido/)
    .waitFor();
  assert.ok(await redeem.isEnabled());
  await redeem.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  assert.equal((await storedCard('BRU-001')).stampBalance, 8);
  await redeem.click();
  await dialog.getByRole('button', { name: 'Confirmar canje' }).click();
  await page
    .getByRole('status')
    .getByText(/Recompensa canjeada/)
    .waitFor();
  const updated = await storedCard('BRU-001');
  assert.equal(updated.stampBalance, 0);
  assert.equal(updated.rewardCycle, 2);
  assert.equal(updated.movements.length, 9);
  await page.reload();
  await profile(page).getByRole('heading', { name: 'Ana García' }).waitFor();
  assert.ok(await redeem.isDisabled());
  await detail.getByRole('button', { name: /Ver todo/ }).click();
  await page.getByRole('heading', { name: 'Historial', exact: true }).waitFor();
  await page.getByText('Recompensa canjeada', { exact: true }).first().waitFor();
  assert.equal(await page.getByText('Marcos Ruiz', { exact: true }).count(), 0);
});

test('a stale cycle refreshes the card without spending the second reward', async (t) => {
  const page = await openPanel(t);
  await page.getByText('Sara López', { exact: true }).first().click();
  const detail = profile(page);
  await detail.getByRole('button', { name: 'Canjear' }).click();
  const { id } = await storedCard('BRU-005');
  const first = await page.request.post(`${server.origin}/api/customers/${id}/redemptions`, {
    data: { expectedCycle: 1 },
  });
  assert.equal(first.status(), 201);
  await page.getByRole('button', { name: 'Confirmar canje' }).click();
  await page
    .getByRole('alert')
    .getByText(/ya se canjeó/i)
    .waitFor();
  const card = await storedCard('BRU-005');
  assert.equal(card.stampBalance, 8);
  assert.equal(card.movements.filter((m) => m.type === 'REDEEM').length, 1);
  assert.ok(await detail.getByRole('button', { name: 'Canjear' }).isEnabled());
});

test('a pending stamp blocks a duplicate click and an interrupted request is never retried', async (t) => {
  const page = await openPanel(t);
  await page.getByText('Daniel Martín', { exact: true }).first().click();
  let requests = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/stamps', async (route) => {
    requests++;
    await gate;
    // The server commits the stamp, but the client never receives the response.
    const recorded = await route.fetch();
    assert.equal(recorded.status(), 201);
    await route.abort();
  });
  const button = profile(page).getByRole('button', { name: 'Añadir sello' });
  const pending = page.waitForRequest('**/stamps');
  await button.click();
  await pending;
  try {
    assert.ok(await button.isDisabled());
  } finally {
    release();
  }
  await page
    .getByRole('alert')
    .getByText(/No se pudo confirmar/)
    .waitFor();
  assert.equal(requests, 1);
  assert.equal((await storedCard('BRU-004')).stampBalance, 1);
  await profile(page).getByText('1 de 8 sellos').waitFor();
});

test('switching shops clears customer data, history and filters, including after reload', async (t) => {
  const page = await openPanel(t);
  await page.getByRole('searchbox', { name: 'Buscar clientes' }).fill('BRU-003');
  await page.getByLabel('Negocio', { exact: true }).selectOption({ label: 'Studio Ámbar' });
  await profile(page).getByRole('heading', { name: 'Laura Sánchez' }).waitFor();
  await page.reload();
  await profile(page).getByRole('heading', { name: 'Corte gratis' }).waitFor();
  assert.equal(await page.getByText(/BRU-/).count(), 0);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await page.getByRole('heading', { name: 'Historial' }).waitFor();
  await page.getByLabel('Filtrar movimientos').selectOption({ label: 'Canjes' });
  await page.getByText('Recompensa canjeada', { exact: true }).first().waitFor();
  assert.equal(await page.getByText('Sello añadido', { exact: true }).count(), 0);
  assert.equal(await page.getByText(/BRU-/).count(), 0);
});

test('after expiry the merchant reopens the same shop without repeating the action', async (t) => {
  const page = await openPanel(t);
  await page.getByLabel('Negocio', { exact: true }).selectOption({ label: 'Studio Ámbar' });
  await profile(page).getByRole('heading', { name: 'Laura Sánchez' }).waitFor();
  await page.context().clearCookies();
  await profile(page).getByRole('button', { name: 'Añadir sello' }).click();
  await page.getByRole('main').getByRole('alert').waitFor();
  await page.getByRole('button', { name: 'Volver al panel' }).click();
  await profile(page).getByRole('heading', { name: 'Laura Sánchez' }).waitFor();
  await profile(page).getByText('4 de 5 sellos').waitFor();
});

test('the stamp card stays inside its panel on narrow screens', async (t) => {
  const page = await openPanel(t, 1024);
  await page.getByText('Marcos Ruiz', { exact: true }).first().click();
  for (const width of [1024, 375, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const fits = await profile(page).evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    );
    assert.ok(fits, `Card is clipped at ${width}px`);
  }
});

test('on a phone the directory opens a single card and returns without horizontal scrolling', async (t) => {
  const page = await openPanel(t, 375);
  await page.getByText('Marcos Ruiz', { exact: true }).first().click();
  await profile(page).getByRole('button', { name: 'Añadir sello' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole('button', { name: 'Volver a clientes' }).click();
  await page.getByRole('searchbox', { name: 'Buscar clientes' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
