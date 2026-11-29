import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "../.npm-cache/browser/node_modules/playwright-core/index.mjs";

const base = process.env.PARCHI_TEST_URL ?? "http://localhost:3000";
const statePath = ".npm-cache/browser/phase5-state.json";
const headers = { "X-Parchi-Demo": "workspace" };

async function verifyRestart() {
  const { task, source } = JSON.parse(await readFile(statePath, "utf8"));
  const session = await fetch(base + "/api/demo/session", {
    method: "POST", headers: { ...headers, "content-type": "application/json" }, body: '{"actor":"anika"}',
  });
  assert.equal(session.status, 200);
  const cookie = session.headers.get("set-cookie").split(";")[0];
  const packet = await (await fetch(base + task.replace("/care/", "/api/tasks/") + "/handover", { headers: { cookie } })).json();
  assert.equal(packet.task.status, "Completed");
  assert.equal(packet.attachments[0].source.id, source);
  assert.equal(packet.discrepancy.confirmation.id, source);
  const file = await fetch(base + "/api/documents/" + source + "/file", { headers: { cookie } });
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), await readFile("fixtures/documents/demo-clarification.pdf"));
  console.log("PASS Compose restart retained attachment, completed handover, clinician confirmation and original PDF bytes.");
}

async function verifyBrowser() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 960 } });
    page.setDefaultTimeout(18000);
    await page.addInitScript(() => { window.parchiPrintCalls = 0; window.print = () => { window.parchiPrintCalls++; }; });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const heading = (name) => page.getByRole("heading", { name, exact: true });
    const text = (name) => page.getByText(name, { exact: true }).first().waitFor();
    const nav = (name) => page.getByRole("navigation", { name: "Mobile workspace" }).getByRole("link", { name, exact: true }).click();
    async function identity(actor) {
      await page.getByLabel("Demo identity").selectOption(actor);
      await page.waitForFunction((id) => document.querySelector(".identity select")?.value === id &&
        document.querySelector('main[aria-busy="false"] h1'), actor);
    }
    async function confirmReview() {
      await page.getByLabel("I checked the assigned patient, date and fields against the source.").check();
      await button("Confirm reviewed facts").click();
      await heading("Parchi Memory").waitFor();
    }
    async function ask(question) {
      await page.getByLabel("Your question").fill(question);
      await button("Ask").click();
    }
    async function checkWidth() {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    }

    await page.goto(base);
    await page.locator("main h1").waitFor();
    assert.equal((await page.request.get(base + "/api/health")).status(), 200);
    await nav("Records");
    await button("Add record").click();
    await button("Use 28 Nov sample").click();
    await heading("Review document").waitFor();
    await confirmReview();
    await text("Unresolved medication discrepancy");
    await page.getByRole("link", { name: /Draft a clarification task/ }).click();
    await page.getByLabel("I checked the patient, caregiver and clarification source.").check();
    await button("Save draft").click();
    await button("Assign task").click();
    await text("Assigned · Shubham");
    const task = new URL(page.url()).pathname;

    await identity("rohan");
    await text("Patient approval needed");
    assert.equal(await page.getByText("Unresolved medication discrepancy", { exact: true }).count(), 0);
    await button("Accept responsibility").click();
    await text("Accepted · Rohan");
    await button("Request record access in Circle").click();
    await button("Request read access").click();
    await text("Demo access request saved.");
    await identity("papa");
    await button("Grant read access").click();
    await text("Demo access granted.");
    await identity("anika");

    await nav("Records");
    await button("Add record").click();
    await page.locator("input[type=file]").setInputFiles("fixtures/documents/demo-clarification.pdf");
    await button("Upload and review").click();
    await heading("Review document").waitFor();
    assert.equal(await page.getByLabel("Documented action").inputValue(), "Replace");
    const source = new URL(page.url()).pathname.split("/")[2];
    await confirmReview();
    await text("Unresolved medication discrepancy");

    await page.goto(base + task);
    await heading("Handover packet").waitFor();
    await identity("rohan");
    await page.getByLabel("Reviewed supporting record").selectOption(source);
    await button("Link reviewed evidence").click();
    await heading("Supporting evidence").waitFor();
    await button("Mark complete").click();
    await text("Completed · Rohan");
    await text("Unresolved medication discrepancy");
    await checkWidth();
    await identity("anika");
    await button("Open Memory and compare the sources").click();
    await page.getByText("Record clinician confirmation", { exact: true }).click();
    await page.getByLabel("Confirmation source").selectOption(source);
    await page.getByLabel("Clinician or facility on source").fill("Demo Clinician One");
    await page.getByLabel("I verified the confirmation in the source.").check();
    await button("Record source confirmation").click();
    await text("Clinician source recorded");
    await page.getByRole("link", { name: /Clarification handover · Completed/ }).waitFor();

    await identity("rohan");
    await nav("Ask");
    await ask("Papa BP medicine");
    await heading("Medicine B").waitFor();
    await ask("Papa ki medical history doctor ko dikhane ke liye ready karo");
    await page.getByRole("link", { name: "Open doctor visit summary" }).click();
    await heading("Dev Rao").waitFor();
    await page.getByText(/Partial history/).waitFor();
    assert.equal(await page.getByText(/HbA1c/).count(), 0);
    await checkWidth();
    const refreshed = page.waitForResponse((response) => response.url().endsWith("/doctor-summary") && response.ok());
    await button("Print or save PDF").click();
    await refreshed;
    await page.waitForFunction(() => window.parchiPrintCalls === 1);
    await page.emulateMedia({ media: "print" });
    assert.equal(await page.locator(".topbar").isVisible(), false);
    assert.equal(await page.locator(".visit-print").isVisible(), true);
    const pdf = await page.pdf();
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
    await page.emulateMedia({ media: "screen" });

    const owner = await browser.newContext({ extraHTTPHeaders: headers });
    assert.equal((await owner.request.post(base + "/api/demo/session", { data: { actor: "papa" } })).status(), 200);
    assert.equal((await owner.request.post(base + "/api/patients/papa/consents", {
      data: { recipient: "rohan", kind: "Prescription", revoke: true },
    })).status(), 200);
    await owner.close();
    await button("Print or save PDF").click();
    await text("Summary unavailable");
    assert.equal(await page.evaluate(() => window.parchiPrintCalls), 1);
    const packet = await (await page.request.get(base + task.replace("/care/", "/api/tasks/") + "/handover")).json();
    assert.equal(packet.accessRequired, true);
    assert.equal(packet.attachments.length, 0);
    assert.equal(packet.discrepancy, null);
    assert.deepEqual(errors, []);
    await writeFile(statePath, JSON.stringify({ task, source }));
    console.log("PASS live browser: consent request, acceptance, upload, evidence link, completion, clinician confirmation, updated Ask, authorized printing and revocation.");
  } finally {
    await browser.close();
  }
}

if (process.argv.includes("--restart")) await verifyRestart();
else await verifyBrowser();
