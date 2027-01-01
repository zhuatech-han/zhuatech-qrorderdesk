[中文](README.md) | [English](README.en.md)

# QROrderDesk · 知华扫码点餐系统

[知华科技（上海如静知华信息科技有限公司）](https://www.zhuatech.cn/) · v1.0.0 · Vue 3 · Spring Boot · MySQL 8.4

单店堂食点餐系统。顾客扫码点菜、同桌加菜，后厨接单出餐，前厅核账清台。线下收款，不接支付渠道。

**商业授权或深度定制开发请联系知华科技**　微信 zhuatech、zhuatech2 · [微信二维码](#授权与联系) · [han@zhuatech.cn](mailto:han@zhuatech.cn)

[GitHub](https://github.com/zhuatech-han/zhuatech-qrorderdesk) · [Gitee](https://gitee.com/zhuatech-han/zhuatech-qrorderdesk) · [GitCode](https://gitcode.com/zhuatech-han/zhuatech-qrorderdesk) · [部署与操作手册](docs/operations.md) · [非商业许可](LICENSE)

## 桌台和桌牌

前厅按区域、座位数或桌号查找空桌，开台后展示或打印本桌二维码。每次开台都换新码，上一桌不能继续加菜。截图里的测试码已失效。

![桌台管理](docs/images/tables-1440.png)

![本桌专属桌牌](docs/images/placard.png)

<img src="docs/images/tables-390.png" width="226" alt="手机桌台"> <img src="docs/images/editor-390.png" width="226" alt="编辑桌台"> <img src="docs/images/bill-360.png" width="226" alt="手机核账">

## 顾客扫码点餐

同桌多人独立选菜，共用一份已点清单。示例首单点了 78 元的大份龙井虾仁和 38 元的笋干烧肉，再加一份 14.50 元的宽面。响应中断可按原单重试。

<img src="docs/images/menu-390.png" width="226" alt="按规格点菜"> <img src="docs/images/cart.png" width="226" alt="核对菜品"> <img src="docs/images/ordered.png" width="226" alt="首单"> <img src="docs/images/added.png" width="226" alt="加菜"> <img src="docs/images/uncertain.png" width="226" alt="原单重试"> <img src="docs/images/expired.png" width="226" alt="旧码失效">

## 厨房和菜品

后厨按桌号、单号和备注逐行接单，制作完成后出餐。菜品主管可以按规格改价、沽清或下架，已下单的价格保持不变。

![待接单](docs/images/kitchen.png)

![制作中](docs/images/cooking.png)

![规格维护](docs/images/stock.png)

<img src="docs/images/kitchen-360.png" width="226" alt="手机出餐"> <img src="docs/images/dishes-390.png" width="226" alt="沽清"> <img src="docs/images/served.png" width="226" alt="顾客查进度">

## 退菜与结账

退掉 38 元的笋干烧肉后应收 92.50 元。未出餐或账单发生变化时禁止结账。线下收款后登记实收，桌牌立即失效，清台后可再次开台。

![未出餐拦截](docs/images/blocked.png)

![登记退菜](docs/images/return.png)

![结账待清台](docs/images/settled.png)

![历史账单](docs/images/receipt.png)

## 权限与审计

前厅、后厨、菜品、收银和审计可分别授权。停用或修改员工账号会使原会话失效。

![角色权限](docs/images/roles.png)

![操作日志](docs/images/audit.png)

[员工登录](docs/images/login.png) · [员工账号](docs/images/accounts.png) · [菜品目录](docs/images/dishes.png) · [服务异常重试](docs/images/retry.png) · [编辑桌台](docs/images/editor-1440.png) · [笔记本桌台](docs/images/tables-1366.png) · [窄屏桌台](docs/images/tables-360.png) · [窄屏菜单](docs/images/menu-320.png) · [手机菜单](docs/images/menu-360.png) · [打印桌牌](docs/images/print.png)

## 安装启动

需要 Docker Compose v2 和 Node.js 24.19。首次运行会创建随机管理员口令并在空库写入示例数据。

```sh
node scripts/init-env.js
docker compose up -d --build --wait --wait-timeout 180
```

打开[员工后台](http://127.0.0.1:4353/admin.html)，以 admin 和私有 .env 中的 ADMIN_PASSWORD 登录。进入桌台管理，开台后点击「打开本桌菜单」即可同机体验。手机扫码前用手机可访问的 HTTPS 域名进入后台，设置 COOKIE_SECURE=true 并重建服务。

## 测试和范围

仅在独立空库执行。验收会创建员工、下单、退菜并写入结账记录。

```sh
npm ci --ignore-scripts
npm run verify
npx playwright install chromium
WEB_PORT=18583 node scripts/init-env.js .env.qa
docker compose -p qrorderdeskqa --env-file .env.qa up -d --build --wait --wait-timeout 180
CHANNEL=chromium ORDER_TEST_ENV=.env.qa npm test
docker compose -p qrorderdeskqa --env-file .env.qa stop
```

仅参考色卡会公开目录中的手机点餐和自助点餐类别，业务、权限和视觉由知华自主实现。基于 Java 21、Spring Boot、Flyway、MySQL、Vue 和本地 Wind 主题。以整数分计价，桌台行锁和请求标识分别处理并发和重复提交。自动验收解码桌牌像素并打开真实菜单，使用 Chromium 模拟视口，未做实体手机、打印机或支付联调。仅支持单实例和结账前整行退菜。

## 授权与联系

[问题反馈](https://github.com/zhuatech-han/zhuatech-qrorderdesk/issues)请附版本、复现步骤和脱敏截图。贡献代码请附回归测试。安全问题请私下联系 [han@zhuatech.cn](mailto:han@zhuatech.cn)。

源码公开、非商业使用。软件按现状提供，使用条件及免责声明见 [LICENSE](LICENSE)，第三方版权与许可见 [Wind 资源说明](vendor/README.md)。界面设计流程参考 [unslop](https://github.com/heydamir/unslop)，Damir Sokolovsky（@heydamir），[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

本系统由知华科技（上海如静知华信息科技有限公司）提供公开源码学习版本，主要用于个人学习、技术研究与非商业交流。未经书面授权不得商用。企业信息化建设、中小企业数字化转型、中小企业 AI 转型、私有化部署、软件外包、软件项目外包、软件实施、FDE 外包、OPC 技术支持及深度定制开发，请访问知华科技官网 <https://www.zhuatech.cn/>，或添加微信 zhuatech、zhuatech2 咨询。

**商业授权或深度定制开发请联系知华科技**

| 微信 zhuatech | 微信 zhuatech2 |
| --- | --- |
| <img src="public/brand/wechat-zhuatech.png" width="180" alt="微信 zhuatech"> | <img src="public/brand/wechat-zhuatech2.png" width="180" alt="微信 zhuatech2"> |
