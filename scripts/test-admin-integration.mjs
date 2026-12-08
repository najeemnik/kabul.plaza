#!/usr/bin/env node
/**
 * End-to-end Phase 02 verification against an isolated PGlite database.
 * Starts a real Next.js server and exercises authentication, RBAC, project,
 * media, CMS, inquiry, settings, report export, audit, and public API flows.
 */
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import sharp from "sharp";
import ExcelJS from "exceljs";
import pg from "pg";

const root = process.cwd();
const port = 3300 + Math.floor(Math.random() * 300);
const base = `http://127.0.0.1:${port}`;
const tempRoot = await mkdtemp(path.join(tmpdir(), "kabul-plaza-phase02-"));
const testDatabaseUrl = process.env.TEST_DATABASE_URL || "";
if (testDatabaseUrl) {
  const url = new URL(testDatabaseUrl);
  if (process.env.TEST_ALLOW_DISPOSABLE_POSTGRES !== "YES" || !/_test$/.test(url.pathname.slice(1))) {
    throw new Error("PostgreSQL testing requires TEST_ALLOW_DISPOSABLE_POSTGRES=YES and a disposable database whose name ends in _test.");
  }
  const pool = new pg.Pool({ connectionString: testDatabaseUrl, ssl: process.env.TEST_DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined });
  try {
    const { rows } = await pool.query("SELECT count(*)::int AS count FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')");
    if (rows[0].count !== 0) throw new Error("The disposable PostgreSQL database must contain no application tables.");
  } finally { await pool.end(); }
}
const env = {
  ...process.env,
  NODE_ENV: "development",
  DATABASE_URL: testDatabaseUrl,
  DATABASE_SSL: testDatabaseUrl && process.env.TEST_DATABASE_SSL === "true" ? "true" : "",
  PGLITE_DATA_DIR: path.join(tempRoot, "db"),
  MEDIA_STORAGE_DIR: path.join(tempRoot, "media"),
  SECURITY_SECRET: "phase02-test-secret-at-least-32-characters-long",
  ADMIN_EMAIL: "superadmin@test.local",
  ADMIN_PASSWORD: "SuperAdminPass123",
  DB_AUTO_MIGRATE: "false",
  TRUST_PROXY: "false",
};
const PASSWORD = "RoleTestPass123";
let server;
let serverLog = "";
let passed = 0;
let failed = 0;

function log(message) {
  process.stdout.write(`${message}\n`);
}

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    log(`  ✓ ${name}`);
  } catch (error) {
    failed += 1;
    log(`  ✗ ${name}`);
    log(`    ${error instanceof Error ? error.stack || error.message : error}`);
  }
}

async function request(pathname, options = {}) {
  const method = options.method || "GET";
  const headers = new Headers(options.headers || {});
  if (options.session?.cookie) headers.set("Cookie", options.session.cookie);
  let body;
  if (options.form) {
    body = options.form;
    if (!headers.has("Origin")) headers.set("Origin", base);
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
    if (!headers.has("Origin")) headers.set("Origin", base);
  }
  if (method !== "GET" && options.session?.csrf && options.csrf !== false) {
    headers.set("x-csrf-token", options.session.csrf);
  }
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers,
    body,
    redirect: "manual",
  });
  const contentType = response.headers.get("content-type") || "";
  let payload = null;
  if (contentType.includes("application/json")) {
    payload = await response.json();
  } else {
    payload = Buffer.from(await response.arrayBuffer());
  }
  return { response, status: response.status, payload, headers: response.headers };
}

async function login(email, password = PASSWORD) {
  const result = await request("/api/admin/auth/login", {
    method: "POST",
    body: { email, password },
  });
  if (result.status !== 200) {
    throw new Error(`Login failed for ${email}: ${result.status} ${JSON.stringify(result.payload)}`);
  }
  const setCookie = result.headers.get("set-cookie") || "";
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=strict/i);
  const cookie = setCookie.split(";")[0];
  return {
    cookie,
    csrf: result.payload.csrfToken,
    user: result.payload.user,
  };
}

const localized = (fa, en, ps) => ({ fa, en, ps });
function projectPayload(code = "TEST-001") {
  return {
    code,
    name: localized(`پروژه ${code}`, `Project ${code}`, `پروژه ${code}`),
    address: localized("آدرس دقیق تستی", "Exact test address", "دقیق ازموینې پته"),
    description: localized("توضیحات دری", "English description", "پښتو توضیحات"),
    tagline: localized("شعار", "Tagline", "شعار"),
    deed: localized("قباله شرعیه", "Sharia deed", "شرعي قباله"),
    status: "active",
    pricePerSqm: 1400,
    completion: 35,
    floors: 8,
    basementFloors: 2,
    startDate: "2026-01-01",
    endDate: "2027-12-01",
    latitude: 34.5553,
    longitude: 69.2075,
    locationVerified: true,
    mapX: 45,
    mapY: 55,
    sunFacing: true,
    soldOutFloors: [2],
    videoUrls: ["https://example.com/project-tour"],
    published: true,
    sortOrder: 20,
  };
}

async function waitUntilReady() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (server?.exitCode !== null && server?.exitCode !== undefined) {
      throw new Error(`Next.js exited early with code ${server.exitCode}`);
    }
    try {
      const response = await fetch(`${base}/api/health`, { cache: "no-store" });
      if (response.ok) return;
    } catch {
      // Server is still compiling.
    }
    await delay(700);
  }
  throw new Error("Next.js did not become ready within 120 seconds");
}

