// 知华科技 · 上海如静知华信息科技有限公司 · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
package cn.zhuatech.qrorderdesk;

import static cn.zhuatech.qrorderdesk.Accounts.*;

import jakarta.servlet.http.HttpSession;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

record Setting(
    long id,
    int rev,
    String title,
    String area,
    int seats,
    String category,
    String spec,
    int price,
    String phase) {}

record Action(long desk, long visit, int rev, long line, String reason, long amount) {}

record Pick(long dish, int rev, int qty) {}

record Order(long desk, long visit, String passcode, String nonce, List<Pick> items, String note) {}

/** 单店堂食。所有影响同桌账单的写操作先锁桌台，再按菜品编号加锁。 */
@RestController
@RequestMapping("/api")
@Transactional
class Dining {
  private final JdbcTemplate db;
  private final Accounts accounts;

  Dining(JdbcTemplate db, Accounts accounts) {
    this.db = db;
    this.accounts = accounts;
  }

  static void expect(boolean ok, String why) {
    if (!ok) throw new ResponseStatusException(HttpStatus.CONFLICT, why);
  }

  static long n(Map<String, Object> m, String key) {
    return ((Number) m.get(key)).longValue();
  }

  Map<String, Object> one(String sql, Object... params) {
    var rows = db.queryForList(sql, params);
    expect(rows.size() == 1, "记录不存在或已变更，请刷新");
    return rows.getFirst();
  }

  long inserted() {
    return db.queryForObject("select last_insert_id()", Long.class);
  }

  static final String DESKS =
      "select d.*,coalesce(v.amount,0) amount,v.opened from desks d left join visits v on d.visit=v.id";
  static final String LINES =
      "select p.*,t.note,t.created,t.visit,v.desk,v.title as desk_name from portions p join tickets t on t.id=p.ticket join visits v on t.visit=v.id";
  static final String BILLS =
      "select id,title,desk,amount,opened,paid,cashier,'已结账' phase from visits where paid is not null";

