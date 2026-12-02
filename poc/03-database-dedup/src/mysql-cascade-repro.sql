-- Repro minimale : cascade à deux niveaux (u -> w -> h) + second chemin (w -> e -> h).
DROP DATABASE IF EXISTS casc; CREATE DATABASE casc; USE casc;
CREATE TABLE u(id INT PRIMARY KEY);
CREATE TABLE w(id INT PRIMARY KEY, u_id INT, FOREIGN KEY (u_id) REFERENCES u(id) ON DELETE CASCADE);
CREATE TABLE h(id INT PRIMARY KEY, w_id INT, FOREIGN KEY (w_id) REFERENCES w(id) ON DELETE CASCADE);
CREATE TABLE e(id INT PRIMARY KEY, w_id INT, h_id INT, FOREIGN KEY (w_id) REFERENCES w(id) ON DELETE CASCADE, FOREIGN KEY (h_id) REFERENCES h(id) ON DELETE CASCADE);
INSERT INTO u VALUES (1); INSERT INTO w VALUES (1,1),(2,1),(3,1);
INSERT INTO h VALUES (1,1),(2,1),(3,2),(4,2),(5,3),(6,3);
INSERT INTO e VALUES (1,1,1),(2,1,2),(3,2,3),(4,2,4),(5,3,5),(6,3,6);
DELETE FROM u WHERE id = 1;
SELECT VERSION() AS version, @@innodb_native_foreign_keys AS native_fk, (SELECT COUNT(*) FROM w) AS w_left, (SELECT COUNT(*) FROM h) AS h_left, (SELECT COUNT(*) FROM e) AS e_left;
DROP DATABASE casc;
