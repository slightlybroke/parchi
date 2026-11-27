import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";
import { chromium } from "../.npm-cache/browser/node_modules/playwright-core/index.mjs";

const base = process.env.PARCHI_TEST_URL ?? "http://localhost:3000";
const directory = "docs/screenshots";
const headers = { "X-Parchi-Demo": "workspace" };
const browser = await chromium.launch({ channel: "chrome", headless: true });

async function checkWidth(page, route) {
  const dimensions = await page.evaluate(() => ({ viewport: innerWidth, content: document.documentElement.scrollWidth,
    wide: [...document.querySelectorAll("main *")].filter((node) => node.getBoundingClientRect().right > innerWidth + 1)
      .slice(0, 6).map((node) => node.className).join(", ") }));
  assert.ok(dimensions.content <= dimensions.viewport, `${route} overflows at ${dimensions.viewport}px: ${dimensions.wide}`);
}

async function verifyRecovery() {
  const project = process.env.PARCHI_TEST_COMPOSE_PROJECT;
  assert.ok(project, "Set PARCHI_TEST_COMPOSE_PROJECT to a disposable running demo.");
  const docker = (...args) => promisify(execFile)(process.env.PARCHI_TEST_DOCKER ?? "docker", ["compose", "-p", project, ...args]);
  const page = await browser.newPage();
  const heading = page.locator("main h1");
  const banner = page.locator("main").getByRole("alert").filter({ hasText: "The Parchi service is unavailable. Try again." });
  await page.goto(base);
  await heading.waitFor();
  await docker("stop", "api");
  try {
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await banner.waitFor();
    assert.equal(await heading.count(), 0);
  } finally {
    await docker("up", "-d", "--wait");
  }
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await heading.waitFor();
  await banner.waitFor({ state: "hidden" });
  console.log("PASS actual backend outage hid the workspace and recovery cleared the failure banner.");
}

async function verifyScreens() {
  await mkdir(directory, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(base);
  await page.locator("main h1").waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Skip to content");
  assert.equal(await page.locator(".skip").evaluate((link) => link.matches(":focus-visible")), true);
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "workspace-main");
  const contrast = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    function luminance(token) {
      const hex = style.getPropertyValue(`--parchi-${token}`).trim().slice(1);
      const values = hex.match(/../g).map((pair) => parseInt(pair, 16) / 255);
      const linear = values.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    }
    return [["ink", "paper"], ["forest", "paper"], ["muted", "paper"], ["warning", "warning-bg"], ["danger", "danger-bg"]]
      .map(([foreground, background]) => {
        const [dark, light] = [luminance(foreground), luminance(background)].sort((a, b) => a - b);
        return (light + 0.05) / (dark + 0.05);
      });
  });
  assert.ok(contrast.every((ratio) => ratio >= 4.5), `Insufficient contrast: ${contrast.join(", ")}`);
  const created = await page.request.post(base + "/api/patients/papa/samples/rx-27", { headers });
  assert.equal(created.status(), 200);
  const { id } = await created.json();
  const routes = [
    ["home", "/", "Your family’s health, on record."],
    ["vault", "/vault", "Parchi Vault"],
    ["document-review", `/vault/${id}/review`, "Review document"],
    ["memory", "/memory", "Parchi Memory"],
    ["ask", "/ask", "Ask Parchi"],
    ["circle", "/circle", "Parchi Circle"],
    ["care", "/care", "Parchi Care"],
    ["handover", "/care/appointment", "Book Papa’s follow-up visit"],
    ["doctor-summary", "/care/summary", "Doctor visit summary"],
  ];
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width >= 1000 ? 1000 : 900 });
    for (const [name, route, title] of routes) {
      await page.goto(base + route);
      await page.getByRole("heading", { name: title, exact: true }).waitFor();
      if (name === "document-review") await page.getByRole("link", { name: "Open original PDF" }).waitFor();
      if (name === "handover") await page.getByRole("heading", { name: "Handover packet" }).waitFor();
      if (name === "doctor-summary") await page.getByRole("heading", { name: "Dev Rao" }).waitFor();
      if (name === "home") await page.locator(".demo-guide summary").click();
      if (name === "ask") {
        const input = page.getByLabel("Your question");
        const long = "पापा की बीपी की सबसे नई पर्ची और पुरानी दवा का नाम बताओ, Papa ke reviewed health records aur clinician source bhi dikhao";
        await input.fill(long);
        assert.equal(await input.inputValue(), long);
        await input.fill("Papa latest prescription");
        await page.getByRole("button", { name: "Ask", exact: true }).click();
        await page.getByRole("region", { name: "Fictional record result" }).waitFor();
      }
      if (name === "vault") {
        const search = page.getByRole("textbox", { name: "Search records" });
        await search.fill("No such fictional record");
        await page.getByText("No matching records", { exact: true }).waitFor();
        await search.clear();
      }
      const longText = name === "vault" ? ".record-row .row-copy strong" : name === "memory" ? ".timeline h2" : undefined;
      if (longText) {
        const label = page.locator(longText).first();
        const original = await label.textContent();
        await label.evaluate((node) => { node.textContent = "FictionalLongName".repeat(8); });
        try {
          await checkWidth(page, route);
        } finally {
          await label.evaluate((node, text) => { node.textContent = text; }, original);
        }
      }
      await checkWidth(page, route);
      const undersized = await page.getByRole("navigation").getByRole("link").evaluateAll((links) =>
        links.filter((link) => link.matches(".nav-link") && link.getBoundingClientRect().height > 0 &&
          link.getBoundingClientRect().height < 44).length);
      assert.equal(undersized, 0);
      if ([390, 1440].includes(width)) await page.screenshot({
        path: `${directory}/release-${name}-${width === 390 ? "mobile" : "desktop"}.png`, fullPage: true,
      });
    }
  }
  assert.deepEqual(errors, []);
  console.log("PASS nine live screens at 320, 390, 768 and 1440 pixels, contrast tokens, keyboard focus, navigation targets, empty search and long text.");
}

try {
  if (process.argv.includes("--outage")) await verifyRecovery();
  else await verifyScreens();
} finally {
  await browser.close();
}
