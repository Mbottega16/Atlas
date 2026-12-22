// Phone-size screenshots of the real sites for the phone mockups. Nothing is typed, uploaded or submitted.
//   node src/mobile-shots.mjs
import { chromium } from 'playwright-core';
const ROOT = new URL('../media/', import.meta.url).pathname;
const pages = [
  ['hibp', 'm-home', 'https://haveibeenpwned.com/'], ['hibp', 'm-passwords', 'https://haveibeenpwned.com/Passwords'], ['hibp', 'm-notify', 'https://haveibeenpwned.com/NotifyMe'],
  ['virustotal', 'm-url', 'https://www.virustotal.com/gui/home/url'], ['virustotal', 'm-upload', 'https://www.virustotal.com/gui/home/upload'], ['virustotal', 'm-report', 'https://www.virustotal.com/gui/domain/wikipedia.org'],
];
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'dark',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
for (const [reel, name, url] of pages) {
  await p.goto(url, { waitUntil: 'load', timeout: 60000 });
  await p.waitForTimeout(9000);
  await p.screenshot({ path: `${ROOT}${reel}/${name}.png` });
  await p.screenshot({ path: `${ROOT}${reel}/${name}-full.png`, fullPage: true });
  console.log(reel, name, p.url(), await p.title());
}
await b.close();
