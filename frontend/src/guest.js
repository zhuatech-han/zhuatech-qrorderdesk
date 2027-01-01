// 知华科技 · https://www.zhuatech.cn/
import { createApp } from "vue";
import Guest from "./Guest.vue";
import "./style.css";
import "./guest.css";
addEventListener("hashchange", () => location.reload());
createApp(Guest).mount("#guest");
