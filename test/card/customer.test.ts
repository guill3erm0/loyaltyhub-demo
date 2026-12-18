import assert from 'node:assert/strict';
import { after, before, test, type TestContext } from 'node:test';
import { chromium, request, type Browser, type Page } from 'playwright';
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

async function visit(t: TestContext, path = '/tarjeta') {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, locale: 'es-ES' });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(5000);
  const response = await page.goto(server.origin + path);
  assert.equal(response?.status(), 200);
  return page;
}

async function expectText(page: Page, ...texts: string[]) {
  for (const text of texts)
    await page.getByRole('main').getByText(text, { exact: true }).first().waitFor();
}

test('a visit starts without a session and both demo roles are one click away', async (t) => {
  const page = await visit(t, '/');
  await page.getByRole('heading', { name: /Cada visita cuenta/i }).waitFor();
  assert.equal((await page.context().cookies()).length, 0);
  assert.equal(await page.locator('input').count(), 0);
  await page.getByRole('link', { name: 'Ver como cliente' }).click();
  await expectText(page, 'Ana García', '7 de 8 sellos');
  await page.getByRole('link', { name: 'LoyaltyHub' }).click();
  await page.getByRole('link', { name: 'Ver como negocio' }).click();
  await page.getByRole('heading', { name: 'Clientes', exact: true }).waitFor();
  assert.equal((await page.request.get(server.origin + '/api/customers')).status(), 200);
  await page.getByRole('link', { name: 'LoyaltyHub' }).click();
  await page.getByRole('heading', { name: /Cada visita cuenta/i }).waitFor();
});

