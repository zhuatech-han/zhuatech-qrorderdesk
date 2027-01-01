// 知华科技 · 仅在隔离验收库运行
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { chromium } from "playwright";
import { parseEnv } from "node:util";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const env = parseEnv(readFileSync(process.env.ORDER_TEST_ENV, "utf8")),
  base = "http://127.0.0.1:" + Number(env.WEB_PORT);
const dir = "review/screens/";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "msedge",
});
const widths = [320, 360, 390, 420, 421, 720, 721, 768, 1366, 1440];
const errors = [];
let p;
const button = (name) => p.getByRole("button", { name, exact: true });
const click = (name) => button(name).first().click();
const size = async (width) => {
  await p.setViewportSize({
    width,
    height:
      width === 1440 ? 900 : width === 1366 ? 768 : width === 390 ? 844 : 800,
  });
};
const snap = async (name) => {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
  });
  assert(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll("dialog[open]")].every(
          (x) => x.scrollWidth <= x.clientWidth + 1,
        ),
    ),
    name + " overflow",
  );
  await p.screenshot({ path: dir + name + ".png", animations: "disabled" });
};
const page = async () => {
  p = await browser.newPage({
    locale: "zh-CN",
    timezoneId: "Asia/Shanghai",
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (r.resourceType() === "font" && !r.url().startsWith(base))
      errors.push("font");
  });
  return p;
};
const view = async (sel) => p.locator(sel).first().waitFor();
try {
  console.log("Chromium", browser.version());
  const staff = await page();
  await size(1440);
  await p.goto(base + "/admin.html");
  await snap("login");
  await p.locator("input[autocomplete=username]").fill("admin");
  await p.locator("input[type=password]").fill(env.ADMIN_PASSWORD);
  await click("登录");
  const waitText = async (text) =>
    p
      .getByText(text, { exact: false })
      .filter({ visible: true })
      .first()
      .waitFor();
  await waitText("A01");
  for (const w of [1440, 390]) {
    await size(w);
    await click("下一页");
    await waitText("听雨");
    await click("上一页");
    await waitText("A01");
    await p.getByLabel("关键词").fill("A01");
    await p.getByLabel("关键词").press("Enter");
    await waitText("共 1 条");
    await click("A01");
    await click("编辑");
    const seats = p.getByLabel("座位数");
    await seats.fill("0");
    await click("保存");
    assert(await seats.evaluate((x) => !x.validity.valid));
    await seats.fill(w === 1440 ? "3" : "2");
    await snap("editor-" + w);
    await click("保存");
    await waitText(w === 1440 ? "前厅 · 3 位" : "前厅 · 2 位");
    await snap("drawer-" + w);
    await click("关闭详情");
    await click("重置");
    await waitText("共 12 条");
  }
  console.log("桌台首轮通过");
  const select = async (kind) => {
    if (p.viewportSize().width <= 720) await click("导航菜单");
    await p.locator('[data-menu="' + kind + '"]').click();
    await p
      .locator('[data-menu="' + kind + '"][aria-current="page"]')
      .waitFor({ state: "attached" });
    await p.locator(".results").waitFor();
    await p.locator(".loading").waitFor({ state: "hidden" });
  };
  const confirm = async (name) =>
    p
      .locator("dialog.editor[open]")
      .getByRole("button", { name, exact: true })
      .click();
  const action = async (name, confirmation = name) => {
    await click(name);
    await confirm(confirmation);
    await p.locator("dialog.editor[open]").waitFor({ state: "hidden" });
  };
  await size(1440);
  await p.route(
    "**/api/page?*",
    (route) => route.fulfill({ status: 503, body: "{}" }),
    { times: 1 },
  );
  await click("查询");
  await waitText("重试");
  await snap("retry");
  await click("重试");
  await waitText("A01");
  await click("A01");
  await action("开台");
  await view(".paper svg");
  await snap("placard");
  await p.emulateMedia({ media: "print" });
  assert(await p.locator(".paper").isVisible());
  assert(!(await p.locator(".topbar").isVisible()));
  await snap("print");
  await p.emulateMedia({ media: "screen" });
  const code = PNG.sync.read(await p.locator(".paper svg").screenshot());
  const decoded = jsQR(
    new Uint8ClampedArray(code.data),
    code.width,
    code.height,
  );
  assert(decoded);
  const url = decoded.data;
  assert(url.startsWith(base + "/#1/"));
  assert.equal(url, await p.locator(".placard a").getAttribute("href"));
  console.log("桌牌像素解码与浏览器入口一致");
  await click("关闭详情");
  await waitText("用餐中");
  for (const w of widths) {
    await size(w);
    assert.equal(await p.locator(".desktop-record-table").isVisible(), w > 720);
    assert.equal(await p.locator(".mobile-record-list").isVisible(), w <= 720);
    assert.deepEqual(
      await p.evaluate(() =>
        [".topbar", ".sidebar", "button.primary"].map((s) => {
          const b = document.querySelector(s).getBoundingClientRect();
          return s === ".sidebar" ? b.width : b.height;
        }),
      ),
      [50, w > 720 ? 180 : 0, 32],
    );
    await snap("tables-" + w);
  }
  const guest = await page();
  await p.goto(url);
  await waitText("A01");
  await waitText("龙井虾仁");
  for (const w of widths) {
    await size(w);
    await snap("menu-" + w);
  }
  await size(390);
  await click("大份");
  await click("添加龙井虾仁");
  await click("添加笋干烧肉");
  await click("核对菜品");
  await p.getByLabel("本单备注").fill("少油，酱汁另放");
  await p.reload();
  await click("核对菜品");
  assert.equal(await p.getByLabel("本单备注").inputValue(), "少油，酱汁另放");
  await snap("cart");
  await p.route(
    "**/api/submit",
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await click("确认下单");
  await waitText("原单重试");
  await snap("uncertain");
  await click("原单重试");
  await waitText("¥116.00");
  assert.equal(await p.locator(".menu-book article").count(), 2);
  await snap("ordered");
  await click("继续加菜");
  await click("主食");
  await click("宽面");
  await click("添加葱油拌面");
  await click("核对菜品");
  await click("确认下单");
  await waitText("¥130.50");
  await snap("added");
  console.log("确认丢失后原单重试、跨刷新、规格与加菜通过");
  p = staff;
  await size(1440);
  await select("kitchen");
  await waitText("笋干烧肉");
  await snap("kitchen");
  await size(360);
  await snap("kitchen-360");
  await size(1440);
  for (const dish of ["龙井虾仁", "葱油拌面"]) {
    const line = p.locator("tbody tr").filter({ hasText: dish });
    for (const task of ["接单", "出餐"]) {
      await line.getByRole("button", { name: task }).click();
      await confirm(task);
      await line
        .getByText(task === "接单" ? "制作中" : "已出餐", { exact: true })
        .waitFor();
      if (task === "接单") await snap("cooking");
    }
  }
  await select("tables");
  await click("A01");
  await waitText("结账 ¥130.50");
  await click("结账 ¥130.50");
  await confirm("确认结账");
  await waitText("尚有菜品未出餐");
  await snap("blocked");
  await click("取消");
  await p
    .locator(".line")
    .filter({ hasText: "笋干烧肉" })
    .getByRole("button", { name: "退菜" })
    .click();
  await p.getByLabel("退菜原因").fill("顾客调整菜量");
  await snap("return");
  await confirm("退菜");
  await waitText("结账 ¥92.50");
  await snap("bill");
  await size(360);
  await snap("bill-360");
  await size(1440);
  p = guest;
  await click("刷新菜单");
  await waitText("已退菜");
  await snap("served");
  p = staff;
  await action("结账 ¥92.50", "确认结账");
  await waitText("待清台");
  await snap("settled");
  await action("清台");
  await button("开台").waitFor();
  await click("关闭详情");
  p = guest;
  await p.reload();
  await waitText("桌牌已失效");
  await snap("expired");
  p = staff;
  await select("bills");
  await waitText("¥92.50");
  await click("A01");
  await waitText("顾客调整菜量");
  await snap("receipt");
  await click("关闭详情");
  await select("dishes");
  await waitText("龙井虾仁");
  await snap("dishes");
  await click("编辑");
  await p.getByLabel("供应状态").selectOption({ label: "已沽清" });
  await snap("stock");
  await click("保存");
  await waitText("已沽清");
  await size(390);
  await snap("dishes-390");
  for (const kind of ["accounts", "roles", "orgs", "menus", "audit"]) {
    await size(1440);
    await select(kind);
    await view("tbody tr");
    await snap(kind);
  }
  await click("退出");
  await view("input[autocomplete=username]");
  assert.deepEqual(errors, []);
  console.log(
    "桌台和顾客菜单宽度",
    widths.join(","),
    "后厨、拦截、退菜、92.50 元结账、清台、桌牌失效、沽清、权限页面及退出通过，页面异常 0",
  );
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(0, 650));
  await p.screenshot({ path: dir + "failure.png" });
  throw e;
} finally {
  await browser.close();
}
