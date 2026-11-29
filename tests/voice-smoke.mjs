import assert from "node:assert/strict";
import { chromium } from "../.npm-cache/browser/node_modules/playwright-core/index.mjs";

const base = process.env.PARCHI_TEST_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const native = process.argv.includes("--native");
const headers = { "X-Parchi-Demo": "workspace" };

async function installMocks(page) {
  await page.addInitScript(() => {
    const mock = window.parchiVoiceTest = { starts: 0, aborts: 0, spoken: [], cancelled: 0, active: null };
    class Recognition {
      start() { mock.starts++; mock.active = this; this.onstart?.(); }
      stop() { this.onend?.(); }
      abort() { mock.aborts++; }
    }
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: Recognition });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      constructor(text) { this.text = text; }
    } });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [{ lang: "hi-IN", localService: true }, { lang: "en-IN", localService: true }],
      speak: (item) => mock.spoken.push(item.text),
      cancel: () => { mock.cancelled++; },
    } });
  });
}

async function askFromText(page, question) {
  await page.getByLabel("Your question").fill(question);
  await page.getByRole("button", { name: "Ask", exact: true }).click();
}

async function speakMock(page, text) {
  await page.getByRole("button", { name: "Start microphone" }).click();
  await page.getByText("Listening…", { exact: true }).waitFor();
  await page.evaluate((words) => {
    const recognition = window.parchiVoiceTest.active;
    recognition.onresult({ results: [{ 0: { transcript: words }, isFinal: false }] });
  }, text);
  await page.locator(".voice-status[role=status] p").getByText(text, { exact: true }).waitFor();
  await page.evaluate((words) => {
    window.parchiVoiceTest.active.onresult({ results: [{ 0: { transcript: words }, isFinal: true }] });
  }, text);
  await page.getByRole("button", { name: "Stop listening" }).click();
  await page.waitForFunction((words) => document.querySelector("#question")?.value === words, text);
}

async function verifyNative() {
  const context = await browser.newContext();
  await context.grantPermissions(["microphone"], { origin: base });
  const page = await context.newPage();
  await page.goto(base + "/ask");
  await page.getByRole("button", { name: "Start microphone" }).click();
  let nativeStatus;
  try {
    const status = page.getByText("Listening…", { exact: true });
    const error = page.locator("main [role=alert]");
    await status.or(error).first().waitFor({ timeout: 8000 });
    nativeStatus = await (await error.count() ? error.first() : status).textContent();
    if (nativeStatus === "Listening…") {
      try {
        await error.first().waitFor({ timeout: 6000 });
        nativeStatus = await error.first().textContent();
      } catch {
        nativeStatus = "Listening started. No human speech was supplied.";
      }
    }
  } catch {
    nativeStatus = "No terminal browser event within eight seconds.";
  }
  const inputDevices = await page.evaluate(async () => {
    const devices = await navigator.mediaDevices?.enumerateDevices();
    return devices?.filter((device) => device.kind === "audioinput").length ?? 0;
  });
  await context.close();
  console.log("Native browser attempt (no mocked APIs, fake input or human speech): " + nativeStatus);
  console.log("Chrome reported audio input devices: " + inputDevices);
}

