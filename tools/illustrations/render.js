// Renders dish sketches to transparent PNGs with the preinstalled Chromium.
// Usage: node tools/illustrations/render.js specs.json outDir
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

(async () => {
  const [specFile, outDir] = process.argv.slice(2);
  const specs = JSON.parse(fs.readFileSync(specFile, "utf8"));
  fs.mkdirSync(outDir, { recursive: true });
  const lib = fs.readFileSync(path.join(__dirname, "sketch.js"), "utf8");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
  await page.setContent("<html><body style='margin:0;background:transparent'><div id='s'></div></body></html>");
  await page.addScriptTag({ content: lib });
  for (const spec of specs) {
    await page.evaluate((sp) => { document.getElementById("s").innerHTML = window.drawDish(sp); }, spec);
    const el = await page.$("#s svg");
    await el.screenshot({ path: path.join(outDir, spec.slug + ".png"), omitBackground: true });
  }
  await browser.close();
  console.log("rendered", specs.length);
})();
