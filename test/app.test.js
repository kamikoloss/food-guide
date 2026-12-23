import test from "node:test";
import assert from "node:assert/strict";
import { FOODS } from "../src/foods.js";
import { allocate } from "../src/allocate.js";
import worker from "../src/index.js";

const total = (xs) => xs.reduce((s, x) => s + x.count, 0);
const env = (run, success = true) => ({
  TEMPERATURE: "1", AI: { run },
  LIMITER_FLASH: { limit: async () => ({ success }) },
  LIMITER_CLEF2: { limit: async () => ({ success }) },
});
const post = (body) => new Request("http://x/api/taste", { method: "POST", body: JSON.stringify(body) });
const answer = (probabilities) => async () => ({ answers: { food: { probabilities } } });

test("食べ物は100種類、名前も絵文字も重複なし", () => {
  assert.equal(FOODS.length, 100);
  assert.equal(new Set(FOODS.map((f) => f[0])).size, 100);
  assert.equal(new Set(FOODS.map((f) => f[1])).size, 100);
});

test("72%と28%は72個と28個", () => {
  assert.deepEqual(allocate({ おにぎり: 0.28, ラーメン: 0.72 }), [
    { name: "ラーメン", count: 72 }, { name: "おにぎり", count: 28 },
  ]);
});

test("どんな分布でも合計は100個", () => {
  for (let i = 0; i < 2000; i++) {
    const p = Object.fromEntries(FOODS.map((f) => [f[1], Math.random() ** (i % 30)]));
    assert.equal(total(allocate(p)), 100);
  }
  assert.equal(total(allocate({ a: 1, b: 0 })), 100);
  assert.equal(total(allocate({ a: 1, b: 1, c: 1 })), 100);
});

test("temperature を上げると偏りがゆるむ", () => {
  const p = { a: 0.95, b: 0.05 };
  assert.ok(allocate(p, { temperature: 2 })[0].count < allocate(p)[0].count);
});

test("API: Clef に100択を渡し、絵文字つきで返す", async () => {
  let call;
  const run = (...args) => ((call = args), answer({ ラーメン: 0.72, おにぎり: 0.28 })());
  const res = await worker.fetch(post({ mood: "疲れた" }), env(run));
  assert.deepEqual((await res.json()).foods, [
    { name: "ラーメン", count: 72, emoji: "🍜" }, { name: "おにぎり", count: 28, emoji: "🍙" },
  ]);
  assert.equal(call[0], "@cf/cloudflare/clef-flash");
  assert.equal(Object.keys(call[1].questions.food.criteria).length, 100);
});

test("API: 異常系", async () => {
  const ok = env(answer({ ラーメン: 1 }));
  const status = async (req, e = ok) => (await worker.fetch(req, e)).status;
  assert.equal(await status(post({ mood: " " })), 400);
  assert.equal(await status(post(null)), 400);
  assert.equal(await status(post({ mood: "あ".repeat(201) })), 400);
  assert.equal(await status(post({ mood: "眠い" }), env(answer({}), false)), 429);
  assert.equal(await status(post({ mood: "眠い" }), env(answer({}))), 502);
  const quota = async () => { throw new Error("4006: you have used up your daily free allocation of 10,000 neurons"); };
  assert.equal(await status(post({ mood: "眠い" }), env(quota)), 503);
});

test("API: モデルを選べて、回数制限は別々", async () => {
  let used;
  const e = env(async (id) => ((used = id), answer({ ラーメン: 1 })()));
  e.LIMITER_CLEF2 = { limit: async () => ({ success: false }) };
  assert.equal((await worker.fetch(post({ mood: "眠い", model: "clef-2" }), e)).status, 429);
  assert.equal(used, undefined);
  assert.equal((await worker.fetch(post({ mood: "眠い", model: "clef-flash" }), e)).status, 200);
  e.LIMITER_CLEF2 = { limit: async () => ({ success: true }) };
  assert.equal((await worker.fetch(post({ mood: "眠い", model: "clef-2" }), e)).status, 200);
  assert.equal(used, "@cf/cloudflare/clef-2");
  for (const model of ["gpt", "toString", 1, ""]) {
    assert.equal((await worker.fetch(post({ mood: "眠い", model }), e)).status, 400);
  }
});
