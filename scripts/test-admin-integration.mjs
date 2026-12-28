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

const root = process.cwd();
const port = 3300 + Math.floor(Math.random() * 300);
const base = `http://127.0.0.1:${port}`;
const tempRoot = await mkdtemp(path.join(tmpdir(), "kabul-plaza-phase02-"));
const env = {
  ...process.env,
  NODE_ENV: "development",
  DATABASE_URL: "",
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
  log("Preparing isolated database and administrator…");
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
    assert.equal(result.payload.database, "pglite");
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
      ["/api/admin/reports?type=sales", { admin: 200, sales: 200, content: 403, viewer: 200 }],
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

  await test("body limits reject chunked JSON without Content-Length", async () => {
    const json = await fetch(`${base}/api/admin/projects`, {
      method: "POST",
      headers: { Origin: base, Cookie: admin.cookie, "x-csrf-token": admin.csrf, "Content-Type": "application/json" },
      body: new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(140_000).fill(32)); controller.close(); } }),
      duplex: "half",
    });
    assert.equal(json.status, 413);

  });

  await test("new passwords cannot exceed the bcrypt 72-byte boundary", async () => {
    for (const password of ["A1" + "x".repeat(71), "A1" + "ی".repeat(36)]) {
      const result = await request("/api/admin/users", { method: "POST", session: superAdmin,
        body: { name: "Invalid", email: "overlong@test.local", password, role: "viewer", active: true } });
      assert.equal(result.status, 400);
    }
  });

  await test("apartment units enforce real recorded sales and update dashboard totals", async () => {
    const invalidSale = await request("/api/admin/units", {
      method: "POST",
      session: sales,
      body: {
        projectId,
        code: "A-101",
        floor: 1,
        areaSqm: 145,
        bedrooms: 3,
        status: "sold",
        salePrice: null,
      },
    });
    assert.equal(invalidSale.status, 400);

    const created = await request("/api/admin/units", {
      method: "POST",
      session: sales,
      body: {
        projectId,
        code: "A-101",
        floor: 1,
        areaSqm: 145,
        bedrooms: 3,
        status: "sold",
        salePrice: 185000,
        soldAt: "2026-12-03T10:00:00.000Z",
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.payload));
    salesUnitId = created.payload.id;

    const contentProject = await request(`/api/admin/projects/${projectId}`, { session: content });
    assert.equal(contentProject.status, 200);
    assert.deepEqual(contentProject.payload.units, []);
    const salesProject = await request(`/api/admin/projects/${projectId}`, { session: sales });
    assert.equal(salesProject.payload.units.length, 1);
    assert.deepEqual(salesProject.payload.media, []);
    const contentDashboard = await request("/api/admin/dashboard", { session: content });
    assert.deepEqual(contentDashboard.payload.recentActivity, []);

    const dateUpdate = await request(`/api/admin/units/${salesUnitId}`, {
      method: "PATCH", session: sales, body: { soldAt: "2026-12-02T10:00:00.000Z" },
    });
    assert.equal(dateUpdate.status, 200);
    const dateCheck = await request(`/api/admin/projects/${projectId}`, { session: sales });
    assert.equal(dateCheck.payload.units[0].soldAt, "2026-12-02T10:00:00.000Z");

    const dashboard = await request("/api/admin/dashboard", { session: admin });
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.payload.stats.soldUnits, 1);
    assert.equal(dashboard.payload.stats.units, 1);
    assert.equal(dashboard.payload.stats.availableUnits, 0);
    assert.equal(dashboard.payload.stats.projects, 5);

    const updated = await request(`/api/admin/units/${salesUnitId}`, {
      method: "PATCH",
      session: sales,
      body: { status: "reserved" },
    });
    assert.equal(updated.status, 200);
    const available = await request(`/api/admin/units/${salesUnitId}`, {
      method: "PATCH",
      session: sales,
      body: { status: "available" },
    });
    assert.equal(available.status, 200);
    const soldAgain = await request(`/api/admin/units/${salesUnitId}`, {
      method: "PATCH",
      session: sales,
      body: { status: "sold", salePrice: 185000, soldAt: "2026-12-03T10:00:00.000Z" },
    });
    assert.equal(soldAgain.status, 200);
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

    const replacementImage = await sharp({
      create: {
        width: 1200,
        height: 800,
        channels: 3,
        background: { r: 184, g: 135, b: 50 },
      },
    })
      .jpeg()
      .toBuffer();
    const replacementForm = new FormData();
    replacementForm.set(
      "file",
      new Blob([replacementImage], { type: "image/jpeg" }),
      "replacement.jpg",
    );
    const replaced = await request(`/api/admin/media/${secondUpload.payload.id}`, {
      method: "PUT",
      session: content,
      form: replacementForm,
    });
    assert.equal(replaced.status, 200, JSON.stringify(replaced.payload));
    assert.notEqual(replaced.payload.url, secondUpload.payload.url);
    assert.equal(replaced.payload.mimeType, "image/webp");
    const oldReplacement = await request(secondUpload.payload.url);
    assert.equal(oldReplacement.status, 404);
    const newReplacement = await request(replaced.payload.url);
    assert.equal(newReplacement.status, 200);
    assert.equal(newReplacement.headers.get("content-type"), "image/webp");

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

    const heroText = await request("/api/admin/content", {
      method: "PUT", session: content,
      body: { key: "hero", locale: "en", published: true, value: {
        slides: [], heroCopy: { headline: "A new headline", galleryButton: "Our photos", communitiesValue: "7", communitiesLabel: "Our communities", warrantyValue: "3", warrantySuffix: "yr", warrantyLabel: "Warranty", deedsValue: "95", deedsSuffix: "%", deedsLabel: "Verified deeds" },
      } },
    });
    assert.equal(heroText.status, 200, JSON.stringify(heroText.payload));
    const invalidHeroText = await request("/api/admin/content", {
      method: "PUT", session: content,
      body: { key: "hero", locale: "en", published: true, value: { slides: [], heroCopy: { headline: "x".repeat(181) } } },
    });
    assert.equal(invalidHeroText.status, 400);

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

    const gallery = await request("/api/admin/content", {
      method: "PUT",
      session: content,
      body: {
        key: "gallery",
        locale: "en",
        published: true,
        value: {
          youtubeUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
          items: [
            {
              image: "/images/hero-tower.jpg",
              caption: "Managed gallery view",
              category: "exteriors",
            },
          ],
        },
      },
    });
    assert.equal(gallery.status, 200, JSON.stringify(gallery.payload));

    const backgrounds = await request("/api/admin/content", {
      method: "PUT", session: content,
      body: { key: "backgrounds", locale: "en", published: true, value: { about: "/images/hero-tower.jpg", communities: "/images/hero-courtyard.jpg" } },
    });
    assert.equal(backgrounds.status, 200, JSON.stringify(backgrounds.payload));
    const badYoutube = await request("/api/admin/content", {
      method: "PUT", session: content,
      body: { key: "gallery", locale: "en", published: true, value: { items: [], youtubeUrl: "https://youtube.com.evil.example/watch?v=M7lc1UVf-VE" } },
    });
    assert.equal(badYoutube.status, 400);
    const badBackground = await request("/api/admin/content", {
      method: "PUT", session: content,
      body: { key: "backgrounds", locale: "en", published: true, value: { about: "https://evil.example/image.jpg" } },
    });
    assert.equal(badBackground.status, 400);

    const publicFa = await request("/api/public/content?locale=fa");
    assert.equal(publicFa.status, 200);
    assert.equal(publicFa.payload.content.hero.slides[0].title, "اسلاید مدیریت‌شده");
    const publicEn = await request("/api/public/content?locale=en");
    assert.equal(publicEn.payload.content.faq.items[0].question, "Can I schedule a visit?");
    assert.equal(publicEn.payload.content.social.items[0].platform, "Instagram");
    assert.equal(publicEn.payload.content.company.title, "Built around better living");
    assert.equal(publicEn.payload.content.hero.heroCopy.headline, "A new headline");
    assert.equal(publicEn.payload.content.hero.heroCopy.communitiesValue, "7");
    assert.equal(publicEn.payload.content.hero.heroCopy.warrantyValue, "3");
    assert.equal(publicFa.payload.content.hero.heroCopy.headline, "");
    assert.equal(publicEn.payload.content.backgrounds.about, "/images/hero-tower.jpg");
    assert.equal(publicEn.payload.content.gallery.youtubeUrl, "https://www.youtube.com/watch?v=M7lc1UVf-VE");
    assert.equal(
      publicEn.payload.content.gallery.items[0].caption,
      "Managed gallery view",
    );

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

    const currency = await request("/api/admin/settings", {
      method: "PUT",
      session: admin,
      body: {
        key: "currency",
        value: { currency: "USD", currencyDisplay: "code", usdToAfnRate: 70.5 },
      },
    });
    assert.equal(currency.status, 200);
    const slideshow = await request("/api/admin/settings", {
      method: "PUT",
      session: admin,
      body: {
        key: "slideshow",
        value: { heroSeconds: 8.5, gallerySeconds: 6.5, projectSeconds: 5.5 },
      },
    });
    assert.equal(slideshow.status, 200, JSON.stringify(slideshow.payload));

    const publicContent = await request("/api/public/content?locale=en");
    assert.equal(publicContent.payload.settings.company.email, "info@example.test");
    assert.equal(publicContent.payload.settings.slideshow.heroSeconds, 8.5);
    assert.equal(publicContent.payload.settings.slideshow.gallerySeconds, 6.5);
    assert.equal(publicContent.payload.settings.slideshow.projectSeconds, 5.5);
  });

  await test("reports use real sales/inquiries and export functional Excel/PDF", async () => {
    for (const type of ["sales", "inquiries", "projects", "units"]) {
      const result = await request(`/api/admin/reports?type=${type}&locale=en`, {
        session: sales,
      });
      assert.equal(result.status, 200, `${type}: ${JSON.stringify(result.payload)}`);
      assert.ok(Array.isArray(result.payload.report.rows));
      if (type === "sales") {
        assert.equal(result.payload.report.summary.amount, 185000);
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

    for (const [locale, summaryLabel, soldLabel] of [
      ["en", "Records", "Sold"], ["fa", "رکوردها", "فروخته‌شده"], ["ps", "ریکارډونه", "پلورل شوی"],
    ]) {
      const exported = await request(`/api/admin/reports?type=sales&locale=${locale}&format=xlsx`, { session: sales });
      assert.equal(exported.status, 200);
      const book = new ExcelJS.Workbook();
      await book.xlsx.load(exported.payload);
      const sheet = book.worksheets[0];
      assert.ok(String(sheet.getCell("A2").value).includes(summaryLabel));
      assert.equal(sheet.getCell("E5").value, soldLabel);
      assert.equal(Boolean(sheet.views[0].rightToLeft), locale !== "en");
    }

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

  await test("audit logs record privileged operations but restrict readers", async () => {
    const events = await request("/api/admin/audit-logs?limit=100", {
      session: superAdmin,
    });
    assert.equal(events.status, 200);
    assert.ok(events.payload.events.length > 5);
    const actions = events.payload.events.map((event) => event.action);
    assert.ok(actions.includes("admin.project.create"));
    assert.ok(actions.includes("admin.media.upload"));
    assert.ok(actions.includes("admin.media.replace"));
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
    const before = await request("/api/admin/reports?type=sales", {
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
    assert.match(html, /<html lang="en" dir="ltr"/);
    assert.ok(html.includes("kabul-plaza-mark-512.webp"));
    assert.ok(html.includes("Project TEST-001"), "Homepage must use published database projects, not fallback data");
    assert.ok(html.includes("document.documentElement.dataset.theme"));

    const about = await fetch(`${base}/about`);
    assert.equal(about.status, 200);
    const aboutHtml = await about.text();
    assert.match(aboutHtml, /<html lang="en" dir="ltr"/);
    assert.ok(aboutHtml.includes("Built on trust. Designed for lasting value."));
    assert.ok(aboutHtml.includes("Our company"));

    const sitemap = await fetch(`${base}/sitemap.xml`);
    assert.equal(sitemap.status, 200);
    assert.match(await sitemap.text(), /https:\/\/kabulplaza\.com\/about/);

    const projects = await request("/api/public/projects");
    assert.equal(projects.status, 200);
    assert.ok(projects.payload.projects.length >= 5);
    const testProject = projects.payload.projects.find(
      (project) => project.id === "TEST-001",
    );
    assert.ok(testProject);
    assert.equal(testProject.locationVerified, undefined);
    assert.equal(testProject.map.x, 45);
    assert.deepEqual(testProject.coordinates, { latitude: 34.5553, longitude: 69.2075 });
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

log(`\nPhase 02 integration result: ${passed} passed, ${failed} failed.`);
if (failed && serverLog) log(`\nServer log tail:\n${serverLog.slice(-10000)}`);
process.exit(failed ? 1 : 0);