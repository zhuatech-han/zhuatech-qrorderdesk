import test from "node:test";
import assert from "node:assert/strict";
import { money } from "../frontend/src/common.js";
test("分转人民币，两位小数", () => {
  assert.equal(money(3950), "¥39.50");
  assert.equal(money(1), "¥0.01");
  assert.equal(money(100000000 * 99 * 30), "¥2970000000.00");
});
