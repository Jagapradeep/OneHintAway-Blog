// Layout snapshot: the regression net for refactors that must not change what readers see.
//
// It serves the built site (out/), opens every page at several widths in both themes, plus a
// set of interactive states (search, sign-in, account menu, code tabs, slides, visualizer)
// with the API mocked, and records for every element: its box, its text and the computed
// styles that decide how it looks (::before and ::after too). Elements are keyed by their
// position in the DOM (tag + index), never by class name, so renaming classes (CSS Modules)
// is invisible to it while any change in layout, colour, font or spacing is not.
//
//   npm run build                                    (the build to record)
//   npm run e2e:snapshot -- --out ../.snap/before.json
//   ... refactor, build again ...
//   npm run e2e:snapshot -- --out ../.snap/after.json
//   npm run e2e:compare -- ../.snap/before.json ../.snap/after.json
//
// Options: --pages <regex> (only matching paths), --quick (fewer widths), --browser <path>,
// --dir <folder> (a copy of out/ to record instead of out/).
// Live sites: --base <site url> --api <api url> --paths /,/about/,... records the deployed site
// instead of out/ (e.g. production vs staging). The API is still mocked, so counts are masked,
// both sites get the same answers and nothing is ever written to a real API.
// Browser: BROWSER_PATH, else Edge on Windows, else /usr/bin/google-chrome. One browser,
// one page at a time (Jaga's laptop is shared with work; see the skill's test-run rules).
// What it does not see: hover and focus styles, animation in motion, real phones, Safari.

import { createServer } from "node:http";
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv.includes("--dir") ? process.argv[process.argv.indexOf("--dir") + 1] : join(SITE, "out");
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};

if (args[0] === "--compare") {
  compare(args[1], args[2]);
} else {
  await capture(opt("--out", "../.snap/snapshot.json"));
}

// ---------------------------------------------------------------- capture