test('both demo choices fit a phone screen', async (t) => {
  const page = await visit(t, '/');
  await page.setViewportSize({ width: 320, height: 640 });
  for (const name of ['Ver como negocio', 'Ver como cliente']) {
    const box = await page.getByRole('link', { name }).boundingBox();
    assert.ok(box && box.y + box.height <= 640 && box.height >= 44);
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('the card uses the server-assigned demo identity and offers no merchant actions', async (t) => {
  const page = await visit(t, '/tarjeta?customerId=forged&cardCode=BRU-005');
  await expectText(
    page,
    'Mi tarjeta',
    'Ana García',
    'BRU-001',
    'Bruma Coffee',
    'Café gratis',
    '7 de 8 sellos',
    'Te falta 1 sello',
  );
  assert.equal(await page.getByText('BRU-005').count(), 0);
  assert.equal(await page.getByRole('button', { name: /añadir sello|canjear/i }).count(), 0);
  assert.equal((await page.request.get(server.origin + '/api/customers')).status(), 403);
  const card = await page.request.get(server.origin + '/api/card');
  assert.equal(card.status(), 200);
  assert.equal((await card.json()).card.cardCode, 'BRU-001');
});

test('switching shops and reloading keep only the salon card', async (t) => {
  const page = await visit(t);
  await expectText(page, 'BRU-001');
  await page.getByLabel('Negocio', { exact: true }).selectOption({ label: 'Studio Ámbar' });
  await expectText(
    page,
    'Laura Sánchez',
    'AMB-001',
    'Studio Ámbar',
    'Corte gratis',
    '4 de 5 sellos',
  );
  await page.reload();
  await expectText(page, 'AMB-001', 'Laura Sánchez', 'Corte gratis');
  assert.equal(await page.getByText(/BRU-001|Ana García|Café gratis/).count(), 0);
});

test('the preview link fits on one line on mobile and tablet headers', async (t) => {
  const page = await visit(t, '/panel');
  const link = page.getByRole('link', { name: 'Ver como cliente' });
  await link.waitFor();
  for (const width of [320, 375, 780, 800, 860, 1024, 1130, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    const fits = await link.evaluate(
      (item) => item.clientHeight <= Math.ceil(parseFloat(getComputedStyle(item).lineHeight)),
    );
    assert.ok(fits, `Preview link wraps at ${width}px`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});

test('navigation from the salon dashboard and back restores its merchant session', async (t) => {
  const page = await visit(t, '/panel');
  await page.getByLabel('Negocio', { exact: true }).selectOption({ label: 'Studio Ámbar' });
  await page.getByRole('heading', { name: 'Laura Sánchez' }).waitFor();
  await page.getByRole('link', { name: 'Ver como cliente' }).click();
  await expectText(page, 'AMB-001', 'Corte gratis');
  await page.getByRole('link', { name: 'Ver como negocio' }).click();
  await page.getByRole('heading', { name: 'Clientes', exact: true }).waitFor();
  await page.getByRole('heading', { name: 'Laura Sánchez' }).waitFor();
  assert.equal((await page.request.get(server.origin + '/api/card')).status(), 403);
});

test('a failed refresh clears the card and retry restores the correct business', async (t) => {
  const page = await visit(t, '/tarjeta?negocio=studio-ambar');
  await expectText(page, 'AMB-001');
  await page.route('**/api/card', (route) => route.abort(), { times: 1 });
  await page.getByRole('button', { name: 'Actualizar tarjeta' }).click();
  await page.getByRole('main').getByRole('alert').waitFor();
  assert.equal(await page.getByText('AMB-001').count(), 0);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expectText(page, 'AMB-001', 'Corte gratis');
});

test('an expired or replaced session never shows a different card under the old business', async (t) => {
  const page = await visit(t, '/tarjeta?negocio=studio-ambar');
  await expectText(page, 'AMB-001');
  await page.context().clearCookies();
  await page.getByRole('button', { name: 'Actualizar tarjeta' }).click();
  await page.getByRole('main').getByRole('alert').waitFor();
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expectText(page, 'AMB-001');
  const res = await page.request.post(server.origin + '/api/demo/session', {
    data: { businessSlug: 'bruma-coffee', role: 'customer' },
  });
  assert.equal(res.status(), 200);
  await page.getByRole('button', { name: 'Actualizar tarjeta' }).click();
  await page.getByRole('main').getByRole('alert').waitFor();
  assert.equal(await page.getByText(/BRU-001|AMB-001/).count(), 0);
});

test('the display code can be copied and fits a narrow mobile viewport', async (t) => {
  const page = await visit(t);
  await expectText(page, 'BRU-001');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copiar código' }).click();
  await page.getByText('Código copiado').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'BRU-001');
  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const code = await page.getByRole('img', { name: 'Código de barras BRU-001' }).boundingBox();
    assert.ok(code && code.width > 140 && code.x >= 0 && code.x + code.width <= width);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});

test('refresh reflects actual merchant stamps, multiple rewards and a redemption with surplus', async (t) => {
  const page = await visit(t);
  await expectText(page, '7 de 8 sellos');
  const merchant = await request.newContext({ baseURL: server.origin });
  t.after(() => merchant.dispose());
  const auth = await merchant.post('/api/demo/session', {
    data: { businessSlug: 'bruma-coffee', role: 'business' },
  });
  assert.equal(auth.status(), 200);
  const { id } = await db.customer.findFirstOrThrow({
    where: { cardCode: 'BRU-001', business: { slug: 'bruma-coffee' } },
  });
  const path = '/api/customers/' + id;
  const refresh = () => page.getByRole('button', { name: 'Actualizar tarjeta' }).click();
  const stamp = async () =>
    assert.equal((await merchant.post(path + '/stamps', { data: {} })).status(), 201);
  await stamp();
  await refresh();
  await expectText(page, '8 de 8 sellos', '1 recompensa disponible');
  for (let i = 0; i < 8; i++) await stamp();
  await refresh();
  await expectText(page, '16 sellos acumulados', '2 recompensas disponibles');
  const redeem = async (expectedCycle: number) =>
    assert.equal(
      (await merchant.post(path + '/redemptions', { data: { expectedCycle } })).status(),
      201,
    );
  await redeem(1);
  await refresh();
  await expectText(page, '8 de 8 sellos', '1 recompensa disponible');
  await redeem(2);
  await refresh();
  await expectText(page, '0 de 8 sellos', 'Te faltan 8 sellos');
});
