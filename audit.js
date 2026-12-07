#!/usr/bin/env node
// GEO Audit CLI
// Brug:
//   node audit.js https://example.com https://example2.com
//   node audit.js --file urls.txt
//   node audit.js --file urls.txt --out data/min_audit.json

const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const urls = [];
  let outFile = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--file" && argv[i + 1]) {
      const lines = fs
        .readFileSync(argv[++i], "utf8")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#"));
      urls.push(...lines);
    } else if (argv[i] === "--out" && argv[i + 1]) {
      outFile = argv[++i];
    } else if (/^https?:\/\//.test(argv[i])) {
      urls.push(argv[i]);
    }
  }
  if (!outFile) {
    const date = new Date().toISOString().slice(0, 10);
    outFile = `data/audit_${date}.json`;
  }
  return { urls, outFile };
}

async function auditUrl(page, url, collectorSrc) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
  return page.evaluate(`(async () => { ${collectorSrc}; return collect(); })()`);
}

async function main() {
  const { urls, outFile } = parseArgs(process.argv.slice(2));

  if (!urls.length) {
    console.error(
      "Brug: node audit.js [--file urls.txt] [--out output.json] <url1> [url2 ...]"
    );
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });

  const collectorSrc = fs.readFileSync(
    path.join(__dirname, "collector.js"),
    "utf8"
  );
  const results = {};

  const browser = await chromium.launch();
  let ok = 0, fail = 0;

  for (const url of urls) {
    process.stdout.write(`Auditing ${url} ... `);
    const page = await browser.newPage();
    try {
      results[url] = await auditUrl(page, url, collectorSrc);
      ok++;
      console.log("OK");
    } catch (err) {
      results[url] = { error: err.message };
      fail++;
      console.log(`FEJL: ${err.message}`);
    } finally {
      await page.close();
    }
  }

  await browser.close();

  fs.writeFileSync(outFile, JSON.stringify(results, null, 2));
  console.log(`\n${ok} OK, ${fail} fejl — gemt i ${outFile}`);
  console.log(`Score: python3 score.py ${outFile}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
