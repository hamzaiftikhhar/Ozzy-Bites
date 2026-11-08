import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, request, test, type Page } from '@playwright/test';

const API = 'http://localhost:8788';
const backend = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'backend');

function adminToken(): string {
  for (const file of ['.dev.vars', '.dev.vars.example']) {
    try {
      const m = /^ADMIN_IMPORT_TOKEN=(.+)$/m.exec(readFileSync(path.join(backend, file), 'utf8'));
      if (m) return m[1].trim();
    } catch {
      /* try next */
    }
  }
  throw new Error('ADMIN_IMPORT_TOKEN not found');
}

const seedMenu = () => JSON.parse(readFileSync(path.join(backend, 'seed', 'menu.json'), 'utf8'));

async function importMenu(mutate: (menu: any) => void) {
  const menu = seedMenu();
  mutate(menu);
  const ctx = await request.newContext();
  const res = await ctx.post(`${API}/api/admin/menu/import`, {
    headers: { Authorization: `Bearer ${adminToken()}` },
    data: menu,
  });
  expect(res.status()).toBe(200);
  await ctx.dispose();
}

function card(page: Page, name: string) {
  return page.locator('article').filter({ has: page.getByRole('heading', { name, exact: true }) }).first();
}

async function addSimple(page: Page, name: string) {
  await card(page, name).getByRole('button', { name: '+ Add' }).click();
  await page.getByRole('dialog', { name }).getByRole('button', { name: /Add to Bucket/ }).click();
}

async function closeCart(page: Page) {
  await page.getByRole('dialog', { name: 'Your bucket' }).getByRole('button', { name: 'Close', exact: true }).click();
}

test.describe.configure({ mode: 'serial' });

test('full ordering journey: menu → cart → OTP → checkout → confirmation → history', async ({ page }, testInfo) => {
  const phone = testInfo.project.name === 'mobile' ? '0300 5550002' : '0300 5550001';
  await importMenu(() => {}); // start from the seeded menu

  // 1–2. Visit the site and load the menu from the API.
  await page.goto('/menu');
  await expect(card(page, 'Deal 1')).toBeVisible({ timeout: 90_000 });
  await expect(card(page, 'Ozzy Injected Broast')).toContainText('from Rs. 840');

  // 3. Add items (simple item + sized item).
  await addSimple(page, 'Deal 1');
  await closeCart(page);
  await card(page, 'Ozzy Injected Broast').getByRole('button', { name: 'Select' }).click();
  const modal = page.getByRole('dialog', { name: 'Ozzy Injected Broast' });
  await modal.getByRole('button', { name: /Half/ }).click();
  await modal.getByRole('button', { name: 'Increase quantity' }).click();
  await modal.getByRole('button', { name: /Add to Bucket/ }).click();

  // 4. Update the cart locally (no backend calls for cart changes).
  const drawer = page.getByRole('dialog', { name: 'Your bucket' });
  await expect(drawer).toContainText('Ozzy Injected Broast (Half)');
  const apiCalls: string[] = [];
  page.on('request', (r) => {
    if (r.url().startsWith(API)) apiCalls.push(r.url());
  });
  await drawer.getByRole('button', { name: 'Increase Deal 1' }).click();
  await drawer.getByRole('button', { name: 'Decrease Deal 1' }).click();
  await drawer.getByRole('button', { name: 'Decrease Ozzy Injected Broast (Half)' }).click();
  await expect(drawer).toContainText('Rs. 2060'); // 610 + 1450
  expect(apiCalls).toEqual([]);
  await drawer.getByRole('button', { name: 'Checkout' }).click();

  // 5–6. Request and verify the WhatsApp OTP (mock provider shows the code in dev).
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  const login = page.getByTestId('phone-login');
  await login.locator('input[name="phone"]').fill(phone);
  await login.getByRole('button', { name: 'Send code on WhatsApp' }).click();
  const devOtp = (await page.getByTestId('dev-otp').locator('strong').textContent())!.trim();
  expect(devOtp).toMatch(/^\d{6}$/);
  await login.locator('input[name="otp"]').fill(devOtp);
  await login.getByRole('button', { name: /Verify/ }).click();
  await expect(page.getByTestId('verified-phone')).toHaveText(/\+92300555000\d/);

  // 7. Login survives a page refresh (HttpOnly cookie + /api/auth/me).
  await page.reload();
  await expect(page.getByTestId('verified-phone')).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/ozb_session|token/i);

  // 8. Delivery with a new address.
  await page.locator('main').getByRole('button', { name: 'Delivery', exact: true }).click();
  await page.locator('input[name="name"]').fill('E2E Customer');
  await page.locator('select[name="area"]').selectOption('Grand City');
  await page.locator('textarea[name="address_line_1"]').fill('House 7, Street 3, near the park');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('No online card charge')).toBeVisible();
  await page.getByRole('button', { name: /Cash on delivery/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();

  // 9–10. Submit and see the confirmation with server totals.
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page.getByTestId('order-confirmation')).toBeVisible({ timeout: 60_000 });
  const orderNumber = (await page.getByTestId('order-number').textContent())!.trim();
  expect(orderNumber).toMatch(/^OZ-[A-Z0-9]{6}$/);
  await expect(page.getByTestId('order-total')).toHaveText('Rs. 2060'); // free delivery over Rs. 1500
  await expect(page.getByTestId('order-status')).toContainText('Order placed');

  // 11. Order history.
  await page.goto('/track');
  await expect(page.getByTestId('order-history')).toContainText(orderNumber);
  await page.getByRole('link', { name: new RegExp(orderNumber) }).click();
  await expect(page.getByTestId('order-number')).toHaveText(orderNumber);
});