async function capture(outFile) {
  const { chromium } = await import("playwright-core");
  const browserPath =
    opt("--browser") ??
    process.env.BROWSER_PATH ??
    ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);
  const live = opt("--base");
  if (!live && !existsSync(OUT)) throw new Error("No out/ folder: run npm run build first");
  const apiUrl = live ? opt("--api", "").replace(/\/$/, "") : readApiUrl();
  const server = live ? null : await serve();
  const base = live ? live.replace(/\/$/, "") : `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: browserPath, ignoreDefaultArgs: ["--hide-scrollbars"] });
  const filter = new RegExp(opt("--pages", "."));
  const quick = args.includes("--quick");
  const pages = (live ? opt("--paths", "/").split(",") : listPages()).filter((p) => filter.test(p));
  const views = quick
    ? [{ w: 1280, h: 800, theme: "dark" }, { w: 360, h: 800, theme: "light" }]
    : [
        { w: 360, h: 800, theme: "dark" },
        { w: 768, h: 1024, theme: "dark" },
        { w: 1280, h: 800, theme: "dark" },
        { w: 360, h: 800, theme: "light" },
        { w: 1280, h: 800, theme: "light" },
      ];
  const snap = { apiUrl: !!apiUrl, styles: [], shots: {}, errors: {} };
  // Page errors and console errors, per page: a refactor must not add any.
  const watch = (page, key) => {
    const note = (text) => {
      // Known and harmless: Next's static export asks for prefetch files it never wrote.
      if (/__next\.|\.txt\b.*404|Failed to load resource.*404/.test(text)) return;
      (snap.errors[key()] ??= []).push(text.split("\n")[0].slice(0, 200));
    };
    page.on("pageerror", (e) => note("pageerror: " + e.message));
    page.on("console", (m) => m.type() === "error" && note("console: " + m.text()));
  };
  const styleIds = new Map();
  const intern = (s) => {
    if (!styleIds.has(s)) {
      styleIds.set(s, snap.styles.length);
      snap.styles.push(s);
    }
    return styleIds.get(s);
  };
  const record = async (key, page) => {
    const raw = await page.evaluate(collect);
    snap.shots[key] = raw.map(([path, box, text, style]) => [path, box, text, intern(style)]);
  };

  let n = 0;
  for (const v of views) {
    const ctx = await newContext(browser, v, apiUrl, { signedIn: false }, base);
    const page = await ctx.newPage();
    let current = "";
    watch(page, () => current);
    for (const p of pages) {
      current = `${p} @${v.w} ${v.theme}`;
      await open(page, base + p);
      await record(`${p} @${v.w} ${v.theme}`, page);
      if (++n % 25 === 0) console.log(`layout-snapshot: ${n} views`);
    }
    await ctx.close();
  }
  for (const s of scenarios(apiUrl)) {
    if (!filter.test(s.page)) continue;
    for (const v of s.views ?? [{ w: 1280, h: 800, theme: "dark" }, { w: 360, h: 800, theme: "light" }]) {
      const ctx = await newContext(browser, v, apiUrl, s, base);
      const page = await ctx.newPage();
      watch(page, () => `${s.name} @${v.w} ${v.theme}`);
      try {
        await open(page, base + s.page);
        await s.run(page, async (label) => record(`${s.name}: ${label} @${v.w} ${v.theme}`, page));
      } catch (err) {
        snap.shots[`${s.name} @${v.w} ${v.theme} FAILED`] = [[String(err.message).split("\n")[0], [], "", intern("")]];
        console.log(`layout-snapshot: scenario "${s.name}" failed at ${v.w}: ${String(err.message).split("\n")[0]}`);
      }
      await ctx.close();
    }
  }
  await browser.close();
  server?.close();
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(snap));
  const errorCount = Object.values(snap.errors).reduce((n, l) => n + l.length, 0);
  console.log(`layout-snapshot: ${Object.keys(snap.shots).length} snapshots, ${snap.styles.length} distinct styles, ${errorCount} page errors -> ${outFile}`);
}

function readApiUrl() {
  // The API address is baked into the build; find it in any page.
  const html = readFileSync(join(OUT, "index.html"), "utf8");
  for (const file of readdirSync(join(OUT, "_next", "static", "chunks"), { recursive: true })) {
    if (!String(file).endsWith(".js")) continue;
    const m = /"(https?:\/\/(?:localhost|127\.0\.0\.1|api\.[a-z.]+)(?::\d+)?)"/.exec(readFileSync(join(OUT, "_next", "static", "chunks", String(file)), "utf8"));
    if (m) return m[1];
  }
  return html.includes("data-acct") ? "http://localhost:8080" : "";
}

async function newContext(browser, v, apiUrl, s, base) {
  const ctx = await browser.newContext({
    viewport: { width: v.w, height: v.h },
    colorScheme: v.theme,
    reducedMotion: "reduce",
    isMobile: v.w < 500,
    hasTouch: v.w < 500,
  });
  await ctx.addInitScript(
    ([theme, signedIn]) => {
      try {
        localStorage.setItem("ohw.theme", theme);
        if (signedIn) localStorage.setItem("ohw.account", "1");
      } catch {}
    },
    [v.theme, !!s.signedIn],
  );
  if (apiUrl) await ctx.route(apiUrl + "/**", (route) => mockApi(route, s));
  // Analytics, fonts and anything else from elsewhere never load in a snapshot (nor a real API).
  const own = (href) => href.startsWith(base + "/") || (!!apiUrl && href.startsWith(apiUrl + "/"));
  await ctx.route((url) => !own(url.href), (route) => route.abort());
  return ctx;
}

// Canned answers in the API's real shapes (see the API contract in the onehintaway-blog skill).
async function mockApi(route, s) {
  const req = route.request();
  const url = new URL(req.url());
  const path = url.pathname;
  const json = (status, body, headers = {}) =>
    route.fulfill({
      status,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": new URL(req.headers().origin ?? req.url()).origin, "Access-Control-Allow-Credentials": "true", ...headers },
      body: body === undefined ? "" : JSON.stringify(body),
    });
  if (req.method() === "OPTIONS") {
    return route.fulfill({
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": req.headers().origin ?? "*",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE",
        "Access-Control-Allow-Headers": "Content-Type, X-OHW-CSRF",
      },
    });
  }
  if (path === "/api/v1/auth/me") return s.signedIn ? json(200, { email: "reader@example.com" }) : json(401, { status: 401 });
  if (path === "/api/v1/progress") return s.signedIn ? json(200, { done: ["kadane", "two-pointers"] }) : json(401, {});
  if (path.startsWith("/api/v1/progress/")) return json(204);
  if (path === "/api/v1/subscribers/me") return req.method() === "GET" ? json(200, { subscribed: false }) : json(204);
  if (path === "/api/v1/subscribers") return json(202);
  if (path === "/api/v1/auth/code") return json(202);
  if (path === "/api/v1/auth/session") return json(410, { status: 410 });
  if (path === "/api/v1/search")
    return json(200, [
      { slug: "sliding-window", number: 7, title: "Sliding window", pattern: "Sliding window", section: "Arrays and hashing" },
      { slug: "kadane", number: 12, title: "Kadane's algorithm", pattern: "Kadane's algorithm", section: "Arrays and hashing" },
    ]);
  if (/\/api\/v1\/posts\/[^/]+\/views$/.test(path)) return json(204);
  if (/\/api\/v1\/posts\/[^/]+\/copies$/.test(path)) return json(204);
  if (/\/api\/v1\/posts\/[^/]+\/stats$/.test(path)) return json(200, { slug: path.split("/")[4], views: 1234, copies: 5, copiesByLang: { java: 5 } });
  return json(404, {});
}

// Interactive states. Every control is found by its role and accessible name, never by class.
function scenarios(apiUrl) {
  const post = "/posts/kadane/";
  const viz = "/visualize/two-pointers/";
  const list = [
    {
      name: "code tabs",
      page: post,
      run: async (page, rec) => {
        await page.getByRole("tab", { name: /python/i }).first().click();
        await rec("python tab");
      },
    },
    {
      name: "slides",
      page: post,
      run: async (page, rec) => {
        await page.getByRole("button", { name: "Next slide" }).click();
        await page.waitForTimeout(400);
        await rec("second slide");
        await page.getByRole("button", { name: "Full screen" }).click();
        await page.waitForTimeout(400);
        await rec("full screen");
      },
    },
    {
      name: "theme switch",
      page: "/",
      run: async (page, rec) => {
        await page.getByRole("button", { name: "Switch between light and dark theme" }).click();
        await page.waitForTimeout(600); // colours ease over a few hundred ms
        await rec("switched");
      },
    },
    {
      name: "visualizer",
      page: viz,
      signedIn: true,
      run: async (page, rec) => {
        await page.getByRole("button", { name: "Step forward" }).first().waitFor({ timeout: 15000 });
        for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Step forward" }).first().click();
        await page.waitForTimeout(300);
        await rec("three steps");
      },
    },
  ];
  if (!apiUrl) return list;
  return list.concat([
    {
      name: "search",
      page: "/",
      run: async (page, rec) => {
        await page.getByRole("button", { name: "Search posts" }).click();
        await page.getByRole("searchbox", { name: "Search posts" }).or(page.getByRole("textbox", { name: "Search posts" })).first().fill("slid");
        await page.waitForTimeout(800);
        await rec("results");
      },
    },
    {
      name: "sign in",
      page: "/",
      run: async (page, rec) => {
        await page.getByRole("button", { name: "Sign in" }).first().click();
        await page.waitForTimeout(300);
        await rec("panel");
        const panel = page.locator("#acct-panel");
        await panel.getByPlaceholder("you@gmail.com").fill("reader@example.com");
        await panel.getByPlaceholder("you@gmail.com").press("Enter");
        await panel.getByPlaceholder("123456").waitFor({ timeout: 5000 });
        await rec("code step");
      },
    },
    {
      name: "account menu",
      page: "/",
      signedIn: true,
      run: async (page, rec) => {
        await page.getByRole("button", { name: "Your account" }).click();
        await page.waitForTimeout(300);
        await rec("menu");
      },
    },
    {
      name: "signed-in post",
      page: post,
      signedIn: true,
      run: async (page, rec) => {
        await page.waitForTimeout(500);
        await rec("ticks and views");
      },
    },
    {
      name: "visualizer gate",
      page: viz,
      run: async (page, rec) => {
        await page.waitForTimeout(500);
        await rec("signed out");
      },
    },
    {
      name: "footer signup",
      page: "/about/",
      run: async (page, rec) => {
        const box = page.getByRole("contentinfo").getByPlaceholder("you@gmail.com");
        await box.fill("reader@example.com");
        await box.press("Enter");
        await page.waitForTimeout(500);
        await rec("sent");
      },
    },
  ]);
}

async function open(page, url) {
  await page.goto(url, { waitUntil: "load" });
  // Lazy chunks (visualizer views) load after hydration; slide videos never go idle, so cap the wait.
  await page.waitForLoadState("networkidle", { timeout: 2500 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
}

// Runs in the page. Returns [path, [x, y, w, h], text, style] per element.
function collect() {
  const PROPS = [
    "display", "position", "top", "left", "right", "bottom", "z-index", "float", "overflow-x", "overflow-y",
    "visibility", "opacity", "transform", "clip-path", "pointer-events", "cursor",
    "color", "background-color", "background-image", "border-top", "border-right", "border-bottom", "border-left",
    "border-radius", "outline", "box-shadow", "filter", "backdrop-filter",
    "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-transform",
    "text-decoration-line", "text-align", "white-space", "text-overflow", "word-break", "-webkit-text-fill-color",
    "margin", "padding", "width", "height", "min-width", "max-width", "min-height", "max-height", "box-sizing",
    "flex-direction", "flex-wrap", "justify-content", "align-items", "align-self", "flex", "gap", "order",
    "grid-template-columns", "grid-template-rows", "grid-area", "list-style-type", "object-fit", "aspect-ratio",
    "transition-property", "animation-name", "scroll-snap-type", "fill", "stroke", "stroke-width", "content",
  ];
  const PSEUDO = ["content", "display", "position", "width", "height", "color", "background-color", "background-image", "border-top", "border-left", "transform", "top", "left", "opacity"];
  const out = [];
  const style = (el, pseudo, props) => {
    const cs = getComputedStyle(el, pseudo);
    if (pseudo && (cs.content === "none" || cs.content === "normal")) return "";
    return props.map((p) => cs.getPropertyValue(p)).join("|");
  };
  const walk = (el, path) => {
    const r = el.getBoundingClientRect();
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").slice(0, 80);
    const s = style(el, null, PROPS) + "||" + style(el, "::before", PSEUDO) + "||" + style(el, "::after", PSEUDO);
    out.push([path, [Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)], own, s]);
    const counts = {};
    for (const c of el.children) {
      const t = c.tagName.toLowerCase();
      if (t === "script" || t === "style" || t === "link" || t === "meta" || t === "noscript") continue;
      counts[t] = (counts[t] ?? 0) + 1;
      walk(c, `${path}>${t}${counts[t]}`);
    }
  };
  walk(document.documentElement, "html");
  // The page itself: sideways scroll is always a bug.
  out.push(["#page", [document.documentElement.scrollWidth - document.documentElement.clientWidth, document.documentElement.scrollHeight, 0, 0], document.title, ""]);
  return out;
}

function listPages() {
  const pages = [];
  for (const file of readdirSync(OUT, { recursive: true })) {
    const f = String(file).replaceAll("\\", "/");
    if (!f.endsWith(".html") || f.startsWith("_next/")) continue;
    if (f === "404.html") pages.push("/404.html");
    else if (f.endsWith("index.html")) pages.push("/" + f.slice(0, -"index.html".length));
  }
  return pages.sort();
}

function serve() {
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".mp4": "video/mp4", ".woff2": "font/woff2", ".txt": "text/plain", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = join(OUT, p);
    if (!relative(OUT, file).startsWith("..") && existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (relative(OUT, file).startsWith("..") || !existsSync(file)) {
      res.writeHead(404, { "Content-Type": "text/html" });
      return res.end(readFileSync(join(OUT, "404.html")));
    }
    res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// ---------------------------------------------------------------- compare

function compare(aFile, bFile) {
  const a = JSON.parse(readFileSync(aFile, "utf8"));
  const b = JSON.parse(readFileSync(bFile, "utf8"));
  let problems = 0;
  const report = (msg) => {
    if (problems++ < 60) console.log(msg);
  };
  const PROPS = collect.toString().match(/const PROPS = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g).map((s) => s.slice(1, -1));
  const PSEUDO = collect.toString().match(/const PSEUDO = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g).map((s) => s.slice(1, -1));
  const explain = (sa, sb) => {
    const [ea, ba, aa] = sa.split("||");
    const [eb, bb, ab] = sb.split("||");
    const diff = [];
    const one = (x, y, props, tag) => {
      const xs = (x ?? "").split("|");
      const ys = (y ?? "").split("|");
      props.forEach((p, i) => xs[i] !== ys[i] && diff.push(`${tag}${p}: ${xs[i]} -> ${ys[i]}`));
    };
    one(ea, eb, PROPS, "");
    one(ba, bb, PSEUDO, "::before ");
    one(aa, ab, PSEUDO, "::after ");
    return diff.slice(0, 4).join("; ");
  };
  for (const key of Object.keys(a.shots)) {
    if (!(key in b.shots)) {
      report(`MISSING in after: ${key}`);
      continue;
    }
    const mb = new Map(b.shots[key].map((e) => [e[0], e]));
    const seen = new Set();
    for (const [path, box, text, s] of a.shots[key]) {
      const e = mb.get(path);
      seen.add(path);
      if (!e) {
        report(`${key}\n  gone: ${path}`);
        continue;
      }
      if (box.join() !== e[1].join()) report(`${key}\n  box ${path}: ${box} -> ${e[1]}`);
      else if (text !== e[2]) report(`${key}\n  text ${path}: "${text}" -> "${e[2]}"`);
      else if (a.styles[s] !== b.styles[e[3]]) report(`${key}\n  style ${path}: ${explain(a.styles[s], b.styles[e[3]])}`);
    }
    for (const e of b.shots[key]) if (!seen.has(e[0])) report(`${key}\n  new: ${e[0]}`);
  }
  for (const key of Object.keys(b.shots)) if (!(key in a.shots)) report(`NEW in after: ${key}`);
  for (const [key, list] of Object.entries(b.errors ?? {})) {
    const before = new Set(a.errors?.[key] ?? []);
    for (const e of list) if (!before.has(e)) report(`${key}\n  new error: ${e}`);
  }
  console.log(problems ? `layout-compare: ${problems} difference(s)` : `layout-compare: identical (${Object.keys(a.shots).length} snapshots)`);
  process.exit(problems ? 1 : 0);
}
