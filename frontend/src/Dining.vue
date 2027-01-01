<!-- 知华科技 · https://www.zhuatech.cn/ · 微信 zhuatech / zhuatech2 -->
<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from "vue";
import RecordDrawer from "./RecordDrawer.vue";
import StatusText from "./StatusText.vue";
import { money, date } from "./common.js";
import { QrcodeSvg } from "qrcode.vue";
const props = defineProps({
  kind: { type: String, required: true },
  cash: Boolean,
  config: Boolean,
  api: { type: Function, required: true },
});
const tables = props.kind === "tables";
const dishes = props.kind === "dishes",
  kitchen = props.kind === "kitchen",
  bills = props.kind === "bills";
const states = tables
  ? ["空闲", "用餐中", "待清台"]
  : dishes
    ? ["可点", "已沽清", "已下架"]
    : kitchen
      ? ["待接单", "制作中", "已出餐", "已退菜"]
      : [];
const columns = tables
  ? ["桌台", "座位数", "账单金额", "开台时间（北京）"]
  : dishes
    ? ["菜品", "分类", "单价", "规格"]
    : kitchen
      ? ["菜品", "桌号", "数量", "下单时间（北京）"]
      : ["账单", "收银员", "实收金额", "结账时间（北京）"];
function values(x) {
  if (tables)
    return [
      x.area + " · #" + x.id,
      x.seats + " 位",
      x.visit ? money(x.amount) : "—",
      x.opened ? date(x.opened) : "—",
    ];
  if (dishes) return ["#" + x.id, x.category, money(x.price), x.spec];
  if (kitchen)
    return [
      "单 #" + x.ticket + " · " + x.spec + " " + x.note,
      x.desk_name,
      x.qty + " 份",
      date(x.created),
    ];
  return ["桌次 #" + x.id, x.cashier, money(x.amount), date(x.paid)];
}
function label(x) {
  if (dishes) return "编辑";
  if (kitchen)
    return x.phase === "待接单"
      ? "接单"
      : x.phase === "制作中"
        ? "出餐"
        : "明细";
  return bills || x.visit ? "查看账单" : "桌台详情";
}
function closeAndProcess(x) {
  close();
  nextTick(() => processRow(x));
}
function processRow(x) {
  if (dishes) return edit(x);
  if (!kitchen || label(x) === "明细") return show(x);
  prompt(x.phase === "待接单" ? "accept" : "serve", {
    desk: x.desk,
    visit: x.visit,
    line: x.id,
    rev: 0,
    amount: 0,
    object: x.desk_name + " · " + x.title + " " + x.spec + " × " + x.qty,
  });
}
const yuan = ref("");
let timer;
const filter = ref(""),
  phase = ref(""),
  result = ref({ rows: [], page: 1, total: 0 }),
  busy = ref(false),
  error = ref(""),
  message = ref(""),
  detail = ref(),
  fail = ref(""),
  pending = ref(false),
  draft = ref({}),
  dialog = ref(),
  task = ref(""),
  warning = ref(""),
  reason = ref(""),
  panel = ref();
const r = computed(() => detail.value?.row);
const link = computed(() =>
  r.value?.passcode
    ? location.origin +
      "/#" +
      [r.value.id, r.value.visit, r.value.passcode].join("/")
    : "",
);
const store = import.meta.env.VITE_STORE || "知华小馆";
let query = { q: "", phase: "", page: 1 },
  seq = 0,
  view = 0;