test('changed price and unavailable item are reported and fixable at checkout', async ({ page }, testInfo) => {
  const phone = testInfo.project.name === 'mobile' ? '0300 5550004' : '0300 5550003';
  await importMenu(() => {});
  await page.goto('/menu');
  await expect(card(page, 'Deal 1')).toBeVisible({ timeout: 90_000 });
  await addSimple(page, 'Deal 1');
  await closeCart(page);
  await addSimple(page, 'Deal 2');
  await page.getByRole('dialog', { name: 'Your bucket' }).getByRole('button', { name: 'Checkout' }).click();

  const login = page.getByTestId('phone-login');
  await login.locator('input[name="phone"]').fill(phone);
  await login.getByRole('button', { name: 'Send code on WhatsApp' }).click();
  const otp = (await page.getByTestId('dev-otp').locator('strong').textContent())!.trim();
  await login.locator('input[name="otp"]').fill(otp);
  await login.getByRole('button', { name: /Verify/ }).click();
  await expect(page.getByTestId('verified-phone')).toBeVisible();

  await page.locator('main').getByRole('button', { name: 'Dine In', exact: true }).click();
  await page.locator('input[name="name"]').fill('Price Watcher');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();

  // The restaurant changes the menu while the customer is checking out.
  await importMenu((menu) => {
    menu.items.find((i: any) => i.id === 101).price_minor = 65000; // Deal 1: 610 → 650
    menu.items.find((i: any) => i.id === 102).is_available = false; // Deal 2 sold out
  });

  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  const issues = page.getByTestId('cart-issues');
  await expect(issues).toContainText('Deal 1 now costs Rs. 650 (was Rs. 610)');
  await expect(issues).toContainText('Deal 2 is no longer available');

  await issues.getByRole('button', { name: 'Update my bucket' }).click();
  await expect(page.getByTestId('checkout-total')).toHaveText('Rs. 650');
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page.getByTestId('order-total')).toHaveText('Rs. 650', { timeout: 60_000 });

  await importMenu(() => {}); // restore
});
