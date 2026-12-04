import { test } from "node:test";
import assert from "node:assert/strict";
import { countryFromHeaders, countryFromTimeZone, isBot } from "./geo";

test("country from a CDN header", () => {
  assert.equal(countryFromHeaders(new Headers({ "cloudfront-viewer-country": "IN" })), "India");
  assert.equal(countryFromHeaders(new Headers({ "cf-ipcountry": "gb" })), "United Kingdom");
  assert.equal(countryFromHeaders(new Headers({ "cf-ipcountry": "XX" })), undefined);
  assert.equal(countryFromHeaders(new Headers({ "cf-ipcountry": "T1", "x-vercel-ip-country": "US" })), "United States");
  assert.equal(countryFromHeaders(new Headers()), undefined);
});

test("country from the browser's time zone", () => {
  assert.equal(countryFromTimeZone("Asia/Calcutta"), "India");
  assert.equal(countryFromTimeZone("Asia/Kolkata"), "India");
  assert.equal(countryFromTimeZone("America/Los_Angeles"), "United States");
  assert.equal(countryFromTimeZone("America/Indiana/Indianapolis"), "United States");
  assert.equal(countryFromTimeZone("America/Toronto"), "Canada");
  assert.equal(countryFromTimeZone("Australia/Sydney"), "Australia");
  assert.equal(countryFromTimeZone("Europe/London"), "United Kingdom");
  assert.equal(countryFromTimeZone("UTC"), undefined);
  assert.equal(countryFromTimeZone(""), undefined);
});

test("robots get the worldwide page", () => {
  assert.equal(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"), true);
  assert.equal(isBot("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"), false);
});
