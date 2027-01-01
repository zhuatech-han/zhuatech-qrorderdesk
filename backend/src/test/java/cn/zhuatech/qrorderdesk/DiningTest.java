// 知华科技 · https://www.zhuatech.cn/
package cn.zhuatech.qrorderdesk;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class DiningTest {
  @Test
  void sorted() {
    assertEquals(1, Dining.sorted(List.of(new Pick(2, 1, 3), new Pick(1, 1, 2))).getFirst().dish());
  }

  @Test
  void duplicate() {
    assertThrows(
        ResponseStatusException.class,
        () -> Dining.sorted(List.of(new Pick(1, 1, 1), new Pick(1, 1, 9))));
  }

  @Test
  void empty() {
    assertThrows(ResponseStatusException.class, () -> Dining.sorted(List.of()));
  }

  @Test
  void limit() {
    assertThrows(ResponseStatusException.class, () -> Dining.sorted(List.of(new Pick(1, 1, 100))));
  }

  @Test
  void negative() {
    assertThrows(ResponseStatusException.class, () -> Dining.sorted(List.of(new Pick(1, 1, -1))));
  }

  @Test
  void sequence() {
    assertEquals("已出餐", Dining.next("serve", Dining.next("accept", "待接单")));
  }

  @Test
  void skip() {
    assertThrows(ResponseStatusException.class, () -> Dining.next("serve", "待接单"));
  }

  @Test
  void returned() {
    assertThrows(ResponseStatusException.class, () -> Dining.next("accept", "已退菜"));
  }

  @Test
  void doubleReturn() {
    assertThrows(ResponseStatusException.class, () -> Dining.next("cancel", "已退菜"));
  }

  @Test
  void malformed() {
    assertThrows(ResponseStatusException.class, () -> Dining.token("123"));
  }
}
