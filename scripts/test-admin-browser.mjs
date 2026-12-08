#!/usr/bin/env node
// Browser smoke tests against an isolated database. Run after `npm run build`.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const root = process.cwd();
const tmp = await mkdtemp(path.join(tmpdir(), 'kp-browser-'));
const port = 3600 + Math.floor(Math.random() * 500);
const base = `http://127.0.0.1:${port}`;
const env = { ...process.env, NODE_ENV: 'production', DATABASE_URL: '', DATABASE_SSL: '', PGLITE_DATA_DIR: path.join(tmp, 'db'), MEDIA_STORAGE_DIR: path.join(tmp, 'media'), SECURITY_SECRET: 'browser-test-secret-at-least-32-characters-long', ADMIN_EMAIL: 'browser@test.local', ADMIN_PASSWORD: 'BrowserTestPass123', DB_AUTO_MIGRATE: 'false', TRUST_PROXY: 'false' };
let server, browser, logs = '';
try {
  for (const script of ['lib/db/migrate.ts', 'lib/db/bootstrap-admin.ts']) {
    execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', script], { cwd: root, env, stdio: 'pipe' });
  }
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', process.env.TEST_DEV_SERVER ? 'dev' : 'start', '-p', String(port), '-H', '127.0.0.1'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', chunk => { logs += chunk; });
  server.stderr.on('data', chunk => { logs += chunk; });
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw new Error(`Server exited: ${logs}`);
    try { if ((await fetch(`${base}/api/health`)).ok) { ready = true; break; } } catch { /* starting */ }
    await delay(500);
  }
  if (!ready) throw new Error(`Server not ready: ${logs}`);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 320, height: 800 } });
  const page = await context.newPage();
  let tileFailure = false;
  const tilePng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
  await page.route('https://tile.openstreetmap.org/**', route => tileFailure ? route.abort() : route.fulfill({ status: 200, contentType: 'image/png', body: tilePng }));
  const errors = [];
  page.on('pageerror', e => { errors.push(`${page.url()}: ${e.message}`); if (process.env.TEST_DEV_SERVER) console.error(e.stack); });
  await page.goto(`${base}/admin/login`);
  await page.locator('#admin-email').fill(env.ADMIN_EMAIL);
  await page.locator('#admin-password').fill(env.ADMIN_PASSWORD);
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/admin/dashboard');
  try { await page.locator('main h1').waitFor({ timeout: 10000 }); } catch (error) { console.error('URL:', page.url(), 'BODY:', await page.locator('body').innerText(), 'ERRORS:', errors, 'LOGS:', logs); throw error; }
  const routes = ['dashboard', 'projects', 'units', 'media', 'content', 'inquiries', 'visits', 'reports', 'users', 'audit', 'settings', 'profile'];
  const locales = [['fa', 'دری', 'rtl'], ['en', 'EN', 'ltr'], ['ps', 'پښتو', 'rtl']];
  for (const [locale, label, dir] of locales) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await page.waitForFunction(([l,d]) => document.documentElement.lang === l && document.documentElement.dir === d, [locale, dir]);
    for (const route of routes) {
      await page.goto(`${base}/admin/${route}`);
      await page.locator('main h1').waitFor();
      await page.waitForFunction(([l,d]) => document.documentElement.lang === l && document.documentElement.dir === d, [locale, dir]);
      const overflow = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
      assert.ok(overflow.scroll <= overflow.width + 1, `${locale}/${route}: document overflow ${JSON.stringify(overflow)}`);
      console.log(`✓ 320px ${locale}/${route}`);
    }
    await page.goto(`${base}/admin/projects`);
    await page.getByRole('button', { name: locale === 'en' ? 'New project' : locale === 'fa' ? 'پروژه جدید' : 'نوې پروژه', exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), `${locale}/project dialog overflows`);
    if (process.env.BROWSER_SCREENSHOT_DIR && locale === 'fa') await page.screenshot({ path: path.join(process.env.BROWSER_SCREENSHOT_DIR, 'project-fa.png') });
    await dialog.getByRole('button', { name: locale === 'en' ? 'Close' : locale === 'fa' ? 'بستن' : 'تړل', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    const menu = page.getByRole('button', { name: locale === 'en' ? 'Open menu' : locale === 'fa' ? 'بازکردن منو' : 'مینو خلاصول' });
    await menu.click();
    await page.locator('nav').filter({ has: page.locator('a[href="/admin/dashboard"]') }).last().waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'visible' });
  }
  // A fresh database has no fictional unit inventory. Exercise a real record,
  // then verify that a sold unit is visible but cannot be selected.
  const adminData = await page.evaluate(async () => {
    const projects = await (await fetch('/api/admin/projects')).json();
    const session = await (await fetch('/api/admin/auth/session', { method: 'POST' })).json();
    return { projectId: projects.projects.find(project => project.code === 'KP-101').id, csrf: session.csrfToken };
  });
  // Scheduling fixture exists only in this isolated test database.
  const visitDate = new Date(Date.now() + (24 * 60 + 270) * 60000).toISOString().slice(0, 10);
  const visitWeekday = new Date(`${visitDate}T00:00:00Z`).getUTCDay();
  await page.goto(`${base}/admin/visits`);
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByRole('button', { name: 'Scheduling settings' }).click();
  await page.locator('form select').first().locator(`option[value="${adminData.projectId}"]`).waitFor({ state: "attached" });
  await page.locator('form select').first().selectOption(String(adminData.projectId));
  const weekdayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][visitWeekday];
  await page.getByLabel(weekdayName, { exact: true }).check();
  await page.getByLabel('Start time', { exact: true }).fill('09:00');
  await page.getByLabel('End time', { exact: true }).fill('12:00');
  await page.getByLabel('Slot length (minutes)').fill('60');
  await page.getByLabel('Project capacity per overlapping time').fill('1');
  await page.getByLabel('Maximum overlapping visits per staff member (all projects)').fill('1');
  await page.getByLabel('Enable requests').check();
  await page.getByRole('button', { name: 'Save schedule' }).click();
  await page.getByRole('status').getByText('Saved').waitFor();
  await page.evaluate(() => { localStorage.setItem('kp-lang', 'en'); });
  await page.goto(`${base}/visit?project=KP-101&lang=en`);
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Preferred date').fill(visitDate);
  await page.getByLabel('Preferred time').locator('option[value="09:00"]').waitFor({ state: 'attached' });
  await page.getByLabel('Preferred time').selectOption('09:00');
  await page.getByLabel('Full name').fill('Browser Visit Fixture');
  await page.getByLabel('Phone number').fill('+93700111111');
  await page.getByRole('button', { name: 'Send visit request' }).click();
  await page.getByText('Your request was received and is pending review.', { exact: false }).waitFor();
  const trackingCode = await page.locator('input[readonly]').inputValue();
  assert.equal(trackingCode.length, 43);
  await page.getByRole('button', { name: 'Check status' }).click();
  await page.getByText('Pending', { exact: false }).last().waitFor();
  for (const [language, direction] of [['en', 'ltr'], ['fa', 'rtl'], ['ps', 'rtl']]) {
    await page.goto(`${base}/visit?lang=${language}`);
    await page.waitForFunction(([lang, dir]) => document.documentElement.lang === lang && document.documentElement.dir === dir, [language, direction]);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `visit ${language} mobile overflow`);
  }
  await page.goto(`${base}/admin/visits`);
  await page.getByText('Browser Visit Fixture', { exact: false }).first().click();
  const visitDialog = page.getByRole('dialog', { name: 'Visit bookings' });
  await visitDialog.waitFor();
  const staffValue = await visitDialog.getByLabel('Assigned sales employee').locator('option').nth(1).getAttribute('value');
  assert.ok(staffValue); await visitDialog.getByLabel('Assigned sales employee').selectOption(staffValue);
  page.once('dialog', dialog => dialog.accept());
  await visitDialog.getByRole('button', { name: 'Confirm visit' }).click();
  await visitDialog.getByText('Confirmed', { exact: false }).first().waitFor();
  await visitDialog.getByRole('link', { name: /Related inquiry/ }).click();
  await page.waitForURL('**/admin/inquiries?portal=*');
  await page.getByRole('dialog').getByText('Browser Visit Fixture', { exact: false }).first().waitFor();
  await page.goto(`${base}/admin/visits`);
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await page.locator('input[type=month]').fill(visitDate.slice(0, 7));
  const dayButton = page.getByRole('button', { name: new RegExp(`^${Number(visitDate.slice(-2))}\\s+1$`) });
  await dayButton.waitFor(); await dayButton.click();
  await page.getByText('Browser Visit Fixture', { exact: false }).first().waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), 'visit calendar mobile overflow');
  await page.goto(`${base}/visit?lang=en`);
  await page.getByLabel('Private tracking code').fill(trackingCode);
  await page.getByRole('button', { name: 'Check status' }).click();
  await page.getByText('Confirmed', { exact: false }).last().waitFor();
  console.log('✓ Visit policy, mobile form, private tracking and staff confirmation in three languages');

  await page.evaluate(() => { sessionStorage.setItem('kp-brand-intro-v2', 'seen'); localStorage.setItem('kp-lang', 'en'); });
  await page.goto(base);
  const selector = page.locator('#residence-selector');
  await selector.getByText('No units have been recorded for this project yet.', { exact: false }).waitFor();
  const created = await page.evaluate(async ({ projectId }) => {
    const { csrfToken: csrf } = await (await fetch('/api/admin/auth/session', { method: 'POST' })).json();
    const response = await fetch('/api/admin/units', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify({ projectId, code: 'TEST-PRIVATE', floor: 2, areaSqm: 100, pricePerSqm: 1250, status: 'available', notes: 'not public' }) });
    return { status: response.status, body: await response.json() };
  }, adminData);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const { id } = created.body;
  await page.reload();
  const unit = selector.getByRole('button', { name: /TEST-PRIVATE/ });
  await unit.waitFor();
  await unit.click();
  await selector.getByText('125,000.00', { exact: false }).first().waitFor();
  const sold = await page.evaluate(async ({ id }) => {
    const { csrfToken } = await (await fetch('/api/admin/auth/session', { method: 'POST' })).json();
    const post = async body => fetch('/api/admin/sales-workflow', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify(body) });
    const reserved = await post({ action: 'reserve', unitId: id, name: 'Test Buyer', phone: '+93700000000', expiresAt: '2100-01-01T00:00:00.000Z' });
    const reservation = (await reserved.json()).result.id;
    await post({ action: 'confirm', id: reservation });
    return (await post({ action: 'convert', id: reservation, amountMinor: 12500000, downPaymentMinor: 3125000, months: 12, firstDueDate: '2027-01-31', currency: 'USD', contractReference: 'BROWSER-CONTRACT' })).status;
  }, { id });
  assert.equal(sold, 200);
  await page.reload();
  await unit.waitFor();
  assert.equal(await unit.isDisabled(), true);
  console.log('✓ Public inventory empty, recorded, calculated, and sold states');
  for (const [language, direction] of [['fa', 'rtl'], ['en', 'ltr'], ['ps', 'rtl']]) {
    await page.evaluate(language => localStorage.setItem('kp-lang', language), language);
    await page.reload();
    await page.waitForFunction(([language, direction]) => document.documentElement.lang === language && document.documentElement.dir === direction, [language, direction]);
    await unit.waitFor();
    assert.equal(await unit.isDisabled(), true);
    const overflow = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, elements: [...document.querySelectorAll('body *')].map(el => ({tag: el.tagName, class: String(el.className).slice(0,160), right: el.getBoundingClientRect().right, left: el.getBoundingClientRect().left})).filter(el => el.right > document.documentElement.clientWidth + 1 || el.left < -1).slice(0, 12) }));
    assert.ok(overflow.scroll <= overflow.width + 1, `public ${language} overflow ${JSON.stringify(overflow)}`);
    console.log(`✓ Public inventory ${language} at 320px`);
  }
  await page.evaluate(async ({ projectId }) => {
    localStorage.setItem('kp-admin-lang', 'en');
    const { csrfToken } = await (await fetch('/api/admin/auth/session', { method: 'POST' })).json();
    const response = await fetch('/api/admin/units', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify({ projectId, code: 'UI-TEST', floor: 2, areaSqm: 80, status: 'available' }) });
    if (!response.ok) throw new Error('Unable to create UI test unit');
  }, adminData);
  const imageId = await page.evaluate(async ({ projectId }) => {
    const { csrfToken } = await (await fetch('/api/admin/auth/session', { method: 'POST' })).json();
    const canvas = document.createElement('canvas'); canvas.width = 900; canvas.height = 600;
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const form = new FormData(); form.set('file', blob, 'unit-test.png'); form.set('projectId', String(projectId)); form.set('approved', 'true');
    const response = await fetch('/api/admin/media', { method: 'POST', headers: { 'x-csrf-token': csrfToken }, body: form });
    if (!response.ok) throw new Error(`Unable to upload UI test image: ${response.status} ${await response.text()}`);
    return (await response.json()).id;
  }, adminData);
  await page.goto(`${base}/admin/units`);
  const row = page.getByRole('row').filter({ hasText: 'UI-TEST' });
  await row.getByRole('button', { name: 'Edit' }).click();
  const editor = page.getByRole('dialog');
  await editor.getByLabel('Choose project media').selectOption(String(imageId));
  await editor.getByLabel('Unit images and plans').selectOption('plan');
  await editor.getByRole('button', { name: 'Attach', exact: true }).click();
  await editor.getByRole('button', { name: 'Detach', exact: true }).waitFor();
  await editor.getByRole('button', { name: 'Close', exact: true }).click();
  await page.evaluate(() => localStorage.setItem('kp-lang', 'en'));
  await page.goto(base);
  await selector.getByRole('button', { name: /UI-TEST/ }).click();
  await selector.getByText('Floor plan', { exact: true }).waitFor();
  await page.goto(`${base}/admin/units`);
  await row.getByRole('button', { name: 'Edit' }).click();
  await editor.getByRole('button', { name: 'Detach', exact: true }).click();
  await editor.getByText('No images attached.').waitFor();
  await editor.getByRole('button', { name: 'Close', exact: true }).click();
  console.log('✓ Browser unit media attach, public display and detach');
  await row.getByRole('button', { name: 'Sales workflow' }).click();
  const workflow = page.getByRole('dialog');
  await workflow.getByLabel('Customer name').fill('UI Buyer');
  await workflow.getByLabel('Phone').fill('+93700000000');
  await workflow.getByLabel('Reservation expires at').fill('2100-01-01T10:00');
  await workflow.getByRole('button', { name: 'Reserve', exact: true }).click();
  await workflow.getByRole('button', { name: 'Confirm reservation' }).click();
  await workflow.getByLabel('Agreed price').fill('10000.25');
  await workflow.getByLabel('Down payment').fill('2500.07');
  await workflow.getByLabel('Contract reference').fill('UI-CONTRACT');
  await workflow.getByLabel('First installment date (Gregorian)').fill('2027-01-31');
  page.once('dialog', dialog => dialog.accept());
  await workflow.getByRole('button', { name: 'Complete sale' }).click();
  await workflow.getByLabel('Amount received').waitFor();
  await workflow.getByLabel('Amount received').fill('2500.07');
  await workflow.getByLabel('Payment date').fill('2026-12-03T10:00');
  await workflow.getByLabel('Payment reference').fill('UI-PAYMENT');
  page.once('dialog', dialog => dialog.accept());
  await workflow.getByRole('button', { name: 'Record payment' }).click();
  await workflow.getByText(/UI-PAYMENT/).waitFor();
  await workflow.getByText('Installment schedule', { exact: true }).waitFor();
  await workflow.getByLabel('Refund amount').fill('2500.07');
  await workflow.getByLabel('Refund date').fill('2026-12-04T10:00');
  await workflow.getByLabel('Refund reference').fill('UI-REFUND');
  await workflow.getByLabel('Refund reason').fill('Reconciled refund');
  page.once('dialog', dialog => dialog.accept());
  await workflow.getByRole('button', { name: 'Record completed refund' }).click();
  await workflow.getByText(/UI-REFUND/).waitFor();
  const confirmAndReason = async dialog => { if (dialog.type() === 'prompt') await dialog.accept('Contract cancelled'); else await dialog.accept(); };
  page.on('dialog', confirmAndReason);
  await workflow.getByRole('button', { name: 'Void sale entry' }).click();
  await workflow.getByText('Previous / voided sales').waitFor();
  page.off('dialog', confirmAndReason);
  console.log('✓ Browser reservation, sale, schedule, refund and void workflow');
  await workflow.getByRole('button', { name: 'Close', exact: true }).click();
  // Home page: CMS slideshow/video failure fallback, verified project data and links.
  await page.evaluate(() => localStorage.setItem('kp-lang', 'en'));
  const cms = await page.evaluate(async () => {
    const { csrfToken } = await (await fetch('/api/admin/auth/session', { method: 'POST' })).json();
    const save = value => fetch('/api/admin/content', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify({ key: 'hero', locale: 'en', published: true, value }) });
    const invalid = await save({ slides: [{ title: 'Unsafe', video: 'https://example.com/video.mp4' }] });
    const valid = await save({ slides: [
      { title: 'Managed first slide', subtitle: 'First', image: '/images/project-placeholder.svg', video: '/api/media/file/videos/1234.mp4', ctaLabel: '', ctaHref: '' },
      { title: 'Managed second slide', subtitle: 'Second', image: '', video: '', ctaLabel: '', ctaHref: '' },
    ] });
    return { invalid: invalid.status, valid: valid.status, body: await valid.text() };
  });
  assert.equal(cms.invalid, 400); assert.equal(cms.valid, 200, cms.body);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base);
  await page.locator('#hero h1').getByText('Managed first slide').waitFor();
  await page.getByRole('button', { name: 'Next slide' }).click();
  await page.locator('#hero h1').getByText('Managed second slide').waitFor();
  assert.equal(await page.locator('#hero').getByText('Concept illustration · not an actual project').count(), 1, 'generic fallback is clearly labeled');
  assert.ok((await page.locator('#hero img').getAttribute('src')).includes('architectural-hero-concept'));
  await page.getByRole('button', { name: 'Previous slide' }).click();
  await page.locator('#hero h1').getByText('Managed first slide').waitFor();
  assert.equal(await page.locator('#hero').getByText('Concept illustration · not an actual project').count(), 0, 'managed media is not labeled as the generic fallback');
  await page.locator('#hero video').waitFor({ state: 'detached', timeout: 10000 });
  assert.equal(await page.locator('#hero img').count(), 1, 'video error keeps image fallback');
  await page.getByRole('button', { name: 'Pause slideshow' }).click();
  assert.equal(await page.getByRole('button', { name: 'Play slideshow' }).count(), 1);
  await page.getByRole('button', { name: 'Play slideshow' }).click();
  await page.locator('#featured-projects h2').click();
  await page.mouse.move(1200, 850);
  await page.locator('#hero h1').getByText('Managed second slide').waitFor({ state: 'attached', timeout: 11000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.locator('#hero h1').getByText('Managed first slide').waitFor();
  assert.equal(await page.locator('#hero video').count(), 0, 'reduced motion disables video');
  const publicProjects = await (await page.request.get(`${base}/api/public/projects`)).json();
  const cards = page.locator('#featured-projects article');
  assert.equal(await cards.count(), Math.min(4, publicProjects.projects.length));
  for (let i = 0; i < await cards.count(); i++) {
    const project = publicProjects.projects[i];
    assert.ok((await cards.nth(i).innerText()).includes(project.name.en));
    assert.equal(await cards.nth(i).locator('a').first().getAttribute('href'), `/projects/${project.slug}?lang=en`);
  }
  assert.ok(publicProjects.projects.some(project => project.image.startsWith('/api/media/file/images/')));
  await page.locator('#gallery button[aria-label^="View media:"]').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.ok(publicProjects.projects.filter(project => project.id !== 'KP-101').every(project => project.image === '/images/project-placeholder.svg'), 'seed renders are not public project photos');
  const conceptLabels = { fa: 'تصویر نمونه با هوش مصنوعی؛ پروژه واقعی نیست', en: 'AI concept image · not the actual project', ps: 'د مصنوعي ځیرکتیا بېلګه؛ اصلي پروژه نه ده' };
  const sampleCodes = new Set(['KP-101', 'KP-204', 'KP-309', 'KP-415']);
  for (const [i, project] of publicProjects.projects.slice(0, 4).entries()) {
    const card = cards.nth(i);
    const shouldUseConcept = sampleCodes.has(project.id) && project.image === '/images/project-placeholder.svg';
    if (shouldUseConcept) {
      assert.ok((await card.locator('img').getAttribute('src')).includes(`${project.id.toLowerCase()}-concept.jpg`));
      assert.equal(await card.getByText(conceptLabels.en).count(), 1);
    } else if (project.image !== '/images/project-placeholder.svg') {
      assert.ok((await card.locator('img').getAttribute('src')).includes(project.image), 'approved image takes precedence');
      assert.equal(await card.getByText(conceptLabels.en).count(), 0);
    }
  }
  for (const width of [320, 768, 1440]) for (const [language, direction] of [['fa', 'rtl'], ['en', 'ltr'], ['ps', 'rtl']]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(language => localStorage.setItem('kp-lang', language), language);
    await page.reload();
    await page.waitForFunction(([language, direction]) => document.documentElement.lang === language && document.documentElement.dir === direction, [language, direction]);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `home overflow ${language} ${width}`);
    assert.ok(await page.locator('#featured-projects h2').isVisible());
    for (const project of publicProjects.projects.filter(project => sampleCodes.has(project.id) && project.image === '/images/project-placeholder.svg')) {
      for (const section of ['#featured-projects', '#communities']) {
        const card = page.locator(`${section} article`).filter({ hasText: project.name[language] });
        assert.equal(await card.getByText(conceptLabels[language]).count(), 1, `${section} ${language} concept label`);
        const image = card.locator('img').first();
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(el => el.decode());
        assert.ok((await image.getAttribute('src')).includes(`${project.id.toLowerCase()}-concept.jpg`));
      }
    }
  }
  const detailFixtures = await page.evaluate(async ({ projectId, imageId }) => {
    const { csrfToken } = await (await fetch('/api/admin/auth/session', { method: 'POST' })).json();
    const post = async (url, body, method = 'POST') => {
      const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify(body) });
      const json = await response.json(); if (!response.ok) throw new Error(`${url} ${response.status}: ${JSON.stringify(json)}`); return json;
    };
    const project = (await (await fetch(`/api/admin/projects/${projectId}`)).json()).project;
    await post(`/api/admin/projects/${projectId}`, { ...project, latitude: 34.55, longitude: 69.2, locationVerified: true, confirmLocationChange: true, district: { fa: 'ناحیه آزمایشی', en: 'Fixture District', ps: 'ازمایښتي سیمه' }, features: { fa: ['آسانسور آزمایشی'], en: ['Test elevator'], ps: ['ازمایښتي لفټ'] } }, 'PATCH');
    const allProjects = await (await fetch('/api/admin/projects')).json();
    const second = allProjects.projects.find(item => item.code === 'KP-204');
    await post(`/api/admin/projects/${second.id}`, { ...second, latitude: 34.57, longitude: 69.22, locationVerified: true, confirmLocationChange: true, status: 'presale', district: { fa: 'منطقه دوم', en: 'Second District', ps: 'دویمه سیمه' } }, 'PATCH');
    const building = await post('/api/admin/inventory-structure', { type: 'building', projectId, name: 'Browser Tower' });
    const floor = await post('/api/admin/inventory-structure', { type: 'floor', buildingId: building.id, number: 2 });
    await post('/api/admin/inventory-structure', { type: 'floor', buildingId: building.id, number: 3 });
    const available = await post('/api/admin/units', { projectId, code: 'PROJECT-PAGE-1', buildingId: building.id, floorId: floor.id, floor: 2, areaSqm: 100, bedrooms: 2, pricePerSqm: 1250, status: 'available' });
    await post('/api/admin/unit-media', { action: 'add', unitId: available.id, mediaId: imageId, kind: 'plan' });
    const reserved = await post('/api/admin/units', { projectId, code: 'PROJECT-PAGE-2', buildingId: building.id, floorId: floor.id, floor: 2, areaSqm: 80, status: 'available' });
    await post('/api/admin/sales-workflow', { action: 'reserve', unitId: reserved.id, name: 'Private Fixture Name', phone: '+93700000000', expiresAt: '2100-01-01T00:00:00.000Z' });
    await post('/api/admin/media', { projectId, kind: 'video', url: 'https://example.test/video', approved: true, alt: { fa: '', en: '', ps: '' } });
    return { available: available.id, building: building.id, floor: floor.id };
  }, { projectId: adminData.projectId, imageId });
  await page.evaluate(() => localStorage.setItem('kp-lang', 'en'));
  await page.goto(base);
  const explorer = page.locator('#residence-selector');
  await explorer.getByRole('heading', { name: 'Browser Tower' }).waitFor();
  await explorer.getByRole('button', { name: /Floor 2.*2 recorded units/ }).click();
  assert.equal(await explorer.getByRole('combobox', { name: 'Building', exact: true }).inputValue(), String(detailFixtures.building));
  assert.equal(await explorer.getByRole('combobox', { name: 'Floor', exact: true }).inputValue(), String(detailFixtures.floor));
  assert.equal(await explorer.getByRole('button', { name: /PROJECT-PAGE-1/ }).count(), 1);
  assert.equal(await explorer.getByRole('button', { name: /PROJECT-PAGE-2/ }).count(), 1);
  await explorer.getByRole('button', { name: 'Available 1', exact: true }).click();
  assert.equal(await explorer.getByRole('button', { name: /PROJECT-PAGE-2/ }).count(), 0);
  await explorer.getByRole('button', { name: /Floor 3.*No units recorded/ }).click();
  assert.equal(await explorer.getByRole('button', { name: /PROJECT-PAGE-1/ }).count(), 0, 'an empty recorded floor must not invent apartments');
  await explorer.getByRole('button', { name: 'Refresh inventory' }).click();
  await explorer.getByRole('button', { name: /Floor 3.*No units recorded/ }).waitFor();
  console.log('✓ Home inventory: recorded building and floor explorer, status filters, empty floor and refresh');
  await page.locator('#communities').scrollIntoViewIfNeeded();
  const mapPanel = page.locator('#communities').getByRole('region', { name: 'Kabul project map' });
  await mapPanel.locator('.leaflet-marker-icon').first().waitFor();
  assert.equal(await mapPanel.locator('.leaflet-marker-icon').count(), 2);
  assert.ok(await page.getByRole('link', { name: 'OpenStreetMap' }).count());
  const marker = mapPanel.getByRole('button', { name: 'Kabul Plaza Ansari' });
  await marker.focus(); await page.keyboard.press('Enter');
  const selectedMap = page.locator('#communities [aria-live="polite"]');
  await selectedMap.getByText('Kabul Plaza Ansari').waitFor();
  assert.ok((await selectedMap.getByRole('link', { name: 'Project details' }).getAttribute('href')).includes('kp-101-kabul-plaza-ansari'));
  assert.ok((await selectedMap.getByRole('link', { name: 'Get directions' }).getAttribute('href')).includes('34.55%2C69.2'));
  assert.equal(await selectedMap.locator('img').count(), 1);
  const zoom = page.getByRole('button', { name: 'Zoom in' });
  await zoom.waitFor({ state: 'visible' }); await zoom.click();
  await page.getByLabel('District', { exact: true }).selectOption('district:Second District');
  await page.waitForFunction(() => document.querySelectorAll('#communities .leaflet-marker-icon').length === 1);
  assert.equal(await mapPanel.locator('.leaflet-marker-icon').getAttribute('title'), 'Kabul Plaza Wazir Akbar Khan');
  await page.getByRole('button', { name: 'Active · Now Selling', exact: true }).click();
  assert.equal(await mapPanel.locator('.leaflet-marker-icon').count(), 0);
  await page.getByRole('button', { name: 'All Communities', exact: true }).click();
  await page.getByLabel('District', { exact: true }).selectOption('missing');
  await page.getByText('No verified locations match these filters.').waitFor();
  assert.equal(await mapPanel.locator('.leaflet-marker-icon').count(), 0);
  await page.getByLabel('District', { exact: true }).selectOption('');
  tileFailure = true;
  await page.reload();
  await page.locator('#communities').scrollIntoViewIfNeeded();
  await page.getByText('The map could not be loaded. Use the project list below or try again.').waitFor({ timeout: 20000 });
  await page.locator('#communities').getByRole('button', { name: 'Show on map' }).first().click();
  await selectedMap.getByRole('link', { name: 'Project details' }).waitFor();
  tileFailure = false;
  await page.getByRole('button', { name: 'Try map again' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).waitFor({ state: 'visible' });
  await page.waitForFunction(() => !document.querySelector('button[aria-label="Zoom in"]')?.disabled);
  for (const [language, direction, label] of [['fa', 'rtl', 'منطقه'], ['en', 'ltr', 'District'], ['ps', 'rtl', 'سیمه']]) {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.evaluate(language => localStorage.setItem('kp-lang', language), language);
    await page.reload(); await page.waitForFunction(([l,d]) => document.documentElement.lang === l && document.documentElement.dir === d, [language, direction]);
    await page.locator('#communities').scrollIntoViewIfNeeded();
    assert.equal(await page.getByLabel(label, { exact: true }).count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `map overflow ${language}`);
  }
  const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await touchContext.route('https://tile.openstreetmap.org/**', route => route.fulfill({ status: 200, contentType: 'image/png', body: tilePng }));
  await touchContext.addInitScript(() => localStorage.setItem('kp-lang', 'en'));
  const touchPage = await touchContext.newPage();
  await touchPage.goto(base); await touchPage.locator('#communities').scrollIntoViewIfNeeded();
  const touchMarker = touchPage.locator('.leaflet-marker-icon[title="Kabul Plaza Ansari"]');
  await touchMarker.waitFor(); await touchMarker.tap();
  await touchPage.locator('#communities [aria-live="polite"]').getByText('Kabul Plaza Ansari').waitFor();
  const mapBox = await touchPage.locator('.kp-map-container').boundingBox();
  const panePosition = () => touchPage.locator('.leaflet-map-pane').evaluate(el => el.style.transform);
  const beforePan = await panePosition();
  const client = await touchContext.newCDPSession(touchPage);
  const x = mapBox.x + mapBox.width / 2, y = mapBox.y + mapBox.height / 2;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 70, y: y + 20 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touchPage.waitForFunction(previous => document.querySelector('.leaflet-map-pane')?.style.transform !== previous, beforePan);
  await touchContext.close();
  console.log('✓ Verified map markers, keyboard, touch tap/pan, district/status filters, list, tiles failure and retry, three mobile locales');
  await page.evaluate(() => localStorage.setItem('kp-lang', 'en'));
  await page.goto(base);
  await cards.first().locator('a').first().click();
  await page.waitForURL('**/projects/**');
  await page.locator('#hero').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('main:visible h1').first().innerText(), publicProjects.projects[0].name.en);
  await page.getByRole('button', { name: 'Inquire about a project' }).click();
  await page.locator('#project-inquiry:visible').waitFor();
  assert.match(await page.locator('#project-inquiry:visible').innerText(), new RegExp(publicProjects.projects[0].id));
  await page.getByText('Test elevator', { exact: true }).waitFor();
  assert.ok((await page.locator('iframe[title="Verified project location"]').getAttribute('src')).includes('34.55'));
  assert.equal(await page.getByRole('link', { name: /Open project video/ }).getAttribute('href'), 'https://example.test/video');
  await page.locator('section:visible').filter({ hasText: 'Project media' }).getByRole('button', { name: /View media:/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 0);
  const inventorySection = page.locator('#residence-selector:visible');
  await inventorySection.getByRole('button', { name: /PROJECT-PAGE-1/ }).waitFor();
  await inventorySection.getByRole('combobox', { name: 'Building', exact: true }).selectOption(String(detailFixtures.building));
  await inventorySection.getByRole('combobox', { name: 'Floor', exact: true }).selectOption(String(detailFixtures.floor));
  assert.equal(await inventorySection.getByRole('button', { name: /PROJECT-PAGE-1/ }).count(), 1);
  assert.match(await inventorySection.getByRole('button', { name: /PROJECT-PAGE-2/ }).innerText(), /Reserved/);
  await inventorySection.getByRole('button', { name: /PROJECT-PAGE-1/ }).click();
  await inventorySection.getByText('Floor plan', { exact: true }).waitFor();
  await inventorySection.getByText('125,000.00', { exact: false }).first().waitFor();
  await inventorySection.getByRole('button', { name: 'Ask about this unit' }).click();
  assert.match(await page.locator('#project-inquiry:visible').innerText(), /PROJECT-PAGE-1/);
  const form = page.locator('#project-inquiry:visible form');
  await form.getByLabel('Full name').fill('Browser Buyer');
  await form.getByLabel('Phone').fill('+93700000000');
  await form.getByLabel('Message').fill('Please contact me about this unit.');
  await form.getByRole('button', { name: 'Send request' }).click();
  await form.getByText('Your request was received.').waitFor();
  const enquiries = await page.evaluate(async ({ projectId }) => (await (await fetch(`/api/admin/inquiries?projectId=${projectId}&q=Browser%20Buyer`)).json()), adminData);
  assert.equal(enquiries.inquiries.length, 1);
  assert.equal(enquiries.inquiries[0].projectId, adminData.projectId);
  assert.equal(enquiries.inquiries[0].metadata.unitId, detailFixtures.available);
  assert.match(enquiries.inquiries[0].subject, /Unit PROJECT-PAGE-1/);
  await page.getByRole('button', { name: 'Request a visit', exact: true }).first().click();
  assert.equal(await form.getByLabel('Request type').inputValue(), 'visit');
  await inventorySection.getByRole('combobox', { name: 'Building', exact: true }).selectOption('');
  await inventorySection.getByRole('button', { name: /TEST-PRIVATE/ }).click();
  assert.match(await inventorySection.getByRole('button', { name: /TEST-PRIVATE/ }).innerText(), /Sold/);
  assert.ok(!(await page.locator('main:visible').innerText()).includes('Private Fixture Name'));
  for (const project of publicProjects.projects) {
    await page.goto(`${base}/projects/${project.slug}?lang=en`);
    assert.equal(await page.locator('main:visible h1').innerText(), project.name.en);
    assert.ok((await page.locator('link[rel="canonical"]').getAttribute('href')).includes(`/projects/${project.slug}?lang=en`));
    const hero = page.locator('main:visible section').first();
    if (sampleCodes.has(project.id) && project.image === '/images/project-placeholder.svg') {
      assert.equal(await hero.getByText(conceptLabels.en).count(), 1);
      const image = hero.locator('img');
      assert.ok((await image.getAttribute('src')).includes(`${project.id.toLowerCase()}-concept.jpg`));
      await image.evaluate(el => el.decode());
      assert.equal(await page.locator('main:visible section').nth(2).locator('img[src*="-concept.jpg"]').count(), 0, 'concepts are not presented as gallery evidence');
    } else if (project.image !== '/images/project-placeholder.svg') {
      assert.ok((await hero.locator('img').getAttribute('src')).includes(project.image));
      assert.equal(await hero.getByText(conceptLabels.en).count(), 0);
    }
  }
  for (const width of [320, 768, 1440]) for (const [language, direction] of [['fa', 'rtl'], ['en', 'ltr'], ['ps', 'rtl']]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/projects/${publicProjects.projects[0].slug}?lang=${language}`);
    await page.waitForFunction(([language, direction]) => document.documentElement.lang === language && document.documentElement.dir === direction, [language, direction]);
    assert.equal(await page.locator('main:visible h1').innerText(), publicProjects.projects[0].name[language]);
    assert.ok((await page.title()).includes(publicProjects.projects[0].name[language]));
    assert.ok((await page.locator('link[rel="canonical"]').getAttribute('href')).includes(`?lang=${language}`));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `project overflow ${language} ${width}`);
    const placeholderProject = publicProjects.projects.find(project => sampleCodes.has(project.id) && project.image === '/images/project-placeholder.svg');
    if (placeholderProject) {
      await page.goto(`${base}/projects/${placeholderProject.slug}?lang=${language}`);
      const hero = page.locator('main:visible section').first();
      assert.equal(await hero.getByText(conceptLabels[language]).count(), 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `concept detail overflow ${language} ${width}`);
    }
  }
  await page.goto(`${base}/projects/${publicProjects.projects[0].id}?lang=en`);
  await page.waitForURL(`**/projects/${publicProjects.projects[0].slug}?lang=en`);
  console.log('✓ All project slugs, code redirect, localized SEO and layouts; structure, statuses, plans, calculator, map, media and linked inquiry');
  const missing = await page.request.get(`${base}/projects/NOT-A-PROJECT`);
  assert.ok([200, 404].includes(missing.status()));
  assert.match(await missing.text(), /noindex/);
  await page.goto(`${base}/about`);
  await page.waitForFunction(() => document.documentElement.lang === 'en');
  await page.locator('main:visible h1').waitFor();
  assert.ok(await page.getByRole('link', { name: 'What we do' }).count());
  console.log('✓ Home CMS carousel, video fallback, reduced motion, 3 languages and 3 widths, project routes and contact');
  // Isolated synthetic media: 120 images exercise bounded DOM; WebM is recorded in-browser and is not a project photograph.
  const galleryFixture = await page.evaluate(async ({ projectId, imageId }) => {
    const csrf = (await (await fetch('/api/admin/auth/session', { method: 'POST' })).json()).csrfToken;
    const headers = { 'x-csrf-token': csrf };
    const patch = async (id, body) => { const r = await fetch(`/api/admin/media/${id}`, { method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw Error(await r.text()); };
    const canvas = document.createElement('canvas'); canvas.width = 80; canvas.height = 60;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#559978'; ctx.fillRect(0, 0, 80, 60);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const ids = [];
    for (let i = 0; i < 120; i++) {
      const form = new FormData(); form.set('file', blob, `synthetic-${i}.png`); form.set('projectId', String(projectId)); form.set('approved', 'true'); form.set('alt', JSON.stringify({ fa: `نمونه ${i}`, en: `Synthetic image ${i}`, ps: `بېلګه ${i}` }));
      const r = await fetch('/api/admin/media', { method: 'POST', headers, body: form }); if (!r.ok) throw Error(await r.text()); ids.push((await r.json()).id);
    }
    await patch(ids[0], { category: 'exterior', credit: 'Synthetic test credit' });
    await patch(ids[1], { category: 'lobby' });
    if (!MediaRecorder.isTypeSupported('video/webm;codecs=vp8')) throw Error('WebM VP8 recording unavailable');
    const chunks = []; const stream = canvas.captureStream(10); const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise(resolve => { recorder.onstop = resolve; }); recorder.start();
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#448866' : '#559978'; ctx.fillRect(0, 0, 80, 60); await new Promise(resolve => setTimeout(resolve, 120)); }
    recorder.stop(); await stopped; stream.getTracks().forEach(track => track.stop());
    const form = new FormData(); form.set('file', new Blob(chunks, { type: 'video/webm' }), 'synthetic.webm'); form.set('projectId', String(projectId)); form.set('approved', 'true'); form.set('alt', JSON.stringify({ fa: 'ویدیوی آزمایشی', en: 'Synthetic video', ps: 'ازمایښتي ویډیو' }));
    const r = await fetch('/api/admin/media', { method: 'POST', headers, body: form }); if (!r.ok) throw Error(await r.text()); const videoId = (await r.json()).id;
    await patch(videoId, { category: 'construction', posterMediaId: imageId });
    return { ids, videoId };
  }, { projectId: adminData.projectId, imageId });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/admin/media?projectId=${adminData.projectId}`);
  const mediaCard = page.locator('div').filter({ has: page.getByText('synthetic-0.png', { exact: true }) }).filter({ has: page.getByRole('button', { name: 'Edit media' }) }).last();
  await mediaCard.getByRole('button', { name: 'Edit media' }).click();
  const editMedia = page.getByRole('dialog', { name: 'Edit media' });
  await editMedia.getByLabel('Category').selectOption('interior');
  await editMedia.getByLabel('Credit and usage rights').fill('Synthetic rights');
  await editMedia.getByRole('button', { name: 'Save', exact: true }).click();
  await editMedia.waitFor({ state: 'hidden' });
  await page.goto(base);
  const gallery = page.locator('#gallery'); await gallery.scrollIntoViewIfNeeded();
  let tiles = gallery.locator('button[aria-label^="View media:"]');
  assert.equal(await tiles.count(), 24, 'large gallery renders only the initial page');
  assert.ok((await gallery.locator('img').first().getAttribute('src')).includes('.thumb.webp'));
  assert.match(await gallery.locator('img').first().getAttribute('srcset'), /640w.*900w/);
  await gallery.getByRole('button', { name: 'Masonry', exact: true }).click();
  assert.equal(await gallery.getByRole('button', { name: 'Masonry', exact: true }).getAttribute('aria-pressed'), 'true');
  await gallery.getByRole('button', { name: 'Show more' }).click(); assert.ok(await tiles.count() > 24);
  await gallery.getByLabel('Category').selectOption('interior'); assert.equal(await tiles.count(), 1);
  await gallery.getByRole('button', { name: 'View media: Synthetic image 0' }).click();
  let modal = page.getByRole('dialog', { name: 'View media' }); await modal.waitFor();
  assert.ok(await modal.getByText('Credit: Synthetic rights').count());
  await modal.getByRole('button', { name: 'Zoom in' }).click(); assert.equal(await modal.getByRole('button', { name: 'Zoom out' }).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape'); assert.equal(await modal.count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'View media: Synthetic image 0');
  await gallery.getByLabel('Category').selectOption('');
  await gallery.getByLabel('Project').selectOption('KP-204');
  await gallery.getByText('No approved media matches this selection.').waitFor();
  await gallery.getByLabel('Project').selectOption('KP-101');
  await gallery.getByRole('button', { name: 'View media: Synthetic image 0' }).click();
  modal = page.getByRole('dialog', { name: 'View media' });
  await page.keyboard.press('ArrowRight'); await modal.getByText('Synthetic image 1', { exact: true }).waitFor();
  await page.keyboard.press('ArrowLeft'); await modal.getByText('Synthetic image 0', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await gallery.getByLabel('Category').selectOption('construction');
  await gallery.getByRole('button', { name: 'View media: Synthetic video' }).click();
  modal = page.getByRole('dialog', { name: 'View media' });
  const player = modal.locator('video'); assert.ok((await player.getAttribute('poster')).endsWith('.thumb.webp'));
  assert.equal(await player.getAttribute('autoplay'), null); assert.equal(await player.getAttribute('preload'), 'none');
  await player.evaluate(async video => { video.muted = true; await video.play(); });
  await page.waitForFunction(() => document.querySelector('[data-gallery-modal] video')?.currentTime > 0);
  await page.keyboard.press('Escape');
  await page.route('**/api/media/file/videos/**', route => route.abort());
  await gallery.getByRole('button', { name: 'View media: Synthetic video' }).click();
  await page.getByRole('dialog', { name: 'View media' }).locator('video').evaluate(video => { video.load(); });
  await page.getByText('This video could not be played.').waitFor();
  await page.keyboard.press('Escape'); await page.unroute('**/api/media/file/videos/**');
  const touchGalleryContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await touchGalleryContext.addInitScript(() => localStorage.setItem('kp-lang', 'en'));
  const mobileGalleryPage = await touchGalleryContext.newPage(); await mobileGalleryPage.goto(base);
  const mg = mobileGalleryPage.locator('#gallery'); await mg.scrollIntoViewIfNeeded();
  await mg.getByRole('button', { name: 'View media: Synthetic image 0' }).tap();
  const mobileModal = mobileGalleryPage.getByRole('dialog', { name: 'View media' });
  const touchClient = await touchGalleryContext.newCDPSession(mobileGalleryPage);
  await touchClient.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 400 }] });
  await touchClient.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100, y: 400 }] });
  await touchClient.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mobileModal.getByText('Synthetic image 1', { exact: true }).waitFor();
  await touchGalleryContext.close();
  assert.ok(galleryFixture.videoId > 0);
  console.log('✓ Advanced gallery admin metadata, filters, bounded 120-image rendering, lightbox keyboard/zoom/focus/touch, WebM playback/poster');
  // Synthetic comparison inventory in this isolated database, including two projects.
  await page.goto(`${base}/compare?lang=en`);
  const comparisonFixture = await page.evaluate(async ({ projectId }) => {
    const csrfToken = (await (await fetch('/api/admin/auth/session', { method: 'POST' })).json()).csrfToken;
    const projects = (await (await fetch('/api/admin/projects')).json()).projects;
    const other = projects.find(project => project.code === 'KP-204');
    const created = [];
    for (let i = 0; i < 5; i++) {
      const response = await fetch('/api/admin/units', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify({ projectId: i === 3 ? other.id : projectId, code: `CMP-${i}`, floor: 1, areaSqm: 100 + i * 10, bedrooms: 2, bathrooms: 1, pricePerSqmMinor: 125000 + i * 10000, status: 'available', notes: 'SECRET COMPARISON FIXTURE' }) });
      const body = await response.json(); if (!response.ok) throw new Error(JSON.stringify(body)); created.push(body.id);
    }
    return { ids: created, firstSlug: projects.find(project => project.id === projectId).slug, otherSlug: other.slug };
  }, adminData);
  await page.evaluate(() => { localStorage.setItem('kp-lang', 'en'); localStorage.removeItem('kp-comparison-v1'); });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${base}/compare?lang=en`);
  await page.getByText('Concept illustration only', { exact: false }).first().waitFor();
  assert.equal(await page.locator('img[src*="/images/samples/"]').count(), 2);
  await page.goto(`${base}/projects/${comparisonFixture.firstSlug}?lang=en`);
  const unitCard = code => page.locator('#residence-selector:visible button').filter({ hasText: `Unit ${code}` }).locator('..');
  for (const code of ['CMP-0', 'CMP-1', 'CMP-2']) { await unitCard(code).getByRole('button', { name: 'Add to compare' }).click(); }
  await page.goto(`${base}/projects/${comparisonFixture.otherSlug}?lang=en`);
  await unitCard('CMP-3').getByRole('button', { name: 'Add to compare' }).click();
  await page.goto(`${base}/projects/${comparisonFixture.firstSlug}?lang=en`);
  await unitCard('CMP-4').getByRole('button', { name: 'Add to compare' }).click();
  await page.getByText('You can compare up to four apartments.').waitFor();
  await page.locator('#residence-selector:visible').getByRole('link', { name: /Compare/ }).click();
  await page.locator('table').getByText('CMP-3', { exact: true }).waitFor();
  assert.equal(await page.locator('table thead button').count(), 4);
  assert.ok((await page.locator('table').innerText()).includes('$125,000.00'));
  assert.ok((await page.locator('table').innerText()).includes('$50,000.00'));
  assert.ok(!((await page.locator('table').innerText()).includes('SECRET COMPARISON')));
  const sharedLink = await page.getByLabel('Copy comparison link').inputValue();
  assert.ok(sharedLink.includes('ids=') && !sharedLink.includes('SECRET'));
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => { window.__copiedComparison = value; } } }); });
  await page.getByRole('button', { name: 'Copy comparison link' }).click();
  await page.getByText('Link copied').waitFor();
  assert.equal(await page.evaluate(() => window.__copiedComparison), sharedLink);
  const sharedPage = await context.newPage(); await sharedPage.goto(sharedLink);
  await sharedPage.locator('table').getByText('CMP-3', { exact: true }).waitFor();
  await sharedPage.close();
  await page.evaluate(() => { window.__comparisonPrinted = false; window.print = () => { window.__comparisonPrinted = true; }; });
  await page.getByRole('button', { name: 'Print', exact: true }).click();
  await page.waitForFunction(() => window.__comparisonPrinted === true);
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('header').first().isVisible(), false);
  const printedPdf = await page.pdf({ format: 'A4', landscape: true, printBackground: true });
  assert.ok(printedPdf.length > 3000); await page.emulateMedia({ media: 'screen' });
  await page.locator('table thead button').last().click();
  await page.waitForFunction(() => document.querySelectorAll('table thead button').length === 3);
  const linked = page.getByRole('link', { name: 'View apartment', exact: true }).first();
  await linked.click(); await page.locator('#residence-selector:visible button[aria-pressed="true"]').filter({ hasText: 'CMP-0' }).waitFor();
  for (const [language, direction] of [['en', 'ltr'], ['fa', 'rtl'], ['ps', 'rtl']]) {
    await page.goto(`${base}/compare?lang=${language}`);
    await page.waitForFunction(([l, d]) => document.documentElement.lang === l && document.documentElement.dir === d, [language, direction]);
    await page.locator('table').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `comparison ${language} mobile overflow`);
  }
  await page.goto(`${base}/compare?lang=en`); await page.locator('table').waitFor();
  const reservation = await page.evaluate(async unitId => {
    const csrfToken = (await (await fetch('/api/admin/auth/session', { method: 'POST' })).json()).csrfToken;
    const r = await fetch('/api/admin/sales-workflow', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify({ action: 'reserve', unitId, name: 'Synthetic Buyer', phone: '+93700123456', expiresAt: '2100-01-01T00:00:00.000Z' }) }); return { status: r.status, id: (await r.json()).result?.id };
  }, comparisonFixture.ids[0]);
  assert.equal(reservation.status, 200); await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await page.locator('table').getByText('Reserved', { exact: true }).waitFor();
  const saleStatus = await page.evaluate(async id => {
    const csrfToken = (await (await fetch('/api/admin/auth/session', { method: 'POST' })).json()).csrfToken;
    const post = async body => { const r = await fetch('/api/admin/sales-workflow', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify(body) }); return r.status; };
    const confirm = await post({ action: 'confirm', id });
    const convert = await post({ action: 'convert', id, amountMinor: 12500000, downPaymentMinor: 5000000, months: 18, currency: 'USD', contractReference: 'SYNTHETIC-COMPARE', firstDueDate: '2030-01-01' });
    return { confirm, convert };
  }, reservation.id);
  assert.deepEqual(saleStatus, { confirm: 200, convert: 200 });
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await page.locator('table').getByText('Sold', { exact: true }).waitFor();
  await page.route('**/api/public/compare?**', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await page.getByText('Could not verify current information.', { exact: false }).waitFor();
  assert.equal(await page.locator('table').count(), 0);
  await page.unroute('**/api/public/compare?**');
  console.log('✓ Comparison: four-unit limit, cross-project selection, prices, shared link, print, fresh status, failure and mobile locales');
  // Additional tablet and desktop layout coverage for every admin section and
  // major public routes, each in all three locales. Fixtures remain isolated.
  for (const width of [390, 768, 1024, 1440]) for (const [language, direction] of [['fa', 'rtl'], ['en', 'ltr'], ['ps', 'rtl']]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(language => { localStorage.setItem('kp-admin-lang', language); localStorage.setItem('kp-lang', language); }, language);
    for (const route of routes) {
      await page.goto(`${base}/admin/${route}`);
      await page.locator('main h1').waitFor();
      await page.waitForFunction(([l, d]) => document.documentElement.lang === l && document.documentElement.dir === d, [language, direction]);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `admin ${route} ${language} ${width} overflow`);
    }
    for (const route of ['/', '/about', `/projects/${comparisonFixture.firstSlug}?lang=${language}`, `/visit?lang=${language}`, `/compare?lang=${language}`]) {
      await page.goto(`${base}${route}`);
      await page.locator('main:visible').first().waitFor();
      await page.waitForFunction(([l, d]) => document.documentElement.lang === l && document.documentElement.dir === d, [language, direction]);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `public ${route} ${language} ${width} overflow`);
    }
    console.log(`✓ ${width}px ${language}: 12 admin and 5 public routes`);
  }
  const noticeContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await noticeContext.addInitScript(() => {
    sessionStorage.setItem('kp-brand-intro-v2', 'seen'); localStorage.setItem('kp-lang', 'en');
    const original = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...args) => original(fn, ms === 12000 ? 1200 : ms === 45000 ? 3000 : ms, ...args);
  });
  const noticePage = await noticeContext.newPage();
  await noticePage.goto(base); await noticePage.locator('#communities input[type=search]').focus();
  await delay(1600);
  assert.equal(await noticePage.getByRole('complementary', { name: 'Explore Kabul Plaza' }).count(), 0, 'suggestion must not interrupt typing');
  await noticePage.locator('#communities input[type=search]').blur();
  const notice = noticePage.getByRole('complementary', { name: 'Explore Kabul Plaza' });
  await notice.waitFor({ timeout: 5000 });
  const suggestionHref = await notice.getByRole('link', { name: 'View project' }).getAttribute('href');
  assert.ok(publicProjects.projects.some(project => suggestionHref === `/projects/${project.slug}?lang=en`), 'suggestion points to a published project');
  await notice.getByRole('button', { name: 'Dismiss project suggestions' }).click();
  await noticePage.reload(); await delay(4500);
  assert.equal(await noticePage.getByRole('complementary', { name: 'Explore Kabul Plaza' }).count(), 0, 'dismissal persists for the browser session');
  await noticeContext.close();
  console.log('✓ Project suggestion: published data, no interruption while typing, dismissal');
  const brandContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  const brandPage = await brandContext.newPage();
  await brandPage.goto(`${base}/admin/login`);
  assert.equal(await brandPage.locator('[data-brand-intro]').count(), 0, 'admin login must not be covered by public intro');
  await brandPage.goto(`${base}/about`);
  const intro = brandPage.locator('[data-brand-intro]');
  await intro.waitFor();
  assert.ok(await intro.getByRole('img', { name: 'Kabul Plaza' }).count());
  await brandPage.waitForFunction(() => document.body.style.overflow === 'hidden');
  await brandPage.keyboard.press('Escape');
  await intro.waitFor({ state: 'detached' });
  assert.notEqual(await brandPage.evaluate(() => document.body.style.overflow), 'hidden', 'Escape must restore scrolling immediately');
  await brandPage.reload(); await delay(400);
  assert.equal(await intro.count(), 0, 'intro should run only once per session');
  await brandPage.goto(base);
  assert.equal(await brandPage.locator('[data-site-topbar] img').count(), 0, 'top bar must not display the old logo');
  const headerLogo = brandPage.locator('header img[alt="Kabul Plaza"]').first();
  assert.ok(await headerLogo.count());
  await brandPage.waitForFunction(() => { const img = document.querySelector('header img[alt="Kabul Plaza"]'); return img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0; });
  assert.match(decodeURIComponent(await headerLogo.getAttribute('src')), /kabul-plaza-v2-logo-web\.webp/, 'new logo must use its own cache key');
  await brandPage.goto(`${base}/visit?lang=en`);
  assert.ok(await brandPage.locator('header img[alt="Kabul Plaza"]').first().count());
  await brandContext.close();
  const autoContext = await browser.newContext({ viewport: { width: 320, height: 800 }, reducedMotion: 'no-preference' });
  const autoPage = await autoContext.newPage(); await autoPage.goto(base);
  await autoPage.locator('[data-brand-intro]').waitFor();
  await autoPage.locator('[data-brand-intro]').waitFor({ state: 'detached', timeout: 5000 });
  assert.notEqual(await autoPage.evaluate(() => document.body.style.overflow), 'hidden', 'automatic exit restores scrolling');
  assert.ok(await autoPage.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  await autoContext.close();
  const reducedContext = await browser.newContext({ reducedMotion: 'reduce' });
  const reducedPage = await reducedContext.newPage(); await reducedPage.goto(base); await delay(500);
  assert.equal(await reducedPage.locator('[data-brand-intro]').count(), 0, 'reduced motion does not block entry');
  await reducedContext.close();
  console.log('✓ Supplied logo and entrance: public pages, admin exclusion, skip, session, auto exit and reduced motion');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/admin/dashboard`);
  await page.locator('main h1').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), 'desktop overflow');
  assert.deepEqual(errors, [], 'Browser runtime errors');
  console.log('Browser smoke tests passed.');
} finally {
  await browser?.close();
  if (server) { server.kill('SIGTERM'); await Promise.race([new Promise(resolve => server.once('exit', resolve)), delay(3000)]); }
  await rm(tmp, { recursive: true, force: true });
}
