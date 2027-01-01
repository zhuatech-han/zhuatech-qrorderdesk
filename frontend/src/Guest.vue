<!-- 知华科技 · https://www.zhuatech.cn/ · 微信 zhuatech / zhuatech2 -->
<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { money, date, request } from "./common.js";
import StatusText from "./StatusText.vue";
const [desk, visit, passcode] = location.hash.slice(1).split("/");
const access = { desk: Number(desk), visit: Number(visit), passcode };
const store = import.meta.env.VITE_STORE || "知华小馆";
const key = "qrorderdesk:" + desk + ":" + visit;
const state = ref(),
  error = ref(""),
  message = ref(""),
  busy = ref(false),
  loading = ref(false),
  expired = ref(false),
  group = ref("全部"),
  tab = ref("菜单"),
  cart = ref({}),
  note = ref(""),
  nonce = ref(""),
  selected = ref({}),
  retry = ref(null);
const groups = computed(() => [
  "全部",
  ...new Set(state.value.dishes.map((x) => x.category)),
]);
const available = computed(() => {
  const map = new Map();
  for (const x of state.value.dishes) {
    if (group.value !== "全部" && x.category !== group.value) continue;
    const k = JSON.stringify([x.category, x.title]);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(x);
  }
  return [...map.values()].map((list) => ({
    list,
    choice:
      list.find((x) => x.id === selected.value[list[0].id]) ||
      list.find((x) => x.phase === "可点") ||
      list[0],
  }));
});
const items = computed(() => Object.values(cart.value));
const count = computed(() => items.value.reduce((v, x) => v + x.qty, 0));
const sum = computed(() =>
  items.value.reduce((v, x) => v + x.price * x.qty, 0),
);
const changed = (x) =>
  !state.value.dishes.some(
    (y) => y.id === x.id && y.rev === x.rev && y.phase === "可点",
  );
function persist() {
  sessionStorage.setItem(
    key,
    JSON.stringify({
      cart: cart.value,
      note: note.value,
      nonce: nonce.value,
      retry: retry.value,
    }),
  );
}
watch(
  [cart, note],
  () => {
    nonce.value = "";
    persist();
  },
  { deep: true, flush: "sync" },
);
function change(item, delta) {
  if (busy.value || retry.value) return;
  message.value = "";
  const current = cart.value[item.id];
  if (delta > 0 && current && changed(current)) {
    error.value = "请移除已变更的规格再选";
    return;
  }
  if (!current && items.value.length >= 30) {
    error.value = "每单最多 30 个规格";
    return;
  }
  const qty = (current?.qty || 0) + delta;
  if (qty > 99) return;
  if (qty <= 0) delete cart.value[item.id];
  else cart.value[item.id] = { ...item, qty };
}
function switchTab(name) {
  tab.value = name;
  message.value = "";
  window.scrollTo(0, 0);
  if (name === "本桌已点") refresh();
}
function handle(e) {
  error.value = e.message;
  if (e.status === 410 || (e.status === 400 && !state.value)) {
    expired.value = true;
    state.value = null;
    sessionStorage.removeItem(key);
  }
}
let seq = 0,
  timer;