async function main() {
  log(`Preparing ${testDatabaseUrl ? "disposable PostgreSQL" : "isolated PGlite"} database and administrator…`);
  execFileSync("npx", ["tsx", "lib/db/migrate.ts"], {
    cwd: root,
    env,
    stdio: "pipe",
  });
  execFileSync("npx", ["tsx", "lib/db/bootstrap-admin.ts"], {
    cwd: root,
    env,
    stdio: "pipe",
  });

  log(`Starting Next.js test server on ${base}…`);
  const useProduction = process.env.TEST_DEV_SERVER !== "true";
  server = spawn(
    process.execPath,
    [
      path.join(root, "node_modules/next/dist/bin/next"),
      useProduction ? "start" : "dev",
      "-p",
      String(port),
      "-H",
      "0.0.0.0",
    ],
    {
      cwd: root,
      env: { ...env, PORT: String(port) },
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    },
  );
  server.stdout.on("data", (chunk) => {
    serverLog += chunk.toString();
  });
  server.stderr.on("data", (chunk) => {
    serverLog += chunk.toString();
  });
  await waitUntilReady();

  let superAdmin;
  let admin;
  let sales;
  let content;
  let viewer;
  let projectId;
  let salesUnitId;
  const staffIds = {};

  await test("health endpoint reports the isolated database", async () => {
    const result = await request("/api/health");
    assert.equal(result.status, 200);
    assert.equal(result.payload.status, "healthy");
    assert.equal(result.payload.database, testDatabaseUrl ? "postgresql" : "pglite");
  });

  await test("unauthenticated and cross-origin admin API access is rejected", async () => {
    for (const endpoint of [
      "/api/admin/dashboard",
      "/api/admin/projects",
      "/api/admin/media",
      "/api/admin/users",
      "/api/admin/reports",
      "/api/admin/settings",
    ]) {
      const result = await request(endpoint);
      assert.equal(result.status, 401, `${endpoint} should require authentication`);
    }
    const loginCross = await request("/api/admin/auth/login", {
      method: "POST",
      headers: { Origin: "https://attacker.invalid" },
      body: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
    });
    assert.equal(loginCross.status, 403);
  });

  await test("bad credentials fail and bootstrap Super Admin receives a secure session", async () => {
    const bad = await request("/api/admin/auth/login", {
      method: "POST",
      body: { email: env.ADMIN_EMAIL, password: "WrongPassword123" },
    });
    assert.equal(bad.status, 401);
    superAdmin = await login(env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
    assert.equal(superAdmin.user.role, "super_admin");
    assert.ok(superAdmin.cookie.includes("kp_admin_session="));
    const session = await request("/api/admin/auth/session", { session: superAdmin });
    assert.equal(session.status, 200);
    assert.equal(session.payload.user.email, env.ADMIN_EMAIL);
  });

  await test("Super Admin creates all staff roles with strong passwords", async () => {
    for (const [key, role] of [
      ["admin", "admin"],
      ["sales", "sales_manager"],
      ["content", "content_manager"],
      ["viewer", "viewer"],
    ]) {
      const email = `${key}@test.local`;
      const created = await request("/api/admin/users", {
        method: "POST",
        session: superAdmin,
        body: {
          name: `${key} user`,
          email,
          password: PASSWORD,
          role,
          active: true,
        },
      });
      assert.equal(created.status, 201, JSON.stringify(created.payload));
      staffIds[key] = created.payload.id;
    }
    const listed = await request("/api/admin/users", { session: superAdmin });
    assert.equal(listed.status, 200);
    assert.ok(listed.payload.users.length >= 5);
    admin = await login("admin@test.local");
    sales = await login("sales@test.local");
    content = await login("content@test.local");
    viewer = await login("viewer@test.local");
    assert.equal(admin.user.role, "admin");
    assert.equal(sales.user.role, "sales_manager");
    assert.equal(content.user.role, "content_manager");
    assert.equal(viewer.user.role, "viewer");
  });

  await test("RBAC is enforced by every admin API, not only the navigation", async () => {
    const matrix = [
      ["/api/admin/dashboard", { admin: 200, sales: 200, content: 200, viewer: 403 }],
      ["/api/admin/projects", { admin: 200, sales: 200, content: 200, viewer: 403 }],
      ["/api/admin/units", { admin: 200, sales: 200, content: 403, viewer: 403 }],
      ["/api/admin/media", { admin: 200, sales: 403, content: 200, viewer: 403 }],
      ["/api/admin/content", { admin: 200, sales: 403, content: 200, viewer: 403 }],
      ["/api/admin/inquiries", { admin: 200, sales: 200, content: 403, viewer: 403 }],
      ["/api/admin/users", { admin: 403, sales: 403, content: 403, viewer: 403 }],
      ["/api/admin/settings", { admin: 200, sales: 403, content: 403, viewer: 403 }],
      ["/api/admin/audit-logs", { admin: 200, sales: 403, content: 403, viewer: 403 }],
      ["/api/admin/reports?type=sales", { admin: 200, sales: 200, content: 403, viewer: 403 }],
      ["/api/admin/reports?type=inquiries", { admin: 200, sales: 200, content: 403, viewer: 403 }],
      ["/api/admin/reports?type=units", { admin: 200, sales: 200, content: 403, viewer: 200 }],
    ];
    const sessions = { admin, sales, content, viewer };
    for (const [endpoint, expectations] of matrix) {
      for (const [role, expected] of Object.entries(expectations)) {
        const result = await request(endpoint, { session: sessions[role] });
        assert.equal(
          result.status,
          expected,
          `${role} ${endpoint}: expected ${expected}, got ${result.status}`,
        );
      }
    }
  });

  await test("mutations require same origin, JSON and a valid CSRF token", async () => {
    const payload = projectPayload("CSRF-001");
    const noCsrf = await request("/api/admin/projects", {
      method: "POST",
      session: superAdmin,
      csrf: false,
      body: payload,
    });
    assert.equal(noCsrf.status, 403);

    const wrongType = await fetch(`${base}/api/admin/projects`, {
      method: "POST",
      headers: {
        Origin: base,
        Cookie: superAdmin.cookie,
        "x-csrf-token": superAdmin.csrf,
        "Content-Type": "text/plain",
      },
      body: JSON.stringify(payload),
    });
    assert.equal(wrongType.status, 415);

    const crossOrigin = await fetch(`${base}/api/admin/projects`, {
      method: "POST",
      headers: {
        Origin: "https://attacker.invalid",
        Cookie: superAdmin.cookie,
        "x-csrf-token": superAdmin.csrf,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    assert.equal(crossOrigin.status, 403);
  });

  await test("security headers, traversal and bounded chunked JSON", async () => {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    const csp = home.headers.get('content-security-policy') || '';
    assert.match(csp, /frame-ancestors 'none'/); assert.match(csp, /object-src 'none'/); assert.match(csp, /nonce-/);
    assert.equal(home.headers.get('x-frame-options'), 'DENY'); assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(home.headers.get('x-powered-by'), null);
    for (const pathname of ['/api/media/file/%2e%2e%2f.env', '/api/media/file/images/../../../.env', '/api/media/file/images/00000000-0000-0000-0000-000000000000.webp']) {
      const response = await fetch(`${base}${pathname}`); assert.notEqual(response.status, 200, pathname);
    }
    const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(40000).fill(120)); controller.enqueue(new Uint8Array(40001).fill(120)); controller.close(); } });
    const response = await fetch(`${base}/api/admin/projects`, { method: 'POST', headers: { Origin: base, Cookie: admin.cookie, 'x-csrf-token': admin.csrf, 'Content-Type': 'application/json' }, body: stream, duplex: 'half' });
    assert.equal(response.status, 413);
    const malformed = await fetch(`${base}/api/admin/projects`, { method: 'POST', headers: { Origin: base, Cookie: admin.cookie, 'x-csrf-token': admin.csrf, 'Content-Type': 'application/json' }, body: '{"bad"' });
    assert.equal(malformed.status, 400);
    const malformedMultipart = await fetch(`${base}/api/admin/media`, { method: 'POST', headers: { Origin: base, Cookie: admin.cookie, 'x-csrf-token': admin.csrf, 'Content-Type': 'multipart/form-data; boundary=fixture' }, body: 'not a valid multipart body' });
    assert.equal(malformedMultipart.status, 400);
  });

  await test("Administrator creates/edits/publishes/unpublishes/archives a project", async () => {
    const created = await request("/api/admin/projects", {
      method: "POST",
      session: admin,
      body: projectPayload(),
    });
    assert.equal(created.status, 201, JSON.stringify(created.payload));
    projectId = created.payload.id;

    const updatedPayload = {
      ...projectPayload(),
      completion: 64,
      floors: 9,
      pricePerSqm: 1550,
    };
    const updated = await request(`/api/admin/projects/${projectId}`, {
      method: "PATCH",
      session: admin,
      body: updatedPayload,
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.payload));

    let detail = await request(`/api/admin/projects/${projectId}`, { session: admin });
    assert.equal(detail.payload.project.completion, 64);
    assert.equal(detail.payload.project.floors, 9);

    for (const action of ["unpublish", "publish", "archive", "restore", "publish"]) {
      const result = await request(`/api/admin/projects/${projectId}`, {
        method: "PATCH",
        session: admin,
        body: { action },
      });
      assert.equal(result.status, 200, `${action}: ${JSON.stringify(result.payload)}`);
    }
    detail = await request(`/api/admin/projects/${projectId}`, { session: admin });
    assert.equal(detail.payload.project.archivedAt, null);
    assert.equal(detail.payload.project.published, true);
  });

  await test("content managers can read but cannot mutate project records", async () => {
    const read = await request("/api/admin/projects", { session: content });
    assert.equal(read.status, 200);
    const create = await request("/api/admin/projects", {
      method: "POST",
      session: content,
      body: projectPayload("CONTENT-001"),
    });
    assert.equal(create.status, 403);
  });

  await test("verified structures, explicit floor pricing, cancellation and expiry", async () => {
    const building = await request("/api/admin/inventory-structure", { method: "POST", session: admin, body: { type: "building", projectId, name: "Test Tower" } });
    assert.equal(building.status, 201, JSON.stringify(building.payload));
    const level = await request("/api/admin/inventory-structure", { method: "POST", session: admin, body: { type: "floor", buildingId: building.payload.id, number: 2 } });
    assert.equal(level.status, 201);
    const policy = await request("/api/admin/pricing-policy", { method: "PUT", session: admin, body: { projectId, referenceFloor: 1, incrementBps: 150, incrementsPerFloor: 1 } });
    assert.equal(policy.status, 200);
    assert.equal((await request("/api/admin/pricing-policy", { method: "PUT", session: content, body: { projectId, referenceFloor: 1, incrementBps: 150, incrementsPerFloor: 1 } })).status, 403);
    const payload = { projectId, code: "TEMP-UNIT", buildingId: building.payload.id, floorId: level.payload.id, floor: 2, areaSqm: 100, status: "available" };
    const mismatch = await request("/api/admin/units", { method: "POST", session: sales, body: { ...payload, floor: 3 } });
    assert.equal(mismatch.status, 400);
    const created = await request("/api/admin/units", { method: "POST", session: sales, body: payload });
    assert.equal(created.status, 201, JSON.stringify(created.payload));
    const unitId = created.payload.id;
    const list = await request("/api/public/inventory?project=TEST-001");
    assert.equal(list.payload.units.find(unit => unit.id === unitId).pricePerSqmMinor, 157325);
    assert.equal(list.payload.units.find(unit => unit.id === unitId).building, "Test Tower");
    const reserve = async expiry => request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "reserve", unitId, name: "Test Name", phone: "+93700000000", expiresAt: expiry } });
    const first = await reserve("2100-01-01T00:00:00.000Z");
    assert.equal(first.status, 200);
    assert.equal((await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "cancel", id: first.payload.result.id } })).status, 200);
    const soon = await reserve(new Date(Date.now() + 1400).toISOString());
    assert.equal(soon.status, 200);
    assert.equal((await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "expire", id: soon.payload.result.id } })).status, 409);
    await delay(1500);
    const expiredBatch = await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "expireDue" } });
    assert.equal(expiredBatch.status, 200);
    assert.equal(expiredBatch.payload.result.expired, 1);
    assert.equal((await request(`/api/admin/units?id=${unitId}`, { method: "DELETE", session: sales, body: {} })).status, 200);
    assert.equal((await request("/api/public/inventory?project=TEST-001")).payload.units.length, 0);
  });

  await test("recorded inventory, competing reservations, conversion, and payments", async () => {
    const blocked = await request("/api/admin/units", { method: "POST", session: sales, body: { projectId, code: "A-101", floor: 1, areaSqm: 145, status: "sold", salePrice: 185000 } });
    assert.equal(blocked.status, 409);
    const created = await request("/api/admin/units", { method: "POST", session: sales, body: { projectId, code: "A-101", floor: 1, areaSqm: 145, bedrooms: 3, pricePerSqm: 1500, status: "available", notes: "PRIVATE NOTE" } });
    assert.equal(created.status, 201, JSON.stringify(created.payload));
    salesUnitId = created.payload.id;
    const publicAvailable = await request("/api/public/inventory?project=TEST-001");
    assert.equal(publicAvailable.payload.units[0].status, "available");
    assert.equal(publicAvailable.payload.units[0].notes, undefined);
    const unauthorized = await request("/api/admin/sales-workflow", { method: "POST", session: content, body: { action: "reserve", unitId: salesUnitId, name: "Test Buyer", phone: "+93700000000", expiresAt: "2100-01-01T00:00:00.000Z" } });
    assert.equal(unauthorized.status, 403);
    const payload = { action: "reserve", unitId: salesUnitId, name: "Test Buyer", phone: "+93700000000", expiresAt: "2100-01-01T00:00:00.000Z" };
    const attempts = await Promise.all([request("/api/admin/sales-workflow", { method: "POST", session: sales, body: payload }), request("/api/admin/sales-workflow", { method: "POST", session: sales, body: payload })]);
    assert.deepEqual(attempts.map(item => item.status).sort(), [200, 409]);
    const reservation = attempts.find(item => item.status === 200).payload.result.id;
    const bypass = await request(`/api/admin/units/${salesUnitId}`, { method: "PATCH", session: sales, body: { status: "available" } });
    assert.equal(bypass.status, 409);
    const confirm = await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "confirm", id: reservation } });
    assert.equal(confirm.status, 200, JSON.stringify(confirm.payload));
    const converted = await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "convert", id: reservation, amountMinor: 18500025, currency: "USD", contractReference: "TEST-CONTRACT", downPaymentMinor: 4625007, months: 12, firstDueDate: "2027-01-31" } });
    assert.equal(converted.status, 200, JSON.stringify(converted.payload));
    const saleId = converted.payload.result.id;
    assert.equal((await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "convert", id: reservation, amountMinor: 18500025, currency: "USD", contractReference: "TEST-OTHER", downPaymentMinor: 4625007, months: 12, firstDueDate: "2027-01-31" } })).status, 409);
    const payment = await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "payment", saleId, amountMinor: 4625007, method: "bank", reference: "TEST-PAYMENT", paidAt: "2026-12-03T10:00:00.000Z" } });
    assert.equal(payment.status, 200, JSON.stringify(payment.payload));
    assert.equal(payment.payload.result.outstandingMinor, 13875018);
    const compete = { action: "payment", saleId, amountMinor: 13875018, method: "bank", paidAt: "2026-12-03T10:00:00.000Z" };
    const competingPayments = await Promise.all([request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { ...compete, reference: "FINAL-A" } }), request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { ...compete, reference: "FINAL-B" } })]);
    assert.deepEqual(competingPayments.map(item => item.status).sort(), [200, 409]);
    assert.equal((await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "payment", saleId, amountMinor: 18500000, method: "bank", reference: "OVER", paidAt: "2026-12-03T10:00:00.000Z" } })).status, 409);
    const history = await request(`/api/admin/sales-workflow?unitId=${salesUnitId}`, { session: sales });
    assert.equal(history.status, 200);
    assert.equal(history.payload.sales.length, 1);
    assert.equal(history.payload.payments.length, 2);
    assert.equal(history.payload.schedule.length, 12);
    assert.equal(history.payload.schedule[1].dueDate, "2027-02-28");
    assert.ok(history.payload.schedule.every(row => row.status === "paid"));
    assert.ok(history.payload.history.some(item => item.kind === "sale.created"));
    assert.equal((await request(`/api/admin/sales-workflow?unitId=${salesUnitId}`, { session: content })).status, 403);
    const sold = await request("/api/public/inventory?project=TEST-001");
    assert.equal(sold.payload.units[0].status, "sold");
    assert.equal(sold.payload.units[0].salePrice, undefined);
    assert.ok(!JSON.stringify(sold.payload).includes("Test Buyer"));
    const dashboard = await request("/api/admin/dashboard", { session: admin });
    assert.equal(dashboard.payload.stats.soldUnits, 1);
    assert.equal(dashboard.payload.stats.units, 1);
    await request(`/api/admin/projects/${projectId}`, { method: "PATCH", session: admin, body: { action: "unpublish" } });
    assert.equal((await request("/api/public/inventory?project=TEST-001")).status, 404);
    await request(`/api/admin/projects/${projectId}`, { method: "PATCH", session: admin, body: { action: "publish" } });
  });

  await test("media upload validates content, optimizes images, sets covers and deletes files", async () => {
    const image = await sharp({
      create: {
        width: 900,
        height: 600,
        channels: 3,
        background: { r: 46, g: 90, b: 80 },
      },
    })
      .png()
      .toBuffer();
    const form = new FormData();
    form.set("file", new Blob([image], { type: "image/png" }), "project-test.png");
    form.set("projectId", String(projectId));
    form.set("approved", "true");
    form.set(
      "alt",
      JSON.stringify(localized("نمای پروژه", "Project view", "د پروژې لید")),
    );
    const uploaded = await request("/api/admin/media", {
      method: "POST",
      session: content,
      form,
    });
    assert.equal(uploaded.status, 201, JSON.stringify(uploaded.payload));
    const mediaId = uploaded.payload.id;
    assert.match(uploaded.payload.url, /^\/api\/media\/file\/images\//);
    assert.match(uploaded.payload.thumbnailUrl, /\.thumb\.webp$/);

    const attached = await request("/api/admin/unit-media", { method: "POST", session: admin, body: { action: "add", unitId: salesUnitId, mediaId, kind: "plan" } });
    assert.equal(attached.status, 200, JSON.stringify(attached.payload));
    assert.equal((await request("/api/admin/unit-media", { method: "POST", session: content, body: { action: "add", unitId: salesUnitId, mediaId, kind: "image" } })).status, 403);
    const withMedia = await request("/api/public/inventory?project=TEST-001");
    assert.equal(withMedia.payload.units[0].media[0].kind, "plan");
    assert.equal(withMedia.payload.units[0].media[0].url, uploaded.payload.url);
    const cannotDeleteAttached = await request(`/api/admin/media/${mediaId}`, { method: "DELETE", session: content, body: {} });
    assert.equal(cannotDeleteAttached.status, 409);
    const cannotMoveAttached = await request(`/api/admin/media/${mediaId}`, { method: "PATCH", session: content, body: { projectId: null } });
    assert.equal(cannotMoveAttached.status, 409);
    const attachedList = await request(`/api/admin/unit-media?unitId=${salesUnitId}`, { session: admin });
    const detached = await request("/api/admin/unit-media", { method: "POST", session: admin, body: { action: "remove", unitId: salesUnitId, id: attachedList.payload.items[0].id } });
    assert.equal(detached.status, 200);

    const publicFile = await request(uploaded.payload.url);
    assert.equal(publicFile.status, 200);
    assert.equal(publicFile.headers.get("content-type"), "image/webp");
    assert.ok(publicFile.payload.length > 100);

    const cover = await request(`/api/admin/media/${mediaId}`, {
      method: "PATCH",
      session: content,
      body: { isCover: true, alt: localized("جلد", "Cover", "پوښ") },
    });
    assert.equal(cover.status, 200, JSON.stringify(cover.payload));

    const form2 = new FormData();
    form2.set("file", new Blob([image], { type: "image/png" }), "project-second.png");
    form2.set("projectId", String(projectId));
    const secondUpload = await request("/api/admin/media", {
      method: "POST",
      session: admin,
      form: form2,
    });
    assert.equal(secondUpload.status, 201);
    assert.equal((await request(secondUpload.payload.url)).status, 404);
    assert.equal((await request(secondUpload.payload.url, { method: 'HEAD' })).status, 404);
    const adminPreview = await request(secondUpload.payload.url, { session: content });
    assert.equal(adminPreview.status, 200); assert.equal(adminPreview.headers.get('cache-control'), 'private, no-store');
    assert.equal((await request(secondUpload.payload.url, { session: sales })).status, 404);
    const beforeApproval = (await request('/api/public/projects')).payload.projects.find(p => p.id === 'TEST-001');
    assert.ok(!beforeApproval.media.some(item => item.id === secondUpload.payload.id), 'unapproved image must stay out of the gallery');
    assert.equal((await request(`/api/admin/media/${secondUpload.payload.id}`, { method: 'PATCH', session: content, body: { approved: true } })).status, 200);
    const reordered = await request("/api/admin/media/reorder", {
      method: "POST",
      session: content,
      body: {
        projectId,
        items: [
          { id: mediaId, sortOrder: 1 },
          { id: secondUpload.payload.id, sortOrder: 0 },
        ],
      },
    });
    assert.equal(reordered.status, 200);

    const categoryUpdate = await request(`/api/admin/media/${secondUpload.payload.id}`, { method: 'PATCH', session: content, body: { category: 'lobby', credit: 'Photo © test', alt: localized('لابی تست', 'Test lobby', 'ازمایښتي لابي') } });
    assert.equal(categoryUpdate.status, 200);
    assert.equal((await request(`/api/admin/media/${secondUpload.payload.id}`, { method: 'PATCH', session: sales, body: { category: 'lobby' } })).status, 403);
    assert.equal((await request(`/api/admin/media/${secondUpload.payload.id}`, { method: 'PATCH', session: content, body: { category: 'invented' } })).status, 400);
    assert.equal((await request(`/api/admin/media/${mediaId}`, { method: 'PATCH', session: content, body: { category: 'exterior' } })).status, 200);
    const imagePublic = (await request('/api/public/projects')).payload.projects.find(p => p.id === 'TEST-001').media;
    assert.equal(imagePublic.find(item => item.id === mediaId).alt.en, 'Cover', 'category-only update must not erase existing alt');
    assert.equal(imagePublic[0].id, secondUpload.payload.id); assert.equal(imagePublic[0].category, 'lobby');
    assert.equal(imagePublic[0].credit, 'Photo © test'); assert.equal(imagePublic[0].alt.en, 'Test lobby');
    assert.ok(imagePublic[0].thumbnailUrl.endsWith('.thumb.webp'));
    // A short synthetic container is sufficient for server-side signature and range tests; browser playback uses a real encoded fixture separately.
    const bytes = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, ...Array.from({ length: 32 }, (_, i) => i)]);
    const videoForm = new FormData(); videoForm.set('file', new Blob([bytes], { type: 'video/webm' }), 'sample.webm'); videoForm.set('projectId', String(projectId));
    assert.equal((await request('/api/admin/media', { method: 'POST', session: sales, form: videoForm })).status, 403);
    const videoForm2 = new FormData(); videoForm2.set('file', new Blob([bytes], { type: 'video/webm' }), 'sample.webm'); videoForm2.set('projectId', String(projectId));
    const video = await request('/api/admin/media', { method: 'POST', session: content, form: videoForm2 }); assert.equal(video.status, 201);
    assert.equal((await request(`/api/admin/media/${video.payload.id}`, { method: 'PATCH', session: content, body: { posterMediaId: 999999 } })).status, 400);
    assert.equal((await request(`/api/admin/media/${video.payload.id}`, { method: 'PATCH', session: content, body: { posterMediaId: secondUpload.payload.id, category: 'construction', credit: 'Video credit', approved: true } })).status, 200);
    const publicVideo = (await request('/api/public/projects')).payload.projects.find(p => p.id === 'TEST-001').media.find(m => m.id === video.payload.id);
    assert.equal(publicVideo.posterUrl, secondUpload.payload.thumbnailUrl); assert.equal(publicVideo.posterCredit, 'Photo © test'); assert.equal(publicVideo.category, 'construction');
    assert.equal((await request(`/api/admin/media/${secondUpload.payload.id}`, { method: 'PATCH', session: content, body: { approved: false } })).status, 200);
    assert.equal((await request('/api/public/projects')).payload.projects.find(p => p.id === 'TEST-001').media.find(m => m.id === video.payload.id).posterUrl, null);
    assert.equal((await request(`/api/admin/media/${secondUpload.payload.id}`, { method: 'PATCH', session: content, body: { approved: true } })).status, 200);
    assert.equal((await request(`/api/admin/media/${secondUpload.payload.id}`, { method: 'PATCH', session: content, body: { projectId: null } })).status, 409);
    const range = await request(video.payload.url, { headers: { Range: 'bytes=2-6' } }); assert.equal(range.status, 206); assert.deepEqual(range.payload, bytes.subarray(2, 7));
    assert.equal((await request(video.payload.url, { headers: { Range: 'bytes=-4' } })).payload.toString('hex'), bytes.subarray(-4).toString('hex'));
    assert.equal((await request(video.payload.url, { headers: { Range: 'bytes=1000-' } })).status, 416);
    assert.equal((await request(`/api/admin/media/${video.payload.id}`, { method: 'DELETE', session: sales, body: {} })).status, 403);
    assert.equal((await request(`/api/admin/media/${secondUpload.payload.id}`, { method: 'DELETE', session: content, body: {} })).status, 200);
    const noPoster = (await request('/api/public/projects')).payload.projects.find(p => p.id === 'TEST-001').media.find(m => m.id === video.payload.id);
    assert.equal(noPoster.posterUrl, null);
    assert.equal((await request(`/api/admin/media/${video.payload.id}`, { method: 'DELETE', session: content, body: {} })).status, 200);

    const malicious = new FormData();
    malicious.set(
      "file",
      new Blob(["#!/bin/sh\necho malicious"], { type: "image/png" }),
      "shell.png",
    );
    const rejected = await request("/api/admin/media", {
      method: "POST",
      session: content,
      form: malicious,
    });
    assert.equal(rejected.status, 415, JSON.stringify(rejected.payload));

    const removed = await request(`/api/admin/media/${mediaId}`, {
      method: "DELETE",
      session: content,
      body: {},
    });
    assert.equal(removed.status, 200);
    const gone = await request(uploaded.payload.url);
    assert.equal(gone.status, 404);
  });

  await test("published multilingual CMS content and settings feed public APIs", async () => {
    const hero = await request("/api/admin/content", {
      method: "PUT",
      session: content,
      body: {
        key: "hero",
        locale: "fa",
        published: true,
        value: {
          slides: [
            {
              title: "اسلاید مدیریت‌شده",
              subtitle: "متن آزمایشی از سیستم مدیریت محتوا",
              image: "/images/hero-tower.jpg",
              ctaLabel: "مشاهده پروژه",
              ctaHref: "#communities",
            },
          ],
        },
      },
    });
    assert.equal(hero.status, 200, JSON.stringify(hero.payload));

    const faq = await request("/api/admin/content", {
      method: "PUT",
      session: content,
      body: {
        key: "faq",
        locale: "en",
        published: true,
        value: {
          items: [
            {
              question: "Can I schedule a visit?",
              answer: "Yes, visits are coordinated by the sales team.",
            },
          ],
        },
      },
    });
    assert.equal(faq.status, 200, JSON.stringify(faq.payload));

    const social = await request("/api/admin/content", {
      method: "PUT",
      session: content,
      body: {
        key: "social",
        locale: "en",
        published: true,
        value: { items: [{ platform: "Instagram", url: "https://example.com/kabul" }] },
      },
    });
    assert.equal(social.status, 200);

    const company = await request("/api/admin/content", {
      method: "PUT",
      session: admin,
      body: {
        key: "company",
        locale: "en",
        published: true,
        value: {
          title: "Built around better living",
          body: "A managed company introduction.",
          highlights: [{ title: "Homes delivered", value: "12" }],
        },
      },
    });
    assert.equal(company.status, 200);

    const publicFa = await request("/api/public/content?locale=fa");
    assert.equal(publicFa.status, 200);
    assert.equal(publicFa.payload.content.hero.slides[0].title, "اسلاید مدیریت‌شده");
    const publicEn = await request("/api/public/content?locale=en");
    assert.equal(publicEn.payload.content.faq.items[0].question, "Can I schedule a visit?");
    assert.equal(publicEn.payload.content.social.items[0].platform, "Instagram");
    assert.equal(publicEn.payload.content.company.title, "Built around better living");

    const invalidContent = await request("/api/admin/content", {
      method: "PUT",
      session: content,
      body: {
        key: "hero",
        locale: "fa",
        published: true,
        value: {
          slides: [
            {
              title: "Bad link",
              subtitle: "",
              image: "javascript:alert(1)",
              ctaLabel: "",
              ctaHref: "javascript:alert(1)",
            },
          ],
        },
      },
    });
    assert.equal(invalidContent.status, 400);
  });

  await test("public inquiries are real records and can be managed with notes/assignment", async () => {
    const portal = await request("/api/portal", {
      method: "POST",
      body: {
        requestType: "apartment_purchase",
        fullName: "Test Apartment Buyer",
        email: "buyer@example.test",
        phone: "+93781234567",
        subject: "Unit A-101",
        message: "I would like to arrange a private visit.",
        locale: "en",
        projectId,
      },
    });
    assert.equal(portal.status, 201, JSON.stringify(portal.payload));

    const land = await request("/api/land", {
      method: "POST",
      body: {
        programType: "build",
        fullName: "Test Land Partner",
        phone: "+93787654321",
        areaSqm: 420,
        deedStatus: "sharia",
        message: "Partnership request",
        locale: "fa",
      },
    });
    assert.equal(land.status, 201, JSON.stringify(land.payload));

    const list = await request(
      `/api/admin/inquiries?projectId=${projectId}&status=new`,
      { session: sales },
    );
    assert.equal(list.status, 200);
    assert.equal(list.payload.pagination.total, 1);
    const inquiry = list.payload.inquiries[0];
    assert.equal(inquiry.type, "apartment_purchase");
    assert.equal(inquiry.fullName, "Test Apartment Buyer");

    const updated = await request(`/api/admin/inquiries/portal/${portal.payload.id}`, {
      method: "PATCH",
      session: sales,
      body: { status: "contacted", assignedTo: staffIds.sales },
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.payload));

    const note = await request(`/api/admin/inquiries/portal/${portal.payload.id}`, {
      method: "POST",
      session: sales,
      body: { note: "Called the customer and scheduled a visit." },
    });
    assert.equal(note.status, 201, JSON.stringify(note.payload));

    const detail = await request(`/api/admin/inquiries/portal/${portal.payload.id}`, {
      session: sales,
    });
    assert.equal(detail.status, 200);
    assert.equal(detail.payload.inquiry.status, "contacted");
    assert.equal(detail.payload.inquiry.assignedTo, staffIds.sales);
    assert.equal(detail.payload.notes.length, 1);

    const aggregate = await request("/api/land");
    assert.equal(aggregate.status, 200);
    assert.ok(!JSON.stringify(aggregate.payload).includes("Test Land Partner"));
    assert.ok(!JSON.stringify(aggregate.payload).includes("93787654321"));
  });

  await test("business settings validate defaults and feed the public API", async () => {
    const invalid = await request("/api/admin/settings", {
      method: "PUT",
      session: admin,
      body: {
        key: "localization",
        value: { defaultLocale: "en", enabledLocales: ["fa"] },
      },
    });
    assert.equal(invalid.status, 400);

    const company = await request("/api/admin/settings", {
      method: "PUT",
      session: admin,
      body: {
        key: "company",
        value: {
          companyName: "Kabul Plaza Test",
          phone: "+93 78 222 2279",
          whatsapp: "+93 78 222 2279",
          email: "info@example.test",
          address: "Managed test office",
        },
      },
    });
    assert.equal(company.status, 200);

    const invalidInstallments = await request("/api/admin/settings", { method: "PUT", session: admin, body: { key: "installments", value: { minDownPercent: 20, maxDownPercent: 80, minMonths: 6, maxMonths: 36 } } });
    assert.equal(invalidInstallments.status, 400);
    const installmentPolicy = await request("/api/admin/settings", { method: "PUT", session: admin, body: { key: "installments", value: { minDownPercent: 30, maxDownPercent: 70, minMonths: 8, maxMonths: 24 } } });
    assert.equal(installmentPolicy.status, 200);
    const policyUnit = await request("/api/admin/units", { method: "POST", session: admin, body: { projectId, code: "POLICY-TEST", floor: 3, areaSqm: 90, status: "available" } });
    assert.equal(policyUnit.status, 201);
    const policyReservation = await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "reserve", unitId: policyUnit.payload.id, name: "Policy Test Buyer", phone: "+93700000001", expiresAt: "2100-01-01T00:00:00Z" } });
    assert.equal(policyReservation.status, 200);
    const reservationId = policyReservation.payload.result.id;
    assert.equal((await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "confirm", id: reservationId } })).status, 200);
    const outsidePolicy = await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "convert", id: reservationId, amountMinor: 100000, downPaymentMinor: 25000, months: 12, firstDueDate: "2027-01-31", currency: "USD", contractReference: "POLICY-TEST" } });
    assert.equal(outsidePolicy.status, 400);
    assert.equal((await request("/api/admin/sales-workflow", { method: "POST", session: sales, body: { action: "cancel", id: reservationId } })).status, 200);

    const currency = await request("/api/admin/settings", {
      method: "PUT",
      session: admin,
      body: {
        key: "currency",
        value: { currency: "USD", currencyDisplay: "code", usdToAfnRate: 70.5 },
      },
    });
    assert.equal(currency.status, 200);
    const publicContent = await request("/api/public/content?locale=en");
    assert.equal(publicContent.payload.settings.company.email, "info@example.test");
    assert.equal(publicContent.payload.settings.installments.minDownPercent, 30);
  });

  await test("reports use real sales/inquiries and export functional Excel/PDF", async () => {
    for (const type of ["sales", "inquiries", "projects", "units"]) {
      const result = await request(`/api/admin/reports?type=${type}&locale=en`, {
        session: sales,
      });
      assert.equal(result.status, 200, `${type}: ${JSON.stringify(result.payload)}`);
      assert.ok(Array.isArray(result.payload.report.rows));
      if (type === "sales") {
        assert.equal(result.payload.report.summary.amount, 185000.25);
        assert.equal(result.payload.report.summary.count, 1);
      }
      if (type === "inquiries") {
        assert.equal(result.payload.report.summary.count, 2);
      }
    }
    const xlsx = await request(
      `/api/admin/reports?type=sales&locale=en&format=xlsx`,
      { session: sales },
    );
    assert.equal(xlsx.status, 200);
    assert.match(
      xlsx.headers.get("content-type") || "",
      /spreadsheetml\.sheet/,
    );
    assert.equal(xlsx.payload.subarray(0, 2).toString(), "PK");
    assert.ok(xlsx.payload.length > 2000);

    const pdf = await request(
      `/api/admin/reports?type=sales&locale=fa&format=pdf`,
      { session: sales },
    );
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.equal(pdf.payload.subarray(0, 4).toString(), "%PDF");
    assert.ok(pdf.payload.length > 1500);

    const forbidden = await request(
      `/api/admin/reports?type=sales&format=xlsx`,
      { session: viewer },
    );
    assert.equal(forbidden.status, 403);
  });

  await test("spreadsheet export preserves untrusted values as text, not formulas", async () => {
    const created = await request('/api/admin/units', { method: 'POST', session: admin, body: { projectId, code: '=1+2', floor: 100, areaSqm: 80, status: 'available' } });
    assert.equal(created.status, 201, JSON.stringify(created.payload));
    const response = await request('/api/admin/reports?type=units&locale=en&format=xlsx', { session: admin }); assert.equal(response.status, 200);
    const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(response.payload);
    const values = []; workbook.eachSheet(sheet => sheet.eachRow(row => row.eachCell(cell => values.push(cell.value))));
    assert.ok(values.includes('=1+2')); assert.ok(!values.some(value => value && typeof value === 'object' && 'formula' in value));
  });

  await test("financial corrections are authorized, immutable, reconciled, and allow a new sale", async () => {
    const post = (session, body) => request("/api/admin/sales-workflow", { method: "POST", session, body });
    const made = await request("/api/admin/units", { method: "POST", session: admin, body: { projectId, code: "CORRECTION-TEST", floor: 4, areaSqm: 90, status: "available" } });
    assert.equal(made.status, 201); const unitId = made.payload.id;
    async function sell(reference) {
      const reserved = await post(sales, { action: "reserve", unitId, name: "Correction Test", phone: "+93700000000", expiresAt: "2100-01-01T00:00:00Z" });
      assert.equal(reserved.status, 200, JSON.stringify(reserved.payload));
      const id = reserved.payload.result.id;
      assert.equal((await post(sales, { action: "confirm", id })).status, 200);
      const sale = await post(sales, { action: "convert", id, amountMinor: 100000, downPaymentMinor: 30000, months: 12, firstDueDate: "2028-01-31", currency: "USD", contractReference: reference });
      assert.equal(sale.status, 200, JSON.stringify(sale.payload));
      return sale.payload.result.id;
    }
    const saleId = await sell("REVERSAL-ONE");
    const payment = await post(sales, { action: "payment", saleId, amountMinor: 30000, method: "bank", reference: "CORRECT-ME", paidAt: "2027-01-01T00:00:00Z" });
    assert.equal(payment.status, 200); const paymentId = payment.payload.result.id;
    assert.equal((await post(sales, { action: "reversePayment", paymentId, reason: "Duplicate entry" })).status, 403);
    assert.equal((await post(admin, { action: "reverseSale", saleId, reason: "Contract cancelled" })).status, 409);
    const attempts = await Promise.all([post(admin, { action: "reversePayment", paymentId, reason: "Duplicate entry" }), post(admin, { action: "reversePayment", paymentId, reason: "Duplicate entry" })]);
    assert.deepEqual(attempts.map(item => item.status).sort(), [200, 409]);
    assert.equal((await post(admin, { action: "reverseSale", saleId, reason: "Contract cancelled" })).status, 200);
    assert.equal((await post(admin, { action: "reverseSale", saleId, reason: "Contract cancelled" })).status, 409);
    assert.equal((await post(sales, { action: "payment", saleId, amountMinor: 100, method: "cash", reference: "LATE", paidAt: "2027-01-01T00:00:00Z" })).status, 409);
    const cleared = await request(`/api/admin/sales-workflow?unitId=${unitId}`, { session: admin });
    assert.equal(cleared.payload.sales.length, 0);
    assert.equal(cleared.payload.saleHistory[0].reversal.reason, "Contract cancelled");
    assert.equal(cleared.payload.saleHistory[0].payments[0].reversal.reason, "Duplicate entry");
    assert.equal((await request(`/api/admin/units/${unitId}`, { method: "PATCH", session: admin, body: { status: "available" } })).status, 200);
    const secondSaleId = await sell("REVERSAL-TWO");
    assert.notEqual(secondSaleId, saleId);
    const renewed = await request(`/api/admin/sales-workflow?unitId=${unitId}`, { session: admin });
    assert.equal(renewed.payload.sales[0].sale.id, secondSaleId);
    assert.equal(renewed.payload.saleHistory.length, 2);
    assert.equal(renewed.payload.schedule[1].dueDate, "2028-02-29");
    assert.equal((await post(sales, { action: "correctSchedule", saleId: secondSaleId, firstDueDate: "2028-02-15", reason: "Correct signed date" })).status, 403);
    assert.equal((await post(admin, { action: "correctSchedule", saleId: secondSaleId, firstDueDate: "2028-02-15", reason: "Correct signed date" })).status, 200);
    const correctedSchedule = await request(`/api/admin/sales-workflow?unitId=${unitId}`, { session: admin });
    assert.equal(correctedSchedule.payload.schedule[0].dueDate, "2028-02-15");
    assert.equal(correctedSchedule.payload.scheduleCorrections[0].reason, "Correct signed date");
    const report = await request("/api/admin/reports?type=sales", { session: admin });
    assert.equal(report.payload.report.summary.count, 2);
    assert.equal(report.payload.report.summary.amount, 186000.25);
    const received = await post(sales, { action: "payment", saleId: secondSaleId, amountMinor: 30000, method: "bank", reference: "RECEIPT-2", paidAt: "2027-01-01T00:00:00Z" });
    assert.equal(received.status, 200);
    const refund = { action: "refund", saleId: secondSaleId, amountMinor: 10000, method: "bank", reference: "REFUND-1", paidAt: "2027-01-02T00:00:00Z", reason: "Customer refund" };
    assert.equal((await post(sales, refund)).status, 403);
    const refundResult = await post(admin, refund);
    assert.equal(refundResult.status, 200);
    assert.equal((await post(sales, { action: "reverseRefund", refundId: refundResult.payload.result.id, reason: "Incorrect entry" })).status, 403);
    assert.equal((await post(admin, { action: "reverseRefund", refundId: refundResult.payload.result.id, reason: "Incorrect entry" })).status, 200);
    assert.equal((await post(admin, { action: "reverseRefund", refundId: refundResult.payload.result.id, reason: "Incorrect entry" })).status, 409);
    assert.equal((await post(admin, { ...refund, reference: "REFUND-1B" })).status, 200);
    assert.equal((await post(admin, { action: "reversePayment", paymentId: received.payload.result.id, reason: "Wrong receipt" })).status, 409);
    const refundRaces = await Promise.all([post(admin, { ...refund, amountMinor: 20000, reference: "REFUND-2" }), post(admin, { ...refund, amountMinor: 20000, reference: "REFUND-3" })]);
    assert.deepEqual(refundRaces.map(result => result.status).sort(), [200, 409]);
    const beforeVoid = await request(`/api/admin/sales-workflow?unitId=${unitId}`, { session: admin });
    assert.equal(beforeVoid.payload.outstandingMinor, 100000);
    assert.equal(beforeVoid.payload.refunds.length, 3);
    assert.equal((await post(admin, { action: "reverseSale", saleId: secondSaleId, reason: "Contract cancelled" })).status, 200);
    const afterVoid = await request(`/api/admin/sales-workflow?unitId=${unitId}`, { session: admin });
    assert.equal(afterVoid.payload.saleHistory.find(row => row.sale.id === secondSaleId).refunds.length, 3);
    assert.equal((await request("/api/admin/reports?type=sales", { session: admin })).payload.report.summary.count, 1);
    assert.ok(!JSON.stringify((await request("/api/public/inventory?project=TEST-001")).payload).includes("Duplicate entry"));
  });

  await test("audit logs record privileged operations but restrict readers", async () => {
    const events = await request("/api/admin/audit-logs?limit=100", {
      session: superAdmin,
    });
    assert.equal(events.status, 200);
    assert.ok(events.payload.events.length > 5);
    const actions = events.payload.events.map((event) => event.action);
    assert.ok(actions.includes("admin.project.create"));
    assert.ok(actions.includes("admin.media.upload"));
    assert.ok(actions.includes("admin.settings.update"));
    const adminEvents = await request("/api/admin/audit-logs", { session: admin });
    assert.equal(adminEvents.status, 200);
    const salesEvents = await request("/api/admin/audit-logs", { session: sales });
    assert.equal(salesEvents.status, 403);
  });

  await test("self-protection, deactivation and session revocation protect staff accounts", async () => {
    const selfRole = await request(`/api/admin/users/${superAdmin.user.id}`, {
      method: "PATCH",
      session: superAdmin,
      body: { role: "viewer" },
    });
    assert.equal(selfRole.status, 400);

    const temp = await request("/api/admin/users", {
      method: "POST",
      session: superAdmin,
      body: {
        name: "Temporary Viewer",
        email: "temporary@test.local",
        password: PASSWORD,
        role: "viewer",
        active: true,
      },
    });
    assert.equal(temp.status, 201);
    const tempSession = await login("temporary@test.local");
    const before = await request("/api/admin/reports?type=units", {
      session: tempSession,
    });
    assert.equal(before.status, 200);

    const deactivated = await request(`/api/admin/users/${temp.payload.id}`, {
      method: "DELETE",
      session: superAdmin,
      body: {},
    });
    assert.equal(deactivated.status, 200);
    const after = await request("/api/admin/auth/session", { session: tempSession });
    assert.equal(after.status, 401);

    let denied = false;
    try {
      await login("temporary@test.local");
    } catch {
      denied = true;
    }
    assert.equal(denied, true);
  });

  await test("concurrent password changes allow only one winner and revoke old sessions", async () => {
    const created = await request('/api/admin/users', { method: 'POST', session: superAdmin, body: { name: 'Password Test', email: 'password-test@test.local', password: PASSWORD, role: 'viewer', active: true } });
    assert.equal(created.status, 201);
    const oldSession = await login('password-test@test.local');
    const passwords = ['NewPassword12345A', 'NewPassword12345B'];
    const results = await Promise.all(passwords.map(newPassword => request('/api/admin/auth/change-password', { method: 'POST', session: oldSession, body: { currentPassword: PASSWORD, newPassword } })));
    assert.equal(results.filter(result => result.status === 200).length, 1, JSON.stringify(results.map(result => result.status)));
    assert.equal((await request('/api/admin/auth/session', { session: oldSession })).status, 401);
    const winner = passwords[results.findIndex(result => result.status === 200)];
    const newSession = await login('password-test@test.local', winner);
    assert.equal((await request('/api/admin/auth/session', { session: newSession })).status, 200);
  });

  await test("project detail slug, localization, structure and linked inquiry validation", async () => {
    const project = (await request(`/api/admin/projects/${projectId}`, { session: admin })).payload.project;
    const features = { fa: ["آسانسور آزمایشی"], en: ["Test elevator"], ps: ["ازمایښتي لفټ"] };
    const update = await request(`/api/admin/projects/${projectId}`, { method: "PATCH", session: admin, body: { ...projectPayload(), completion: 64, floors: 9, pricePerSqm: 1550, slug: project.slug, features } });
    assert.equal(update.status, 200, JSON.stringify(update.payload));
    const forbiddenSlug = await request(`/api/admin/projects/${projectId}`, { method: "PATCH", session: admin, body: { ...projectPayload(), slug: "changed-slug" } });
    assert.equal(forbiddenSlug.status, 409);
    const withoutFeatures = await request(`/api/admin/projects/${projectId}`, { method: "PATCH", session: admin, body: { ...projectPayload(), completion: 64, floors: 9, pricePerSqm: 1550 } });
    assert.equal(withoutFeatures.status, 200);
    assert.deepEqual((await request(`/api/admin/projects/${projectId}`, { session: admin })).payload.project.features, features);
    const inventory = await request('/api/public/inventory?project=TEST-001');
    assert.ok(inventory.payload.buildings.some(item => item.name === 'Test Tower'));
    assert.ok(inventory.payload.floors.some(item => item.number === 2));
    assert.ok(!JSON.stringify(inventory.payload).includes('PRIVATE NOTE'));
    const baseRequest = { requestType: 'visit', fullName: 'Test Visitor', phone: '+93700000000', message: 'Please arrange a visit', projectId, unitId: salesUnitId, locale: 'en' };
    const wrongProject = await request('/api/portal', { method: 'POST', body: { ...baseRequest, projectId: 1 } });
    assert.equal(wrongProject.status, 400);
    const missingContact = await request('/api/portal', { method: 'POST', body: { ...baseRequest, phone: '' } });
    assert.equal(missingContact.status, 400);
    const sent = await request('/api/portal', { method: 'POST', body: baseRequest });
    assert.equal(sent.status, 201, JSON.stringify(sent.payload));
    const inquiry = await request(`/api/admin/inquiries/portal/${sent.payload.id}`, { session: admin });
    assert.equal(inquiry.payload.inquiry.projectId, projectId);
    assert.equal(inquiry.payload.inquiry.metadata.unitId, salesUnitId);
    assert.match(inquiry.payload.inquiry.subject, /Project TEST-001 \/ Unit A-101/);
    assert.equal((await request(`/api/admin/inquiries/portal/${sent.payload.id}`, { method: 'PATCH', session: admin, body: { status: 'contacted', projectId } })).status, 200);
    assert.equal((await request(`/api/admin/inquiries/portal/${sent.payload.id}`, { session: admin })).payload.inquiry.metadata.unitId, salesUnitId);
    const movable = await request('/api/admin/units', { method: 'POST', session: admin, body: { projectId, code: 'INQUIRY-MOVE', floor: 1, areaSqm: 70, status: 'available' } });
    assert.equal(movable.status, 201);
    const linked = await request('/api/portal', { method: 'POST', body: { ...baseRequest, unitId: movable.payload.id } });
    assert.equal(linked.status, 201);
    const move = () => request(`/api/admin/units/${movable.payload.id}`, { method: 'PATCH', session: admin, body: { projectId: 1 } });
    assert.equal((await move()).status, 409);
    assert.equal((await request(`/api/admin/inquiries/portal/${linked.payload.id}`, { method: 'PATCH', session: admin, body: { projectId: 1 } })).status, 200);
    assert.equal((await request(`/api/admin/inquiries/portal/${linked.payload.id}`, { session: admin })).payload.inquiry.metadata.unitId, null);
    assert.equal((await move()).status, 200);
    for (const [language, name] of [['fa', 'پروژه TEST-001'], ['en', 'Project TEST-001'], ['ps', 'پروژه TEST-001']]) {
      const response = await fetch(`${base}/projects/${project.slug}?lang=${language}`);
      const html = await response.text();
      assert.equal(response.status, 200);
      assert.ok(html.includes(name), `${language} project name missing`);
      assert.ok(html.includes(`?lang=${language}`));
      assert.match(html, /hreflang/i);
    }
    const page = await (await fetch(`${base}/projects/${project.slug}?lang=en`)).text();
    assert.ok(page.includes('Test elevator'));
    assert.ok(page.includes('openstreetmap.org/export/embed.html'));
    assert.ok(!page.includes('PRIVATE NOTE'));
    const unpublished = await request(`/api/admin/projects/${projectId}`, { method: "PATCH", session: admin, body: { action: "unpublish" } });
    assert.equal(unpublished.status, 200);
    const noPage = await (await fetch(`${base}/projects/${project.slug}`)).text();
    assert.match(noPage, /noindex/);
    assert.equal((await request('/api/portal', { method: 'POST', body: baseRequest })).status, 400);
    assert.equal((await request(`/api/admin/projects/${projectId}`, { method: "PATCH", session: admin, body: { action: "publish" } })).status, 200);
  });

  await test("verified map coordinates, district and re-confirmation", async () => {
    const payload = { ...projectPayload('MAP-001'), latitude: 34.51, longitude: 69.21, locationVerified: false, district: localized('سیمه آزمایشی', 'Fixture District', 'ازمایښتي سیمه') };
    assert.equal((await request('/api/admin/projects', { method: 'POST', session: content, body: payload })).status, 403);
    assert.equal((await request('/api/admin/projects', { method: 'POST', session: admin, body: { ...payload, code: 'MAP-BAD', latitude: '' } })).status, 400);
    assert.equal((await request('/api/admin/projects', { method: 'POST', session: admin, body: { ...payload, code: 'MAP-BAD', latitude: 91 } })).status, 400);
    assert.equal((await request('/api/admin/projects', { method: 'POST', session: admin, body: { ...payload, code: 'MAP-BAD', longitude: null } })).status, 400);
    assert.equal((await request('/api/admin/projects', { method: 'POST', session: admin, body: { ...payload, code: 'MAP-BAD', district: localized('ناحیه', '', '') } })).status, 400);
    const created = await request('/api/admin/projects', { method: 'POST', session: admin, body: payload });
    assert.equal(created.status, 201);
    const id = created.payload.id;
    const find = async () => (await request('/api/public/projects')).payload.projects.find(item => item.id === 'MAP-001');
    let item = await find();
    assert.equal(item.coordinates, null);
    assert.deepEqual(item.district, payload.district);
    assert.ok(!JSON.stringify(item).includes('34.51'));
    const verify = await request(`/api/admin/projects/${id}`, { method: 'PATCH', session: admin, body: { ...payload, locationVerified: true } });
    assert.equal(verify.status, 200);
    item = await find(); assert.deepEqual(item.coordinates, { latitude: 34.51, longitude: 69.21 });
    const changed = { ...payload, latitude: 34.52, locationVerified: true };
    assert.equal((await request(`/api/admin/projects/${id}`, { method: 'PATCH', session: admin, body: changed })).status, 409);
    assert.equal((await find()).coordinates.latitude, 34.51);
    assert.equal((await request(`/api/admin/projects/${id}`, { method: 'PATCH', session: admin, body: { ...changed, confirmLocationChange: true } })).status, 200);
    assert.equal((await find()).coordinates.latitude, 34.52);
    assert.equal((await request(`/api/admin/projects/${id}`, { method: 'PATCH', session: admin, body: { ...payload, locationVerified: true } })).status, 409);
    assert.equal((await find()).coordinates.latitude, 34.52);
    assert.equal((await request(`/api/admin/projects/${id}`, { method: 'PATCH', session: admin, body: { action: 'unpublish' } })).status, 200);
    assert.equal(await find(), undefined);
  });

  await test("visit scheduling: explicit policy, private status, races, transitions and permissions", async () => {
    const shifted = new Date(Date.now() + (24 * 60 + 270) * 60000);
    const date = shifted.toISOString().slice(0, 10);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const policy = { projectId, timezone: 'Asia/Kabul', weekdays: [weekday], startTime: '09:00', endTime: '12:00', slotMinutes: 60, capacity: 1, staffCapacity: 1, active: true };
    const input = { project: 'TEST-001', fullName: 'Visit Fixture', phone: '+93700123456', email: '', date, time: '09:00', visitors: 2, notes: 'fixture note', locale: 'en' };
    assert.equal((await request(`/api/public/visits/slots?project=TEST-001&date=${date}`)).payload.configured, false);
    assert.equal((await request('/api/public/visits', { method: 'POST', body: input })).status, 409);
    assert.equal((await request('/api/admin/visits/policy', { method: 'PUT', session: sales, body: policy })).status, 403);
    assert.equal((await request('/api/admin/visits/policy', { method: 'PUT', session: admin, csrf: false, body: policy })).status, 403);
    assert.equal((await request('/api/admin/visits/policy', { method: 'PUT', session: admin, body: policy })).status, 200);
    const slots = await request(`/api/public/visits/slots?project=TEST-001&date=${date}`);
    assert.deepEqual(slots.payload.slots.map(slot => slot.time), ['09:00', '10:00', '11:00']);
    assert.equal(slots.payload.slots[0].startsAt, new Date(`${date}T09:00:00+04:30`).toISOString());
    const first = await request('/api/public/visits', { method: 'POST', body: input });
    assert.equal(first.status, 201, JSON.stringify(first.payload)); assert.match(first.payload.token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal((await request('/api/public/visits', { method: 'POST', body: input })).status, 409);
    const second = await request('/api/public/visits', { method: 'POST', body: { ...input, phone: '+93700123457' } });
    assert.equal(second.status, 201, JSON.stringify(second.payload));
    const listing = await request(`/api/admin/visits?projectId=${projectId}&from=${date}&to=${date}`, { session: sales });
    assert.equal(listing.status, 200); assert.equal(listing.payload.total, 2);
    assert.equal((await request('/api/admin/visits', { session: content })).status, 403);
    const [a, b] = listing.payload.appointments;
    const dashboard = await request('/api/admin/dashboard', { session: sales }); assert.equal(dashboard.payload.stats.pendingVisits, 2);
    const confirmations = await Promise.all([a, b].map(row => request(`/api/admin/visits/${row.id}`, { method: 'PATCH', session: sales, body: { action: 'confirm', assignedTo: staffIds.sales } })));
    assert.deepEqual(confirmations.map(r => r.status).sort(), [200, 409]);
    const confirmed = confirmations[0].status === 200 ? a : b; const waiting = confirmed.id === a.id ? b : a;
    const status = await request('/api/public/visits/status', { method: 'POST', body: { token: confirmed.id === a.id ? first.payload.token : second.payload.token } });
    assert.equal(status.status, 200); assert.equal(status.payload.appointment.status, 'confirmed');
    assert.ok(!JSON.stringify(status.payload).includes('Visit Fixture')); assert.ok(!JSON.stringify(status.payload).includes('+93700'));
    assert.equal((await request('/api/public/visits/status', { method: 'POST', body: { token: 'A'.repeat(43) } })).status, 404);
    assert.equal((await request('/api/admin/visits/policy', { method: 'PUT', session: admin, body: { ...policy, capacity: 2 } })).status, 409);
    assert.equal((await request('/api/admin/visits/policy', { method: 'PUT', session: admin, body: { ...policy, active: false } })).status, 200);
    assert.equal((await request(`/api/public/visits/slots?project=TEST-001&date=${date}`)).payload.configured, false);
    assert.equal((await request('/api/admin/visits/policy', { method: 'PUT', session: admin, body: policy })).status, 200);
    assert.equal((await request(`/api/admin/inquiries/portal/${confirmed.inquiryId}`, { method: 'PATCH', session: admin, body: { projectId: 1 } })).status, 409);
    const otherProject = await request('/api/admin/projects', { method: 'POST', session: admin, body: projectPayload('VISIT-OTHER') }); assert.equal(otherProject.status, 201);
    assert.equal((await request('/api/admin/visits/policy', { method: 'PUT', session: admin, body: { ...policy, projectId: otherProject.payload.id } })).status, 200);
    const other = await request('/api/public/visits', { method: 'POST', body: { ...input, project: 'VISIT-OTHER', phone: '+93700123458' } }); assert.equal(other.status, 201, JSON.stringify(other.payload));
    const otherRow = (await request(`/api/admin/visits?projectId=${otherProject.payload.id}`, { session: sales })).payload.appointments[0];
    assert.equal((await request(`/api/admin/visits/${otherRow.id}`, { method: 'PATCH', session: sales, body: { action: 'confirm', assignedTo: staffIds.sales } })).status, 409);
    assert.equal((await request(`/api/admin/visits/${confirmed.id}`, { method: 'PATCH', session: sales, body: { action: 'reschedule', date, time: '10:00', assignedTo: staffIds.sales } })).status, 200);
    assert.equal((await request('/api/public/visits/status', { method: 'POST', body: { token: confirmed.id === a.id ? first.payload.token : second.payload.token } })).payload.appointment.status, 'reschedule_requested');
    assert.equal((await request(`/api/admin/visits/${waiting.id}`, { method: 'PATCH', session: sales, body: { action: 'confirm', assignedTo: staffIds.sales } })).status, 200);
    assert.equal((await request(`/api/admin/visits/${waiting.id}`, { method: 'PATCH', session: sales, body: { action: 'cancel' } })).status, 200);
    assert.equal((await request(`/api/admin/visits/${confirmed.id}`, { method: 'PATCH', session: sales, body: { action: 'confirm', assignedTo: staffIds.sales } })).status, 200);
    assert.equal((await request(`/api/admin/visits/${confirmed.id}`, { method: 'PATCH', session: sales, body: { action: 'note', note: 'private fixture note' } })).status, 200);
    const detail = await request(`/api/admin/visits/${confirmed.id}`, { session: sales }); assert.ok(detail.payload.history.length >= 5); assert.equal(detail.payload.history.at(-1).note, 'private fixture note');
    assert.equal((await request(`/api/admin/visits/${confirmed.id}`, { method: 'PATCH', session: content, body: { action: 'cancel' } })).status, 403);
    assert.equal((await request(`/api/admin/visits/${confirmed.id}`, { method: 'PATCH', session: sales, body: { action: 'complete' } })).status, 409);
    assert.deepEqual((await request(`/api/public/visits/slots?project=TEST-001&date=${date}`)).payload.slots.map(slot => slot.time), ['09:00', '11:00']);
    assert.equal((await request('/api/public/visits/status', { method: 'POST', headers: { Origin: 'https://attacker.invalid' }, body: { token: first.payload.token } })).status, 403);
    const fixtureUnit = await request('/api/admin/units', { method: 'POST', session: admin, body: { projectId, code: 'VISIT-FIXTURE', floor: 1, areaSqm: 70, status: 'available' } });
    assert.equal(fixtureUnit.status, 201);
    const linked = await request('/api/public/visits', { method: 'POST', body: { ...input, unitId: fixtureUnit.payload.id, time: '11:00', phone: '+93700123459' } }); assert.equal(linked.status, 201, JSON.stringify(linked.payload));
    const linkedRow = (await request(`/api/admin/visits?projectId=${projectId}&from=${date}&to=${date}`, { session: sales })).payload.appointments.find(row => row.unit === 'VISIT-FIXTURE'); assert.ok(linkedRow);
    assert.equal((await request(`/api/admin/units/${fixtureUnit.payload.id}`, { method: 'PATCH', session: admin, body: { projectId: otherProject.payload.id } })).status, 409);
    assert.equal((await request(`/api/admin/inquiries/portal/${linkedRow.inquiryId}`, { method: 'PATCH', session: admin, body: { projectId: otherProject.payload.id } })).status, 409);
    const honeypot = await request('/api/public/visits', { method: 'POST', body: { ...input, website: 'spam.example', phone: '+93700123460' } }); assert.equal(honeypot.status, 201); assert.equal(honeypot.payload.token, null);
    assert.equal((await request(`/api/admin/visits?projectId=${projectId}&from=${date}&to=${date}`, { session: sales })).payload.total, 3);
  });

  await test("comparison uses published recorded units, shared pricing, approved media and fresh status", async () => {
    const allProjects = (await request('/api/admin/projects', { session: admin })).payload.projects;
    const secondProject = allProjects.find(p => p.code === 'VISIT-OTHER'); assert.ok(secondProject);
    const create = async (pid, code, area, price, notes) => request('/api/admin/units', { method: 'POST', session: admin, body: { projectId: pid, code, floor: 2, areaSqm: area, pricePerSqmMinor: price, bedrooms: 2, bathrooms: 1, unitType: 'fixture', status: 'available', notes } });
    const first = await create(projectId, 'COMPARE-A', 100, 125000, 'SECRET FIXTURE'); const second = await create(secondProject.id, 'COMPARE-B', 80, 150000, 'OTHER SECRET');
    assert.equal(first.status, 201, JSON.stringify(first.payload)); assert.equal(second.status, 201, JSON.stringify(second.payload));
    const ids = `${first.payload.id},${second.payload.id},${salesUnitId}`;
    const compared = await request(`/api/public/compare?ids=${ids}`);
    assert.equal(compared.status, 200, JSON.stringify(compared.payload)); assert.match(compared.headers.get('cache-control'), /no-store/);
    assert.equal(compared.payload.units.length, 3); assert.equal(compared.payload.units.find(u => u.id === first.payload.id).pricePerSqmMinor, 125000);
    assert.equal(compared.payload.units.find(u => u.id === second.payload.id).project.code, 'VISIT-OTHER');
    assert.equal(compared.payload.units.find(u => u.id === salesUnitId).status, 'sold');
    assert.ok(!JSON.stringify(compared.payload).includes('SECRET')); assert.ok(!JSON.stringify(compared.payload).includes('salePrice'));
    const inventory = (await request('/api/public/inventory?project=TEST-001')).payload.units.find(u => u.id === first.payload.id);
    assert.equal(inventory.pricePerSqmMinor, compared.payload.units.find(u => u.id === first.payload.id).pricePerSqmMinor);
    for (const value of ['', '1,1', '1,2,3,4,5', '0', '-1', '1foo']) assert.equal((await request(`/api/public/compare?ids=${value}`)).status, 400);
    const img = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#557766' } }).png().toBuffer();
    async function image(approved) { const form = new FormData(); form.set('file', new Blob([img], { type: 'image/png' }), 'fixture.png'); form.set('projectId', String(projectId)); if (approved) form.set('approved', 'true'); return request('/api/admin/media', { method: 'POST', session: admin, form }); }
    const publicImage = await image(true); const privateImage = await image(false); assert.equal(publicImage.status, 201); assert.equal(privateImage.status, 201);
    for (const [mediaId, kind] of [[publicImage.payload.id, 'plan'], [privateImage.payload.id, 'image']]) assert.equal((await request('/api/admin/unit-media', { method: 'POST', session: admin, body: { action: 'add', unitId: first.payload.id, mediaId, kind } })).status, 200);
    const withMedia = (await request(`/api/public/compare?ids=${first.payload.id}`)).payload.units[0]; assert.deepEqual(withMedia.media.map(m => m.url), [publicImage.payload.url]);
    assert.deepEqual((await request('/api/public/inventory?project=TEST-001')).payload.units.find(u => u.id === first.payload.id).media.map(m => m.url), [publicImage.payload.url]);
    assert.equal((await request(`/api/admin/media/${publicImage.payload.id}`, { method: 'PATCH', session: admin, body: { approved: false } })).status, 200);
    assert.deepEqual((await request(`/api/public/compare?ids=${first.payload.id}`)).payload.units[0].media, []);
    const reserved = await request('/api/admin/sales-workflow', { method: 'POST', session: sales, body: { action: 'reserve', unitId: second.payload.id, name: 'Private Test Buyer', phone: '+93700000001', expiresAt: '2100-01-01T00:00:00.000Z' } }); assert.equal(reserved.status, 200, JSON.stringify(reserved.payload));
    const fresh = await request(`/api/public/compare?ids=${ids}`); assert.equal(fresh.payload.units.find(u => u.id === second.payload.id).status, 'reserved'); assert.ok(!JSON.stringify(fresh.payload).includes('Private Test Buyer'));
    assert.equal((await request(`/api/admin/projects/${secondProject.id}`, { method: 'PATCH', session: admin, body: { action: 'unpublish' } })).status, 200);
    const hidden = await request(`/api/public/compare?ids=${ids}`); assert.ok(!hidden.payload.units.some(u => u.id === second.payload.id));
    assert.equal((await request(`/api/admin/projects/${secondProject.id}`, { method: 'PATCH', session: admin, body: { action: 'publish' } })).status, 200);
  });

  await test("logout revokes the session and CSRF is required", async () => {
    const noCsrf = await request("/api/admin/auth/logout", {
      method: "POST",
      session: sales,
      csrf: false,
      body: {},
    });
    assert.equal(noCsrf.status, 403);
    const logout = await request("/api/admin/auth/logout", {
      method: "POST",
      session: sales,
      body: {},
    });
    assert.equal(logout.status, 200);
    const session = await request("/api/admin/auth/session", { session: sales });
    assert.equal(session.status, 401);
  });

  await test("public website and public projects remain available", async () => {
    const home = await fetch(`${base}/`, { headers: { "Accept-Language": "fa" } });
    assert.equal(home.status, 200);
    const html = await home.text();
    assert.match(html, /<html lang="fa" dir="rtl"/);
    assert.ok(html.includes("kabul-plaza-v2-logo-web.webp"));

    const projects = await request("/api/public/projects");
    assert.equal(projects.status, 200);
    assert.ok(projects.payload.projects.length >= 5);
    const testProject = projects.payload.projects.find(
      (project) => project.id === "TEST-001",
    );
    assert.ok(testProject);
    assert.equal(testProject.locationVerified, undefined);
    assert.deepEqual(testProject.coordinates, { latitude: 34.5553, longitude: 69.2075 });
    assert.equal(testProject.map, undefined);
  });
}

try {
  await main();
} catch (error) {
  failed += 1;
  log(error instanceof Error ? error.stack || error.message : String(error));
} finally {
  if (server?.pid) {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
    await delay(500);
    try {
      process.kill(-server.pid, "SIGKILL");
    } catch {
      // Process group already exited.
    }
  }
  await rm(tempRoot, { recursive: true, force: true }).catch(() => undefined);
}

log(`\nIntegration result: ${passed} passed, ${failed} failed.`);
if (failed && serverLog) log(`\nServer log tail:\n${serverLog.slice(-10000)}`);
process.exit(failed ? 1 : 0);