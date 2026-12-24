// Settings that differ between the EC2 server and Vercel + Supabase.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hasDb, isSupabase, isSupabasePooler, poolMax, readCa } from "./db";
import { packStat, unpackStat } from "./store";

test("Supabase addresses are told apart from RDS", () => {
  const pooler = "postgres://jobhub_site.abc:p@aws-0-us-east-1.pooler.supabase.com:6543/postgres";
  assert.ok(isSupabasePooler(pooler) && isSupabase(pooler));
  assert.ok(isSupabase("postgres://postgres:p@db.abc.supabase.co:5432/postgres") && !isSupabasePooler("postgres://postgres:p@db.abc.supabase.co:5432/postgres"));
  assert.ok(!isSupabase("postgres://u:p@database-1.x.us-east-1.rds.amazonaws.com:5432/jobhub"));
  assert.ok(!isSupabase("postgres://u:p@evil.example/pooler.supabase.com"));
});

test("each copy of the site on Vercel holds only a few connections", () => {
  assert.equal(poolMax(true, { VERCEL: "1" }), 4);
  assert.equal(poolMax(true, {}), 12);
  assert.equal(poolMax(false, {}), 5);
  assert.equal(poolMax(true, { VERCEL: "1", DB_POOL_MAX: "2" }), 2);
});

test("Vercel uses the database only when told to", () => {
  const old = { ...process.env };
  try {
    process.env.DATABASE_URL = "postgres://u:p@h/d";
    process.env.VERCEL = "1";
    delete process.env.USE_DB_ON_VERCEL;
    assert.equal(hasDb(), false);
    process.env.USE_DB_ON_VERCEL = "1";
    assert.equal(hasDb(), true);
  } finally {
    process.env = old;
  }
});

test("the certificate can be given as text", () => {
  const pem = "-----BEGIN CERTIFICATE-----\\nabc\\n-----END CERTIFICATE-----";
  assert.equal(readCa(pem), "-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----");
});

test("large saved counts can be stored compressed, and both forms are read", () => {
  const big = JSON.stringify({ ver: "1", v: Array.from({ length: 9000 }, (_, i) => ({ key: "Python", city: `City ${i}`, n: i })) });
  const packed = packStat(big, true);
  assert.ok(packed.startsWith("gz:") && packed.length < big.length / 3);
  assert.equal(unpackStat(packed), big);
  assert.equal(unpackStat(packStat(big, false)), big);
  assert.equal(packStat("{}", true), "{}");
});
