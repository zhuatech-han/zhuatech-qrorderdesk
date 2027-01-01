[中文](README.md) | [English](README.en.md)

# QROrderDesk · QR table ordering

[ZhiHua Technology (Shanghai Rujing Zhihua Information Technology Co., Ltd.)](https://www.zhuatech.cn/) · v1.0.0 · Vue 3 · Spring Boot · MySQL 8.4

A self-hosted dine-in ordering system for one restaurant. Guests scan a table code, kitchen staff prepare tickets, and cashiers record offline settlement. The user interface is in Simplified Chinese.

For licensing and customization contact [han@zhuatech.cn](mailto:han@zhuatech.cn) or [jack@zhuatech.cn](mailto:jack@zhuatech.cn). WhatsApp [+86 17521234993](https://wa.me/8617521234993). WeChat zhuatech / zhuatech2.

[GitHub](https://github.com/zhuatech-han/zhuatech-qrorderdesk) · [Gitee](https://gitee.com/zhuatech-han/zhuatech-qrorderdesk) · [GitCode](https://gitcode.com/zhuatech-han/zhuatech-qrorderdesk) · [Operator guide in Chinese](docs/operations.md) · [Non-commercial license](LICENSE)

## Tables and QR signs

Find a table by area, seat count or name. Each visit gets a fresh printable QR code. Previous guests lose access at settlement. Demo codes in the screenshots have expired.

![Tables](docs/images/tables-1440.png)

![Visit QR sign](docs/images/placard.png)

<img src="docs/images/tables-390.png" width="226" alt="Tables on mobile"> <img src="docs/images/editor-390.png" width="226" alt="Table editor"> <img src="docs/images/bill-360.png" width="226" alt="Bill on mobile">

## Guest ordering

Diners place separate orders against one shared bill. The example starts with shrimp and pork for CNY 116, followed by noodles for CNY 14.50. Retry a lost response with the original submission ID.

<img src="docs/images/menu-390.png" width="226" alt="Menu"> <img src="docs/images/cart.png" width="226" alt="Cart"> <img src="docs/images/ordered.png" width="226" alt="First order"> <img src="docs/images/added.png" width="226" alt="Add dishes"> <img src="docs/images/uncertain.png" width="226" alt="Safe retry"> <img src="docs/images/expired.png" width="226" alt="Expired code">

## Kitchen and menu

Kitchen staff accept and serve each line, with table, ticket and notes visible. Managers can change a price, mark a variant sold out or remove it from the menu. Prior orders keep their original prices.

![Kitchen tickets](docs/images/kitchen.png)

![Preparing](docs/images/cooking.png)

![Variant editor](docs/images/stock.png)

<img src="docs/images/kitchen-360.png" width="226" alt="Mobile kitchen"> <img src="docs/images/dishes-390.png" width="226" alt="Sold out"> <img src="docs/images/served.png" width="226" alt="Guest status">

## Returns and settlement

Removing the CNY 38 pork line leaves CNY 92.50 due. Unserved items or a changed bill block settlement. Record an offline payment, then clear the table. This application does not process payments.

![Settlement guard](docs/images/blocked.png)

![Return a line](docs/images/return.png)

![Ready to clear](docs/images/settled.png)

![Closed bill](docs/images/receipt.png)

## Access and auditing

Assign floor, kitchen, menu, cashier and audit privileges separately. Editing or disabling an employee invalidates their previous session.

![Roles](docs/images/roles.png)

![Audit trail](docs/images/audit.png)

[Staff sign-in](docs/images/login.png) · [Employees](docs/images/accounts.png) · [Dish list](docs/images/dishes.png) · [Retry](docs/images/retry.png) · [Desktop editor](docs/images/editor-1440.png) · [Laptop](docs/images/tables-1366.png) · [Narrow tables](docs/images/tables-360.png) · [Narrow menu](docs/images/menu-320.png) · [Phone menu](docs/images/menu-360.png) · [Print layout](docs/images/print.png)

## Installation

Use Docker Compose v2 and Node.js 24.19. First boot creates a sample restaurant with 12 tables and 13 variants. The setup script generates private credentials.

```sh
node scripts/init-env.js
docker compose up -d --build --wait --wait-timeout 180
```

Open the [staff console](http://127.0.0.1:4353/admin.html) with admin and ADMIN_PASSWORD from the generated .env file. Choose a table, select 开台 and open its menu locally. For physical phones, serve the entire app through a reachable HTTPS domain, set COOKIE_SECURE=true, recreate services and generate the QR signs from that domain.

## Tests and scope

Run on a fresh isolated database only. Tests create employees, orders, returns and settlement records.

```sh
npm ci --ignore-scripts
npm run verify
npx playwright install chromium
WEB_PORT=18583 node scripts/init-env.js .env.qa
docker compose -p qrorderdeskqa --env-file .env.qa up -d --build --wait --wait-timeout 180
CHANNEL=chromium ORDER_TEST_ENV=.env.qa npm test
docker compose -p qrorderdeskqa --env-file .env.qa stop
```

The public Sekahui catalog inspired the category only. ZhiHua implemented the workflow independently using Java 21, Spring Boot, Flyway, MySQL, Vue and local Wind styles. Prices use integer cents. Table locks serialize updates, while request IDs deduplicate retries. Tests decode a rendered QR sign and open its menu in Chromium viewports. No physical phone, printer or payment integration was tested. Single instance, full-line returns before settlement only.

## Support and terms

Include versions, steps and sanitized screenshots in [issues](https://github.com/zhuatech-han/zhuatech-qrorderdesk/issues). Include regression tests with contributions. Report security concerns privately to [han@zhuatech.cn](mailto:han@zhuatech.cn).

The source is available for personal study, technical research and non-commercial exchange. Commercial use, enterprise deployment and custom development require prior written authorization. Provided as is without warranty under the [ZhuaTech Non-Commercial Source License](LICENSE). [Third-party terms](vendor/README.md) remain in effect. Design process adapted from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (@heydamir), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

| WeChat zhuatech | WeChat zhuatech2 |
| --- | --- |
| <img src="public/brand/wechat-zhuatech.png" width="180" alt="WeChat zhuatech"> | <img src="public/brand/wechat-zhuatech2.png" width="180" alt="WeChat zhuatech2"> |
