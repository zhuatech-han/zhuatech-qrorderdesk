-- 知华科技 · https://www.zhuatech.cn/ · 微信 zhuatech / zhuatech2
CREATE TABLE desks (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, title VARCHAR(32) UNIQUE NOT NULL, area VARCHAR(24) NOT NULL,
 seats INT NOT NULL, phase VARCHAR(12) NOT NULL DEFAULT '空闲', visit BIGINT UNIQUE,
 rev INT NOT NULL DEFAULT 1
);
CREATE TABLE dishes (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, category VARCHAR(24) NOT NULL, title VARCHAR(32) NOT NULL,
 spec VARCHAR(24) NOT NULL, price INT NOT NULL, phase VARCHAR(12) NOT NULL DEFAULT '可点',
 rev INT NOT NULL DEFAULT 1, UNIQUE(title,spec)
);
CREATE TABLE visits (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, desk BIGINT NOT NULL, title VARCHAR(32) NOT NULL,
 opened BIGINT NOT NULL, passcode CHAR(36) CHARACTER SET ascii COLLATE ascii_bin UNIQUE,
 paid BIGINT, cashier VARCHAR(40), amount BIGINT NOT NULL DEFAULT 0,
 FOREIGN KEY(desk) REFERENCES desks(id)
);
CREATE TABLE tickets (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, visit BIGINT NOT NULL, created BIGINT NOT NULL,
 nonce CHAR(36) NOT NULL, payload TEXT NOT NULL, note VARCHAR(80) NOT NULL,
 FOREIGN KEY(visit) REFERENCES visits(id), UNIQUE(visit,nonce)
);
CREATE TABLE portions (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, ticket BIGINT NOT NULL, dish BIGINT NOT NULL,
 title VARCHAR(32) NOT NULL, spec VARCHAR(24) NOT NULL, price INT NOT NULL, qty INT NOT NULL,
 phase VARCHAR(12) NOT NULL DEFAULT '待接单', reason VARCHAR(80), changed BIGINT NOT NULL,
 FOREIGN KEY(ticket) REFERENCES tickets(id), FOREIGN KEY(dish) REFERENCES dishes(id),
 INDEX by_phase(phase,id)
);
INSERT INTO desks(title,area,seats) VALUES
('A01','前厅',2),('A02','前厅',4),('A03','前厅',4),('A04','前厅',6),
('B01','窗边',2),('B02','窗边',2),('B03','窗边',4),('B04','窗边',4),
('竹间','包房',8),('松风','包房',10),('云水','包房',8),('听雨','包房',6);
INSERT INTO dishes(category,title,spec,price) VALUES
('江南小炒','龙井虾仁','小份',4800),('江南小炒','龙井虾仁','大份',7800),
('江南小炒','笋干烧肉','标准份',3800),('江南小炒','葱油鲈鱼','一条',6800),
('时蔬','清炒时蔬','菜心',1800),('时蔬','清炒时蔬','芥蓝',2200),
('时蔬','凉拌木耳','微辣',1600),('主食','葱油拌面','细面',1250),
('主食','葱油拌面','宽面',1450),('主食','米饭','一碗',200),
('茶饮','桂花酸梅汤','冰镇',800),('茶饮','桂花酸梅汤','常温',800),
('茶饮','雨前龙井','一壶',2800);
