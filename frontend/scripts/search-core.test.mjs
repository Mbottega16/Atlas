import test from "node:test";
import assert from "node:assert/strict";
import { indexEntry, rank } from "../src/lib/searchCore.js";
const pool = [["Exist tracker"], ["EXIF viewer"], ["Reverse Whois"], ["Domain owner stories own domain"], ["Diagram tool"], ["Palette picker"]]
  .map(([title], i) => indexEntry({ id: i + 1, title, tags: [], category: "x", link: "https://e.com", description: "" }));
const titles = (q) => rank(pool, q).items.map((e) => e.title);
test("a short word never typo-matches when a real hit exists", () => assert.deepEqual(titles("exif "), ["EXIF viewer"]));
test("a short word allows one wrong letter, not two", () => {
  assert.deepEqual(titles("exkf "), ["EXIF viewer"]);
  assert.deepEqual(titles("ekkf "), []);
});
test("typos still work", () => assert.deepEqual(titles("palete "), ["Palette picker"]));
test("who owns a domain means whois", () => assert.deepEqual(titles("who owns a domain"), ["Reverse Whois"]));
test("synonyms match", () => assert.deepEqual(titles("flowchart"), ["Diagram tool"]));
