// 知华科技 · 在独立新库运行，所有口令临时生成
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { randomUUID as uuid } from "node:crypto";
import assert from "node:assert/strict";
import { setTimeout as pause } from "node:timers/promises";
const env = parseEnv(readFileSync(process.env.ORDER_TEST_ENV, "utf8"));
const base = "http://127.0.0.1:" + Number(env.WEB_PORT) + "/api/";
let count = 0;
function client() {
  let cookie = "";
  return async (path, data, status = 200) => {
    const res = await fetch(base + path, {
      method: data ? "POST" : "GET",
      headers: { "X-Order": "1", "Content-Type": "application/json", cookie },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    const value = await res.json().catch(() => ({}));
    assert(
      [status].flat().includes(res.status),
      path + " " + res.status + " " + value.error,
    );
    count++;
    return { ...value, http: res.status };
  };
}
const a = client(),
  k = client(),
  g = client();
const login = { login: "kitchen", password: uuid() };
await a("login", { login: "admin", password: env.ADMIN_PASSWORD });
await g("page?kind=tables", null, 401);
assert.equal(
  (await fetch(base + "submit", { method: "POST", body: "{}" })).status,
  403,
);
const cook = {
  ...login,
  key: login.login,
  kind: "accounts",
  org: 1,
  role: 3,
  title: "后厨测试",
  enabled: true,
};
delete cook.login;
await a("directory", cook);
await k("login", login);
assert.deepEqual(
  (await k("me")).menus.map((x) => x.code),
  ["kitchen"],
);
await k("page?kind=tables", null, 403);
await k("detail/tables/1", null, 403);
await k("directory", null, 403);
await k(
  "settings/tables",
  { id: 0, rev: 0, title: "测试", area: "前厅", seats: 1, price: 0 },
  403,
);
const row = async (desk = 2) => (await a("detail/tables/" + desk)).row;
const data = (r, line = 0, reason = "") => ({
  desk: r.id,
  rev: r.rev,
  line,
  reason,
  amount: r.amount || 0,
  visit: r.visit || 0,
});
const access = (r) => ({ desk: r.id, visit: r.visit, passcode: r.passcode });
const open = async (desk) => {
  await a("act/open", data(await row(desk)));
  return row(desk);
};
const t = await open(2),
  u = await open(3);
const code = access(t);
await k("act/pay", data(t), 403);
await g("menu", { ...code, desk: 3 }, 410);
await g("menu", { ...code, visit: u.visit }, 410);
await g("menu", { ...code, passcode: u.passcode }, 410);
const menu = await g("menu", code);
assert.equal(menu.dishes.length, 13);
const pick = { dish: 8, qty: 2, rev: 1 };
const order = (items = [pick]) => ({
  ...code,
  nonce: uuid(),
  items,
  note: "少葱",
});
await g("submit", { ...order(), price: 1 }, 400);
await g("submit", order([pick, pick]), 400);
for (const qty of [0, 1.2, -2, 100])
  await g("submit", order([{ ...pick, qty }]), 400);
await g("submit", { ...order(), desk: 3 }, 410);
const dish = menu.dishes.at(-1);
const setting = { ...dish, phase: "已沽清", seats: 0 };
await a("settings/dishes", setting);
await a("settings/dishes", setting, 409);
await g("submit", order([pick, { dish: dish.id, qty: 1, rev: 2 }]), 409);
assert.equal((await g("menu", code)).lines.length, 0);
console.log("权限、串桌、参数、沽清回滚通过");
await pause(1100);
const once = order();
const same = await Promise.all(
  Array.from({ length: 6 }, () => client()("submit", once)),
);
assert.equal(new Set(same.map((v) => v.ticket)).size, 1);
await g("submit", { ...once, note: "不同备注" }, 409);
const multi = await Promise.all(
  Array.from({ length: 6 }, () => client()("submit", order())),
);
assert.equal(new Set(multi.map((v) => v.ticket)).size, 6);
const snap = await g("menu", code);
assert.equal(snap.lines.length, 7);
assert.equal(snap.desk.amount, 17500);
assert.equal((await g("menu", access(u))).lines.length, 0);
console.log("6 路同号 1 单、6 路异号 6 单，共 175.00 元");
await a("act/pay", data(t), 409);
await a("act/clear", data(await row()), 409);
await a("act/pay", data(await row()), 409);
const [first, ...rest] = snap.lines;
await k("act/serve", data(t, first.id), 409);
await k("act/accept", data(u, first.id), 409);
await a("act/cancel", data(await row(), first.id), 400);
const race = async (path, d) => {
  const results = await Promise.all(
    Array.from({ length: 3 }, () => a("act/" + path, d, [200, 409])),
  );
  assert.equal(results.filter((x) => x.http === 200).length, 1);
};
await race("cancel", data(await row(), first.id, "顾客取消"));
await k("act/accept", data(t, first.id), 409);
await pause(1100);
for (const line of rest) {
  await k("act/accept", data(t, line.id));
  await k("act/serve", data(t, line.id));
}
const bill = await row();
assert.equal(bill.amount, 15000);
await a("act/pay", { ...data(bill), amount: 1 }, 409);
await race("pay", data(bill));
await g("menu", code, 410);
await g("submit", once, 410);
await a("act/cancel", data(await row(), rest[0].id, "退回"), 409);
await a("act/clear", data(await row()));
const again = await open(2);
await g("submit", order(), 410);
await g("menu", { ...code, visit: again.visit }, 410);
assert.equal((await g("menu", access(again))).lines.length, 0);
await a("act/rotate", data(again));
await g("menu", access(again), 410);
const paid = await a("detail/bills/" + t.visit);
assert.equal(paid.row.amount, 15000);
assert.equal(paid.lines.length, 7);
assert(!("passcode" in paid.row));
console.log("三路退菜、三路收银各一次成功，实收 150 元，换桌与换码旧会话失效");
await pause(1100);
const now = await row();
const concurrent = await Promise.all([
  g("submit", { ...order(), ...access(now) }, [200, 410]),
  a("act/pay", data(now), [200, 409]),
]);
assert.equal(concurrent.filter((r) => r.http === 200).length, 1);
const after = await a("detail/tables/2");
if (after.row.phase === "用餐中") {
  await a("act/cancel", data(after.row, after.lines[0].id, "测试退菜"));
  await a("act/pay", data(await row()));
}
await a("act/clear", data(await row()));
await a("act/pay", data(u));
await a("act/clear", data(await row(3)));
await a("directory", { ...cook, existing: true, enabled: false, password: "" });
await k("page?kind=kitchen", null, 401);
assert((await a("directory/page?kind=audit&q=线下结账")).total >= 3);
assert((await a("directory/page?kind=audit&q=denied")).total >= 7);
await a("logout", {});
await a("page?kind=tables", null, 401);
console.log("结账与加菜互斥，停用、退出、审计通过；HTTP 状态检查", count + 1);
