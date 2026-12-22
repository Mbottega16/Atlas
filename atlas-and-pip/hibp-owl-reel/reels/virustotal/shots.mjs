// Real VirusTotal pages. Nothing is uploaded, pasted or submitted; the domain page is an existing public report.
import { chromium } from 'playwright-core';
const out = new URL('../../media/virustotal/', import.meta.url).pathname;
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 760, height: 900 }, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' });
for (const [name, url] of [['url','https://www.virustotal.com/gui/home/url'],['file','https://www.virustotal.com/gui/home/upload'],['search','https://www.virustotal.com/gui/home/search'],['report','https://www.virustotal.com/gui/domain/wikipedia.org']]) {
  await p.goto(url, { waitUntil: 'load', timeout: 60000 });
  await p.waitForTimeout(9000);
  await p.screenshot({ path: `${out}shot-${name}.png` });
  console.log(name, p.url(), await p.title());
}
await b.close();