  @GetMapping("/page")
  Map<String, Object> page(
      HttpSession s,
      @RequestParam String kind,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "") String phase) {
    check(
        page > 0
            && q.length() <= 80
            && phase.length() <= 12
            && Set.of("tables", "dishes", "kitchen", "bills").contains(kind));
    accounts.require(s, kind);
    String source =
        switch (kind) {
          case "tables" -> DESKS;
          case "dishes" -> "select * from dishes";
          case "bills" -> BILLS;
          default -> LINES + " where v.paid is null";
        };
    String fields =
        switch (kind) {
          case "tables" -> "area,seats";
          case "dishes" -> "category,spec";
          case "bills" -> "cashier";
          default -> "desk_name,spec,note,ticket";
        };
    String sort =
        switch (kind) {
          case "bills" -> "paid desc,id desc";
          case "kitchen" -> "field(phase,'待接单','制作中','已出餐','已退菜'),id";
          default -> "id";
        };
    String from =
        " from ("
            + source
            + ") z where locate(?,concat_ws(' ',title,id,"
            + fields
            + "))>0 and (?='' or phase=?)";
    int total = db.queryForObject("select count(*)" + from, Integer.class, q.trim(), phase, phase);
    int current = Math.min(page, Math.max(1, (total + 9) / 10));
    return Map.of(
        "rows",
        db.queryForList(
            "select *" + from + " order by " + sort + " limit 10 offset ?",
            q.trim(),
            phase,
            phase,
            (current - 1) * 10),
        "page",
        current,
        "total",
        total);
  }

  @PostMapping("/settings/{kind}")
  Map<String, Object> settings(HttpSession s, @PathVariable String kind, @RequestBody Setting x) {
    check(Set.of("tables", "dishes").contains(kind));
    boolean desk = kind.equals("tables");
    Actor a = accounts.require(s, desk ? "configure" : "dishes");
    String title = text(x.title(), 32);
    int count;
    if (desk) {
      String area = text(x.area(), 24);
      check(x.seats() > 0 && x.seats() <= 99);
      count =
          x.id() == 0
              ? db.update(
                  "insert into desks(title,area,seats) values(?,?,?)", title, area, x.seats())
              : db.update(
                  "update desks set title=?,area=?,seats=?,rev=rev+1 where id=? and rev=? and phase='空闲'",
                  title,
                  area,
                  x.seats(),
                  x.id(),
                  x.rev());
    } else {
      String cat = text(x.category(), 24), spec = text(x.spec(), 24);
      check(
          x.price() > 0
              && x.price() <= 9999999
              && Set.of("可点", "已沽清", "已下架").contains(Objects.toString(x.phase(), "")));
      count =
          x.id() == 0
              ? db.update(
                  "insert into dishes(category,title,spec,price,phase) values(?,?,?,?,?)",
                  cat,
                  title,
                  spec,
                  x.price(),
                  x.phase())
              : db.update(
                  "update dishes set category=?,title=?,spec=?,price=?,phase=?,rev=rev+1 where id=? and rev=?",
                  cat,
                  title,
                  spec,
                  x.price(),
                  x.phase(),
                  x.id(),
                  x.rev());
    }
    expect(count == 1, "记录已变更，请刷新后重试");
    long id = x.id() == 0 ? inserted() : x.id();
    accounts.audit(
        a.login(), desk ? "配置桌台" : "维护菜品", "#" + id + " " + title, desk ? "成功" : x.phase());
    return Map.of("id", id);
  }

  List<Map<String, Object>> lines(long visit) {
    return db.queryForList(LINES + " where t.visit=? order by p.id", visit);
  }

  @GetMapping("/detail/{kind}/{id}")
  Map<String, Object> detail(HttpSession s, @PathVariable String kind, @PathVariable long id) {
    check(Set.of("tables", "bills").contains(kind));
    accounts.require(s, kind);
    if (kind.equals("bills"))
      return Map.of("row", one(BILLS + " and id=?", id), "lines", lines(id));
    var row = one("select * from desks where id=? for share", id);
    if (row.get("visit") == null) return Map.of("row", row, "lines", List.of());
    long v = n(row, "visit");
    row.putAll(one("select amount,opened,passcode from visits where id=?", v));
    return Map.of("row", row, "lines", lines(v));
  }

  static void token(String value) {
    check(
        value != null
            && value.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"));
  }

  // QR 仅用于本次开台，不接受客户端替换桌号或沿用已结账场次。
  Map<String, Object> access(Order o, boolean write) {
    token(o.passcode());
    // 与收银、退菜采用相同加锁顺序，避免优化器先锁桌次再回查桌台。
    db.queryForList(
        "select id from desks where id=? " + (write ? "for update" : "for share"), o.desk());
    var rows =
        db.queryForList(
            "select d.title,d.area,v.amount from desks d join visits v on d.visit=v.id where d.id=? and v.id=? and v.passcode=? and v.paid is null and d.phase='用餐中'",
            o.desk(),
            o.visit(),
            o.passcode());
    if (rows.size() != 1) throw new ResponseStatusException(HttpStatus.GONE, "桌牌已失效，请重新扫码");
    return rows.getFirst();
  }

  @PostMapping("/menu")
  Map<String, Object> menu(@RequestBody Order o) {
    var desk = access(o, false);
    return Map.of(
        "desk",
        desk,
        "dishes",
        db.queryForList("select * from dishes where phase<>'已下架' order by id"),
        "lines",
        lines(o.visit()));
  }

  static List<Pick> sorted(List<Pick> picks) {
    check(picks != null && !picks.isEmpty() && picks.size() <= 30);
    Set<Long> ids = new HashSet<>();
    for (Pick p : picks)
      check(p != null && ids.add(p.dish()) && p.dish() > 0 && p.qty() > 0 && p.qty() <= 99);
    return picks.stream().sorted(Comparator.comparingLong(Pick::dish)).toList();
  }

  @PostMapping("/submit")
  Map<String, Object> submit(@RequestBody Order o) {
    access(o, true);
    token(o.nonce());
    var picks = sorted(o.items());
    String note = o.note() == null || o.note().isBlank() ? "" : text(o.note(), 80);
    String payload = picks.toString() + "|" + note;
    var old =
        db.queryForList(
            "select id,payload from tickets where visit=? and nonce=?", o.visit(), o.nonce());
    if (!old.isEmpty()) {
      expect(payload.equals(old.getFirst().get("payload")), "本次请求已提交其他菜品，请核对");
      return Map.of("ticket", old.getFirst().get("id"));
    }
    long now = System.currentTimeMillis();
    db.update(
        "insert into tickets(visit,created,nonce,payload,note) values(?,?,?,?,?)",
        o.visit(),
        now,
        o.nonce(),
        payload,
        note);
    long ticket = inserted(), sum = 0;
    for (Pick p : picks) {
      var dish = one("select * from dishes where id=? for update", p.dish());
      expect(
          "可点".equals(dish.get("phase")) && n(dish, "rev") == p.rev(),
          dish.get("title") + " 已变更，请刷新重选");
      db.update(
          "insert into portions(ticket,dish,title,spec,price,qty,changed) values(?,?,?,?,?,?,?)",
          ticket,
          p.dish(),
          dish.get("title"),
          dish.get("spec"),
          dish.get("price"),
          p.qty(),
          now);
      sum += n(dish, "price") * p.qty();
    }
    db.update("update visits set amount=amount+? where id=?", sum, o.visit());
    db.update("update desks set rev=rev+1 where id=?", o.desk());
    accounts.audit(
        "guest", "提交点餐", "桌#" + o.desk() + " 场#" + o.visit() + " 单#" + ticket, sum + " 分");
    return Map.of("ticket", ticket);
  }

  static String next(String op, String phase) {
    return switch (op) {
      case "accept" -> {
        expect("待接单".equals(phase), "该菜已处理");
        yield "制作中";
      }
      case "serve" -> {
        expect("制作中".equals(phase), "请先接单或刷新记录");
        yield "已出餐";
      }
      case "cancel" -> {
        expect(!"已退菜".equals(phase), "该菜已退");
        yield "已退菜";
      }
      default -> throw new IllegalArgumentException();
    };
  }

  @PostMapping("/act/{op}")
  Map<String, Object> act(HttpSession s, @PathVariable String op, @RequestBody Action x) {
    String grant =
        switch (op) {
          case "accept", "serve" -> "kitchen";
          case "pay", "cancel" -> "settle";
          case "open", "clear", "rotate" -> "tables";
          default -> throw new IllegalArgumentException();
        };
    Actor a = accounts.require(s, grant);
    var d = one("select * from desks where id=? for update", x.desk());
    long now = System.currentTimeMillis(), v = x.visit();
    String action, result = "成功";
    if (op.equals("open")) {
      expect("空闲".equals(d.get("phase")) && n(d, "rev") == x.rev(), "桌台已变更，请刷新");
      db.update(
          "insert into visits(desk,title,opened,passcode) values(?,?,?,?)",
          x.desk(),
          d.get("title"),
          now,
          UUID.randomUUID().toString());
      v = inserted();
      db.update("update desks set phase='用餐中',visit=? where id=?", v, x.desk());
      action = "开台";
    } else {
      expect(Objects.equals(d.get("visit"), v), "桌次已失效");
      if (!grant.equals("kitchen")) expect(n(d, "rev") == x.rev(), "账单已变更，请刷新核对");
      if (op.equals("clear")) {
        expect("待清台".equals(d.get("phase")), "请先结账");
        db.update("update desks set phase='空闲',visit=null where id=?", x.desk());
        action = "清台";
      } else {
        expect("用餐中".equals(d.get("phase")), "已结束用餐");
        if (op.equals("rotate")) {
          db.update("update visits set passcode=? where id=?", UUID.randomUUID().toString(), v);
          action = "更换桌牌";
        } else if (op.equals("pay")) {
          long total = 0;
          for (var l : lines(v)) {
            expect(Set.of("已退菜", "已出餐").contains(l.get("phase")), "尚有菜品未出餐");
            if ("已出餐".equals(l.get("phase"))) total += n(l, "price") * n(l, "qty");
          }
          expect(
              total == x.amount()
                  && db.update(
                          "update visits set paid=?,cashier=?,passcode=null where id=? and amount=? and paid is null",
                          now,
                          a.login(),
                          v,
                          total)
                      == 1,
              "实收与账单不符");
          db.update("update desks set phase='待清台' where id=?", x.desk());
          action = "线下结账";
          result = total + " 分";
        } else {
          var l = one(LINES + " where p.id=? and t.visit=?", x.line(), v);
          action = next(op, l.get("phase").toString());
          String reason = null;
          if (op.equals("cancel")) {
            reason = text(x.reason(), 80);
            result = reason;
            db.update(
                "update visits set amount=amount-? where id=?", n(l, "price") * n(l, "qty"), v);
          }
          db.update(
              "update portions set phase=?,changed=?,reason=? where id=?",
              action,
              now,
              reason,
              x.line());
        }
      }
    }
    db.update("update desks set rev=rev+1 where id=?", x.desk());
    accounts.audit(
        a.login(),
        action,
        "桌#" + x.desk() + " 场#" + v + (x.line() > 0 ? " 菜#" + x.line() : ""),
        result);
    return Map.of("visit", v);
  }
}