async function refresh() {
  if (!passcode || expired.value || busy.value) return;
  const id = ++seq;
  loading.value = true;
  error.value = "";
  try {
    const result = await request("menu", access);
    if (id === seq) {
      state.value = result;
      if (!groups.value.includes(group.value)) group.value = "全部";
    }
  } catch (e) {
    if (id === seq) handle(e);
  } finally {
    if (id === seq) loading.value = false;
  }
}
async function submit() {
  if (busy.value || loading.value || !count.value || expired.value) return;
  if (!retry.value && items.value.some(changed)) {
    error.value = "菜品已变更，请移除后重选";
    return;
  }
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    nonce.value ||=
      crypto.randomUUID?.() ||
      "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const b = crypto.getRandomValues(new Uint8Array(1))[0];
        return (c === "x" ? b & 15 : (b & 3) | 8).toString(16);
      });
    retry.value ||= {
      nonce: nonce.value,
      note: note.value,
      items: items.value.map((x) => ({ dish: x.id, qty: x.qty, rev: x.rev })),
    };
    persist();
    const result = await request("submit", { ...access, ...retry.value });
    retry.value = null;
    cart.value = {};
    note.value = "";
    sessionStorage.removeItem(key);
    tab.value = "本桌已点";
    message.value = "已下单 · 单号 #" + result.ticket;
    window.scrollTo(0, 0);
  } catch (e) {
    if ([400, 409].includes(e.status)) {
      retry.value = null;
      persist();
    }
    handle(e);
  } finally {
    busy.value = false;
  }
  if (!error.value) await refresh();
}
onMounted(() => {
  if (!passcode) return;
  const data = JSON.parse(sessionStorage.getItem(key) || "null");
  if (data) {
    cart.value = data.cart;
    note.value = data.note;
    nonce.value = data.nonce;
    retry.value = data.retry;
    persist();
    if (retry.value) tab.value = "待下单";
  }
  refresh();
  timer = setInterval(() => {
    if (!document.hidden && !error.value && !retry.value && !loading.value)
      refresh();
  }, 20000);
});
onBeforeUnmount(() => {
  clearInterval(timer);
  seq++;
});
</script>
<template>
  <main class="menu-book">
    <header>
      <div>
        <small>知华科技 · 扫码点餐</small>
        <h1>{{ store }}</h1>
      </div>
      <div v-if="state" class="table-no">
        {{ state.desk.area }} <strong>{{ state.desk.title }}</strong>
      </div>
    </header>
    <section v-if="!passcode || expired" class="entry">
      <h2>{{ expired ? "桌牌已失效" : "请扫描桌牌点餐" }}</h2>
      <p>
        {{ expired ? "请向服务员索取本桌新码" : "开台后可与同桌顾客一起点菜" }}
      </p>
      <a href="/admin.html">员工登录</a>
    </section>
    <template v-else>
      <nav v-if="state">
        <button
          v-for="n in ['菜单', '待下单', '本桌已点']"
          :key="n"
          :class="{ current: tab === n }"
          :disabled="busy"
          @click="switchTab(n)"
        >
          {{ n }}{{ n === "待下单" && count ? " " + count : "" }}</button
        ><button
          @click="refresh"
          :disabled="loading || busy"
          aria-label="刷新菜单"
        >
          <i
            class="next-icon next-icon-refresh next-medium"
            aria-hidden="true"
          ></i>
        </button>
      </nav>
      <p v-if="message" role="status">{{ message }}</p>
      <p v-if="error" role="alert">
        {{ error }}　<button class="link" @click="refresh">刷新</button>
      </p>
      <p v-if="!state && loading" class="empty">正在读取菜单…</p>
      <template v-if="state">
        <template v-if="tab === '菜单'">
          <div class="categories">
            <button
              v-for="c in groups"
              :key="c"
              :class="{ chosen: group === c }"
              @click="group = c"
            >
              {{ c }}
            </button>
          </div>
          <p class="empty" v-if="!available.length">暂无供应菜品</p>
          <article v-for="{ list, choice } in available" :key="list[0].id">
            <div class="dish-head">
              <h2>{{ choice.title }}</h2>
              <span class="price">{{ money(choice.price) }}</span>
            </div>
            <div class="dish-body">
              <div class="specs">
                <button
                  v-for="x in list"
                  :key="x.id"
                  :disabled="x.phase !== '可点'"
                  :aria-pressed="choice.id === x.id"
                  :class="{ chosen: choice.id === x.id && x.phase === '可点' }"
                  @click="selected[list[0].id] = x.id"
                >
                  {{ x.spec }}{{ x.phase === "可点" ? "" : " · 沽清" }}
                </button>
              </div>
              <div class="counter">
                <template v-if="cart[choice.id]"
                  ><button
                    :aria-label="'减少' + choice.title"
                    @click="change(choice, -1)"
                  >
                    −</button
                  >{{ cart[choice.id].qty }}</template
                ><button
                  class="primary"
                  :disabled="
                    choice.phase !== '可点' ||
                    !!retry ||
                    cart[choice.id]?.qty >= 99
                  "
                  :aria-label="'添加' + choice.title"
                  @click="change(choice, 1)"
                >
                  +
                </button>
              </div>
            </div>
          </article></template
        >
        <template v-else-if="tab === '待下单'">
          <p v-if="retry" role="alert">上次提交结果未确认，请按原单重试</p>
          <p v-if="!count" class="empty">
            还没有选菜　<button class="link" @click="switchTab('菜单')">
              去点菜
            </button>
          </p>
          <article v-for="x in items" :key="x.id">
            <div class="dish-head">
              <h2>{{ x.title }}</h2>
              <span>{{ money(x.price * x.qty) }}</span>
            </div>
            <div class="dish-body">
              <span
                >{{ x.spec }} · {{ money(x.price)
                }}<small v-if="changed(x)">　已变更，请移除</small></span
              >
              <div class="counter">
                <button
                  :disabled="!!retry"
                  :aria-label="'减少' + x.title"
                  @click="change(x, -1)"
                >
                  −</button
                >{{ x.qty
                }}<button
                  :disabled="!!retry || changed(x) || x.qty >= 99"
                  :aria-label="'添加' + x.title"
                  @click="change(x, 1)"
                >
                  +
                </button>
              </div>
            </div>
          </article>
          <label v-if="count"
            >本单备注<input
              :disabled="busy || !!retry"
              maxlength="80"
              v-model.trim="note"
              placeholder="如少油、不要葱"
          /></label>
        </template>
        <template v-else>
          <p class="bill-total">
            本桌合计 <strong>{{ money(state.desk.amount) }}</strong>
          </p>
          <p class="empty" v-if="!state.lines.length">本桌尚未下单</p>
          <article v-for="l in [...state.lines].reverse()" :key="l.id">
            <small>单 #{{ l.ticket }} · {{ date(l.created) }}</small>
            <div class="dish-head">
              <h2>{{ l.title }}</h2>
              <StatusText :text="l.phase" />
            </div>
            <div class="dish-body">
              {{ l.spec }} × {{ l.qty
              }}<span :class="{ returned: l.reason }">{{
                money(l.price * l.qty)
              }}</span>
            </div>
            <small
              >{{ l.note }}
              {{ l.reason ? "退菜原因 · " + l.reason : "" }}</small
            >
          </article>
        </template>
        <footer v-if="tab === '本桌已点'">
          <span>请到前台结账</span
          ><button class="primary" @click="switchTab('菜单')">继续加菜</button>
        </footer>
        <footer v-else-if="count">
          <span
            >{{ count }} 份　<strong>{{ money(sum) }}</strong></span
          ><button
            class="primary"
            v-if="tab === '菜单'"
            @click="switchTab('待下单')"
          >
            核对菜品</button
          ><button
            class="primary"
            v-else
            :disabled="busy || loading"
            @click="submit"
          >
            {{ busy ? "提交中…" : retry ? "原单重试" : "确认下单" }}
          </button>
        </footer>
      </template></template
    >
  </main>
</template>
