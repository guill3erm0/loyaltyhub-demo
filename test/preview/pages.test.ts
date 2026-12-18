import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium, type Page } from 'playwright';

const root = resolve('preview/out');
const home = 'https://example.test/loyaltyhub-demo/';
const mime: Record<string, string> = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};

// Serve the exact export under the project prefix. No app server or fallback routes.
async function openPreview(page: Page, errors: string[]) {
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const path = decodeURIComponent(url.pathname.slice(new URL(home).pathname.length));
    const file = resolve(root, path.endsWith('/') || !path ? path + 'index.html' : path);
    if (
      url.href.startsWith(home) &&
      file.startsWith(root + sep) &&
      ['GET', 'HEAD'].includes(route.request().method())
    ) {
      const body = await readFile(file).catch(() => null);
      if (body)
        return route.fulfill({
          body: route.request().method() === 'HEAD' ? undefined : body,
          contentType: mime[extname(file)] ?? 'application/octet-stream',
        });
    }
    errors.push(url.pathname);
    await route.abort();
  });
  await page.goto(home);
}

test('Pages runs without a server and isolates stamp, redemption and reset by tab', async (t) => {
  await readFile(resolve(root, 'index.html'));
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  const errors: string[] = [];
  await openPreview(page, errors);
  const link = (name: string) => page.getByRole('link', { name }).click();
  const action = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const expectText = (text: string) => page.getByText(text, { exact: true }).first().waitFor();
  await link('Ver como negocio');
  await expectText('7 de 8 sellos');
  await action('Añadir sello');
  await expectText('8 de 8 sellos');
  await link('Ver como cliente');
  await expectText('1 recompensa disponible');
  await page.reload();
  await expectText('8 de 8 sellos');
  const visitor = await context.newPage();
  await openPreview(visitor, errors);
  await visitor.getByRole('link', { name: 'Ver como cliente' }).click();
  await visitor.getByText('7 de 8 sellos').waitFor();
  await link('Ver como negocio');
  await action('Canjear');
  await action('Confirmar canje');
  await expectText('0 de 8 sellos');
  await action('Historial');
  await expectText('Recompensa canjeada');
  await page.getByLabel('Negocio', { exact: true }).selectOption({ label: 'Studio Ámbar' });
  await expectText('4 de 5 sellos');
  assert.equal(await page.getByText('BRU-001').count(), 0);
  await link('Ver como cliente');
  await expectText('AMB-001');
  await link('LoyaltyHub');
  await action('Reiniciar demo');
  await expectText('Demo reiniciada');
  await link('Ver como cliente');
  await expectText('7 de 8 sellos');
  assert.deepEqual(errors, []);
});