async function verifyMocks() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(18000);
  await installMocks(page);
  await page.goto(base + "/ask");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const text = (value) => page.getByText(value, { exact: true }).first().waitFor();
  const nav = (name) => page.getByRole("navigation", { name: "Workspace", exact: true }).getByRole("link", { name, exact: true }).click();
  async function switchTo(actor) {
    await page.getByLabel("Demo identity").selectOption(actor);
    await page.waitForFunction((id) => document.querySelector(".identity select")?.value === id &&
      document.querySelector('main[aria-busy="false"] h1'), actor);
  }
  async function upload(path) {
    await nav("Vault");
    await button("Add record").click();
    await page.locator("input[type=file]").setInputFiles(path);
    await button("Upload and review").click();
    await page.getByRole("heading", { name: "Review document", exact: true }).waitFor();
    await page.getByLabel("I checked the assigned patient, date and fields against the source.").check();
    await button("Confirm reviewed facts").click();
    await page.getByRole("heading", { name: "Parchi Memory", exact: true }).waitFor();
  }

  await button("Start microphone").waitFor();
  assert.equal(await page.evaluate(() => window.parchiVoiceTest.starts), 0);
  for (const [code, message] of [
    ["not-allowed", /Microphone permission was denied/],
    ["audio-capture", /No microphone is available/],
    ["no-speech", /No speech was detected/],
    ["network", /speech service could not connect/],
  ]) {
    await button("Start microphone").click();
    await page.evaluate((kind) => window.parchiVoiceTest.active.onerror({ error: kind }), code);
    await page.getByRole("alert").getByText(message).waitFor();
    assert.equal(await page.getByLabel("Your question").inputValue(), "");
  }
  await askFromText(page, "Find Papa’s latest prescription");
  await page.getByRole("heading", { name: "Medicine A", exact: true }).waitFor();
  await button("Start microphone").click();
  await button("Cancel recording").click();
  assert.equal(await page.getByLabel("Your question").inputValue(), "Find Papa’s latest prescription");
  await button("Start microphone").click();
  await nav("Home");
  await page.waitForFunction(() => window.parchiVoiceTest.active.onerror === null);

  // Fresh demo volume required. Files are the Phase 3 synthetic PDFs, processed by the live API.
  await upload("fixtures/documents/demo-upload.pdf");
  await switchTo("papa");
  await nav("Circle");
  await button("Grant read access").click();
  await text("Demo access granted.");
  await switchTo("rohan");
  await nav("Ask Parchi");
  await speakMock(page, "Papa ki latest BP wali parchi dikhao");
  assert.equal(await page.getByRole("region", { name: "Fictional record result" }).count(), 0);
  await page.getByLabel("Your question").fill("पापा की बीपी वाली पर्ची दिखाओ");
  await button("Ask").click();
  await page.getByRole("link", { name: /Uploaded prescription/ }).waitFor();
  assert.equal(await page.evaluate(() => window.parchiVoiceTest.spoken.length), 0);
  await button("Play summary").click();
  await button("Stop playback").waitFor();
  await button("Stop playback").click();
  await page.getByLabel("Mute spoken responses").check();
  assert.equal(await button("Play summary").isDisabled(), true);
  await speakMock(page, "Purani wali bhi dikhao");
  await button("Ask").click();
  await page.getByRole("link", { name: /BP follow-up prescription/ }).waitFor();
  await speakMock(page, "Dono mein kya change hua?");
  await button("Ask").click();
  await page.getByRole("heading", { name: "Earlier record", exact: true }).waitFor();
  await page.getByRole("heading", { name: "Later record", exact: true }).waitFor();

  await switchTo("anika");
  await upload("fixtures/documents/demo-ambiguous.pdf");
  await nav("Ask Parchi");
  await speakMock(page, "Papa ki BP ki dawai");
  await button("Ask").click();
  await text("Unresolved medication discrepancy");
  const before = await (await page.request.get(base + "/api/tasks")).json();
  await speakMock(page, "Bhai ko Papa ki dawai par clinician se clarification ke liye bolo");
  await button("Ask").click();
  await page.getByRole("heading", { name: "Review care draft", exact: true }).waitFor();
  assert.deepEqual(await (await page.request.get(base + "/api/tasks")).json(), before);
  assert.equal(await button("Save care draft").isDisabled(), true);
  await page.getByLabel("I checked the patient, recipient and responsibility.").check();
  await button("Save care draft").click();
  await button("Assign task").waitFor();
  await button("Assign task").click();
  await text("Assigned · Shubham");

  await switchTo("rohan");
  await button("Accept responsibility").click();
  await button("Mark complete").click();
  await text("Completed · Rohan");
  await nav("Ask Parchi");
  await askFromText(page, "Papa BP medicine");
  await text("Unresolved medication discrepancy");
  await button("Play summary").click();
  await button("Stop playback").waitFor();
  const owner = await browser.newContext({ extraHTTPHeaders: headers });
  const ownerSession = await owner.request.post(base + "/api/demo/session", { data: { actor: "papa" } });
  assert.equal(ownerSession.status(), 200);
  assert.equal((await owner.request.post(base + "/api/patients/papa/consents", {
    data: { recipient: "rohan", kind: "Prescription", revoke: true },
  })).status(), 200);
  await page.waitForFunction(() => window.parchiVoiceTest.cancelled >= 2);
  await owner.close();
  await speakMock(page, "Purani wali bhi dikhao");
  await button("Ask").click();
  await text("Access restricted");
  await askFromText(page, "Papa ki parchi");
  await text("Access restricted");

  const unsupported = await browser.newPage();
  await unsupported.addInitScript(() => {
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: undefined });
    Object.defineProperty(window, "webkitSpeechRecognition", { configurable: true, value: undefined });
  });
  await unsupported.goto(base + "/ask");
  await unsupported.getByRole("button", { name: "Start microphone" }).click();
  await unsupported.getByRole("alert").getByText(/unavailable in this browser/).waitFor();
  await askFromText(unsupported, "Papa latest prescription");
  await unsupported.getByText("Unresolved medication discrepancy", { exact: true }).waitFor();
  console.log("PASS mocked browser voice, fallback, playback, live source queries, clarification task, consent revocation and upload regression.");
}

try {
  if (native) await verifyNative();
  else await verifyMocks();
} finally {
  await browser.close();
}
