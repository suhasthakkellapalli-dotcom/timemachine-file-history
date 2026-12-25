const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
(async () => {
  process.env.ARCHIVE_HOME = require("node:fs").mkdtempSync(
    require("node:path").join(require("node:os").tmpdir(), "time-test-"),
  );
  const child = spawn(...[".venv/Scripts/python.exe", ["app.py"]], {
    stdio: "inherit",
    env: { ...process.env, ...{} },
  });
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge" });
    const p = await browser.newPage();
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    const url = "http://127.0.0.1:4319";
    for (let i = 0; i < 60; i++) {
      if (child.exitCode !== null) throw Error("Server stopped");
      try {
        await p.goto(url);
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    const click = (id) => p.click("#" + id),
      fill = (id, v) => p.fill("#" + id, v),
      see = (t) => p.getByText(t, { exact: false }).first().waitFor();
    const fs = require("node:fs"),
      path = require("node:path");
    const dir = path.join(process.env.ARCHIVE_HOME, "Tracked");
    await see("No snapshots");
    const file = path.join(dir, "proposal.txt");
    fs.writeFileSync(file, "draft 1");
    await click("scan");
    await see("v1 ·");
    fs.writeFileSync(file, "draft two");
    await click("scan");
    await see("v2 ·");
    await click("scan");
    await p.waitForSelector("#scan:enabled");
    assert.equal(await p.locator("a").count(), 2);
    await click("versions button");
    await see("+draft two");
    await see("-draft 1");
    assert.equal((await p.request.get(url + "/api/diff/1")).status(), 404);
    await p.screenshot({ path: "preview.png", fullPage: true });
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      p.locator("a").last().click(),
    ]);
    assert.equal(fs.readFileSync(await dl.path(), "utf8"), "draft 1");
    assert.equal(fs.readFileSync(file, "utf8"), "draft two");
    fs.renameSync(file, path.join(dir, "renamed.txt"));
    fs.writeFileSync(path.join(dir, "big.bin"), Buffer.alloc(5242881));
    await click("scan");
    await see("Absent or skipped");
    await see("1 skipped");
    assert.equal((await p.request.get(url + "/api/version/999")).status(), 404);
    assert.equal(
      (await p.request.post(url + "/api/scan", { data: "bad" })).status(),
      400,
    );
    fs.writeFileSync(path.join(dir, "renamed.txt"), "autoscan");
    await p
      .getByText("Tracked · 2 versions", { exact: true })
      .waitFor({ timeout: 12000 });
    await p.setViewportSize({ width: 390, height: 844 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.equal(child.exitCode, null);
    assert.deepEqual(errors, []);
    console.log("PASS TimeMachine");
  } finally {
    require("node:child_process").spawnSync("taskkill", [
      "/PID",
      String(child.pid),
      "/T",
      "/F",
    ]);
    await browser?.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
