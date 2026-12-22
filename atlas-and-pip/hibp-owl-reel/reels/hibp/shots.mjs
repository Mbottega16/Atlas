// Real haveibeenpwned.com screenshots (no email or password is ever typed).
import { chromium } from 'playwright-core';
const out = new URL('../../media/hibp/', import.meta.url).pathname;
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 760, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark' });
for (const [name, url] of [['home','https://haveibeenpwned.com/'],['passwords','https://haveibeenpwned.com/Passwords'],['notify','https://haveibeenpwned.com/NotifyMe']]) {
  await p.goto(url, { waitUntil: 'load', timeout: 60000 });
  await p.waitForTimeout(6000);
  await p.screenshot({ path: `${out}shot-${name}.png` });
  await p.screenshot({ path: `${out}shot-${name}-full.png`, fullPage: true });
  console.log(name, p.url(), await p.title());
}
await b.close();