async function refresh(page = query.page) {
  const id = ++seq;
  busy.value = true;
  error.value = "";
  query.page = page;
  try {
    const data = await props.api(
      "page?" + new URLSearchParams({ kind: props.kind, ...query }),
    );
    if (seq === id) {
      result.value = data;
      query.page = data.page;
    }
  } catch (e) {
    if (id === seq) error.value = e.message;
  } finally {
    if (id === seq) busy.value = false;
  }
}
function search(reset = false) {
  if (reset) {
    phase.value = "";
    filter.value = "";
  }
  message.value = "";
  query = { q: filter.value, phase: phase.value, page: 1 };
  refresh();
}
function close() {
  view++;
  detail.value = null;
  fail.value = "";
}
async function show(row) {
  if (kitchen || dishes) {
    detail.value = { row, lines: [] };
    return;
  }
  const id = ++view;
  fail.value = "";
  detail.value = { row, loading: true, lines: [] };
  try {
    const data = await props.api("detail/" + props.kind + "/" + row.id);
    if (id === view) detail.value = data;
  } catch (e) {
    if (id === view) fail.value = e.message;
  }
}
const verbs = {
  open: "开台",
  clear: "清台",
  rotate: "更换桌牌",
  pay: "确认结账",
  cancel: "退菜",
  edit: "保存",
  accept: "接单",
  serve: "出餐",
};
function prompt(op, d) {
  task.value = op;
  draft.value = d;
  warning.value = "";
  reason.value = "";
  dialog.value.showModal();
}
function edit(row = {}) {
  if (dishes) {
    yuan.value = row.price ? (row.price / 100).toFixed(2) : "";
    return prompt("edit", {
      id: row.id || 0,
      rev: row.rev || 0,
      title: row.title || "",
      spec: row.spec || "",
      category: row.category || "",
      phase: row.phase || "可点",
      seats: 0,
    });
  }
  prompt("edit", {
    id: row.id || 0,
    rev: row.rev || 0,
    title: row.title || "",
    area: row.area || "",
    seats: row.seats || 4,
    price: 0,
  });
}
function act(op, row, line) {
  prompt(op, {
    desk: row.id,
    visit: row.visit || 0,
    rev: row.rev,
    line: line?.id || 0,
    amount: row.amount || 0,
    object:
      row.title +
      (line ? " · " + line.title + " " + line.spec + " × " + line.qty : ""),
  });
}
async function save() {
  if (pending.value) return;
  pending.value = true;
  warning.value = "";
  message.value = "";
  try {
    const d = draft.value;
    if (task.value === "edit") {
      if (dishes) d.price = Math.round(Number(yuan.value) * 100);
      await props.api("settings/" + props.kind, d);
    } else
      await props.api("act/" + task.value, {
        desk: d.desk,
        visit: d.visit,
        rev: d.rev,
        amount: d.amount,
        line: d.line,
        reason: reason.value,
      });
    dialog.value.close();
    message.value = verbs[task.value] + "成功";
    if (detail.value) {
      if (dishes) close();
      else await show(r.value);
    }
    await refresh();
  } catch (e) {
    warning.value = e.message;
  } finally {
    pending.value = false;
  }
}
async function print() {
  await nextTick();
  window.print();
}
function turn(n) {
  if (panel.value) panel.value.scrollTop = 0;
  window.scrollTo(0, 0);
  refresh(result.value.page + n);
}
onMounted(() => {
  refresh();
  if (kitchen)
    timer = setInterval(() => {
      if (
        !document.hidden &&
        !pending.value &&
        !busy.value &&
        !detail.value &&
        !dialog.value.open &&
        !error.value
      )
        refresh();
    }, 15000);
});
onBeforeUnmount(() => {
  clearInterval(timer);
  seq++;
  view++;
});
defineExpose({ edit, refresh });
</script>
<template>
  <form class="filters" @submit.prevent="search()">
    <input
      type="search"
      v-model.trim="filter"
      aria-label="关键词"
      maxlength="80"
      :placeholder="
        tables
          ? '桌号、区域或座位数'
          : dishes
            ? '菜名、分类或规格'
            : kitchen
              ? '菜名、桌号、单号或备注'
              : '桌号、桌次或收银员'
      "
    />
    <select v-if="states.length" aria-label="状态" v-model="phase">
      <option value="">全部状态</option>
      <option v-for="s in states" :key="s">{{ s }}</option>
    </select>
    <button class="primary" :disabled="busy">查询</button
    ><button type="button" @click="search(true)">重置</button
    ><span class="spacer"></span
    ><button
      type="button"
      v-if="dishes || (config && tables)"
      @click="refresh()"
    >
      刷新
    </button>
  </form>
  <p v-if="message" role="status">{{ message }}</p>
  <div class="results">
    <p role="alert" v-if="error">
      {{ error }} <button class="link" @click="refresh()">重试</button>
    </p>
    <template v-else>
      <div class="desktop-record-table" ref="panel">
        <table class="trade">
          <thead>
            <tr>
              <th>{{ columns[0] }}</th>
              <th>状态</th>
              <th v-for="c in columns.slice(1)" :key="c">{{ c }}</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in result.rows" :key="item.id">
              <td>
                <button class="link name" @click="show(item)">
                  {{ item.title }}</button
                ><small class="code-line">{{ values(item)[0] }}</small>
              </td>
              <td><StatusText :text="item.phase" /></td>
              <td v-for="(cell, index) in values(item).slice(1)" :key="index">
                {{ cell }}
              </td>
              <td>
                <button class="link" @click="processRow(item)">
                  {{ label(item) }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="mobile-record-list">
        <article v-for="item in result.rows" :key="item.id">
          <div class="mobile-record-heading">
            <button class="link name" @click="show(item)">
              {{ item.title }}</button
            ><StatusText :text="item.phase" />
          </div>
          <p>
            {{
              tables
                ? [
                    item.area,
                    item.seats + " 位",
                    item.visit ? money(item.amount) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : values(item).slice(0, 3).join(" · ")
            }}
          </p>
          <div class="row-actions">
            <small>{{
              tables && !item.visit ? "桌台 #" + item.id : values(item)[3]
            }}</small
            ><span class="spacer"></span
            ><button @click="processRow(item)">{{ label(item) }}</button>
          </div>
        </article>
      </div>
      <p class="empty" v-if="!busy && !result.total">
        暂无符合条件的记录
        <button class="link" @click="search(true)">重置条件</button>
      </p>
      <div class="pager">
        共 {{ result.total }} 条
        <button :disabled="result.page <= 1" @click="turn(-1)">上一页</button>第
        {{ result.page }} 页<button
          :disabled="result.page * 10 >= result.total"
          @click="turn(1)"
        >
          下一页
        </button>
      </div>
    </template>
    <p v-if="busy" class="loading">正在加载…</p>
  </div>
  <RecordDrawer v-if="detail" :title="r.title" @close="close">
    <p v-if="fail" role="alert">
      {{ fail }}
      <button v-if="tables || bills" class="link" @click="show(r)">重试</button>
    </p>
    <p v-else-if="detail.loading">正在加载…</p>
    <template v-else>
      <div class="detail-context">
        <StatusText :text="r.phase" /><button
          v-if="tables || bills"
          class="link"
          @click="show(r)"
        >
          刷新详情
        </button>
      </div>
      <template v-if="dishes || kitchen"
        ><div class="details-grid">
          <template v-for="(val, index) in values(r)" :key="index"
            ><div>{{ index ? columns[index] : "编号与备注" }}</div>
            <div>{{ val }}</div></template
          >
        </div>
        <p v-if="r.reason">退菜原因　{{ r.reason }}</p>
        <div class="line" v-if="dishes || label(r) !== '明细'">
          <button @click="dishes ? edit(r) : closeAndProcess(r)">
            {{ label(r) }}
          </button>
        </div></template
      >
      <p v-else-if="bills" class="detail-meta">
        桌次 #{{ r.id }}　{{ date(r.paid) }}　收银员 {{ r.cashier }}
      </p>
      <p v-else class="detail-meta">
        {{ r.area }} · {{ r.seats }} 位　{{
          r.visit
            ? "桌次 #" + r.visit + " · " + date(r.opened)
            : "桌台 #" + r.id
        }}
      </p>
      <div class="action-bar" v-if="tables">
        <template v-if="!r.visit"
          ><button class="primary" @click="act('open', r)">开台</button
          ><button v-if="config" @click="edit(r)">编辑</button></template
        >
        <template v-else-if="link"
          ><button v-if="cash" class="primary" @click="act('pay', r)">
            结账 {{ money(r.amount) }}</button
          ><button @click="print">打印桌牌</button
          ><button @click="act('rotate', r)">更换桌牌</button></template
        >
        <button v-else class="primary" @click="act('clear', r)">清台</button>
      </div>
      <div class="placard" v-if="link">
        <div class="paper">
          <h2>{{ store }}</h2>
          <strong>{{ r.title }}</strong
          ><QrcodeSvg :value="link" :size="212" level="M" :margin="4" />
          <p>扫码点餐 · 本桌次有效</p>
        </div>
        <a :href="link" target="_blank" rel="noreferrer">打开本桌菜单</a>
      </div>
      <template v-if="r.visit || bills"
        ><h3>本桌明细　{{ money(r.amount) }}</h3>
        <p v-if="!detail.lines.length" class="empty">尚未点菜</p>
        <div class="line" v-for="l in detail.lines" :key="l.id">
          <div class="spacer">
            {{ l.title }} · {{ l.spec }} × {{ l.qty
            }}<small class="code-line"
              >单 #{{ l.ticket }} · {{ date(l.created) }} {{ l.note }}
              {{ l.reason ? "退菜原因 · " + l.reason : "" }}</small
            >
          </div>
          <StatusText :text="l.phase" /><span
            class="subtotal"
            :class="{ returned: l.reason }"
            >{{ money(l.qty * l.price) }}</span
          ><button
            v-if="link && cash && !l.reason"
            class="link"
            @click="act('cancel', r, l)"
          >
            退菜
          </button>
        </div></template
      >
    </template></RecordDrawer
  >
  <dialog
    class="editor"
    ref="dialog"
    @cancel="pending && $event.preventDefault()"
  >
    <form @submit.prevent="save">
      <h2>
        {{
          task === "edit"
            ? (draft.id ? "编辑" : "新增") + (tables ? "桌台" : "规格")
            : verbs[task]
        }}
      </h2>
      <div class="editor-body">
        <template v-if="task === 'edit'">
          <label
            ><span>桌号</span
            ><input required maxlength="32" v-model.trim="draft.title"
          /></label>
          <template v-if="tables"
            ><label
              ><span>区域</span
              ><input required maxlength="24" v-model.trim="draft.area"
            /></label>
            <label
              ><span>座位数</span
              ><input
                type="number"
                required
                min="1"
                max="99"
                v-model.number="draft.seats" /></label
          ></template>
          <template v-else>
            <label
              ><span>分类</span
              ><input required maxlength="24" v-model.trim="draft.category"
            /></label>
            <label
              ><span>规格</span
              ><input required maxlength="24" v-model.trim="draft.spec"
            /></label>
            <label
              ><span>单价（元）</span
              ><input
                required
                type="number"
                step="0.01"
                min="0.01"
                max="99999.99"
                v-model="yuan"
            /></label>
            <label
              ><span>供应状态</span
              ><select required v-model="draft.phase">
                <option v-for="state in states" :key="state">
                  {{ state }}
                </option>
              </select></label
            ></template
          >
        </template>
        <template v-else
          ><p>
            {{ draft.object }}　{{
              {
                accept: "接单后进入制作",
                serve: "确认已出餐",
                open: "开台后生成本桌专属二维码",
                pay: "已线下收齐 " + money(draft.amount) + "，结账将停用桌牌",
                clear: "清台后可接待下一桌",
                rotate: "原桌牌将立即失效",
                cancel: "退回整行菜品并扣减应收",
              }[task]
            }}
          </p>
          <label v-if="task === 'cancel'"
            ><span>退菜原因</span
            ><input required v-model.trim="reason" maxlength="80" /></label
        ></template>
        <p role="alert" v-if="warning">{{ warning }}</p>
      </div>
      <div class="bar">
        <button type="button" :disabled="pending" @click="dialog.close()">
          取消</button
        ><button class="primary" :disabled="pending">{{ verbs[task] }}</button>
      </div>
    </form>
  </dialog>
</template>
