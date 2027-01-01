// Sample databases and example queries for the SQL playground (/sql/playground/).
// Every example is run while the page builds (src/pages/sql/playground.astro); one that fails or finds no rows stops the build.
export interface SqlSet { key: string; name: string; about: string; setup: string; examples: [string, string][] }

export const SQL_SETS: SqlSet[] = [
  {
    key: 'shop', name: 'Online shop', about: 'Customers, products and what was ordered. Good for joins and totals.',
    setup: `CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT, joined TEXT);
INSERT INTO customers VALUES
(1,'Aarav','Mumbai','2025-01-12'),(2,'Diya','Delhi','2025-02-03'),(3,'Kabir','Bengaluru','2025-02-20'),(4,'Meera','Mumbai','2025-03-08'),
(5,'Rohan','Chennai','2025-04-15'),(6,'Sara',NULL,'2025-05-01'),(7,'Vikram','Delhi','2025-06-18'),(8,'Zoya','Pune','2025-07-22'),
(9,'Nikhil','Bengaluru','2025-08-09'),(10,'Tara','Mumbai','2025-09-30');
CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, price INTEGER NOT NULL);
INSERT INTO products VALUES
(1,'Notebook','Stationery',120),(2,'Gel pens','Stationery',90),(3,'Desk lamp','Home',1450),(4,'Water bottle','Home',600),
(5,'Headphones','Electronics',2999),(6,'Keyboard','Electronics',1799),(7,'Mouse','Electronics',799),(8,'Backpack','Travel',1999),
(9,'Umbrella','Travel',450),(10,'Wall clock','Home',950);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), ordered_on TEXT NOT NULL, status TEXT NOT NULL);
INSERT INTO orders VALUES
(101,1,'2025-10-02','delivered'),(102,2,'2025-10-05','delivered'),(103,1,'2025-10-19','delivered'),(104,3,'2025-10-28','cancelled'),
(105,4,'2025-11-03','delivered'),(106,5,'2025-11-07','delivered'),(107,2,'2025-11-11','returned'),(108,7,'2025-11-21','delivered'),
(109,1,'2025-11-29','delivered'),(110,8,'2025-12-04','delivered'),(111,4,'2025-12-10','shipped'),(112,3,'2025-12-15','delivered'),
(113,9,'2025-12-21','shipped'),(114,2,'2025-12-27','placed');
CREATE TABLE order_items (order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL, PRIMARY KEY (order_id, product_id));
INSERT INTO order_items VALUES
(101,1,3),(101,2,2),(102,5,1),(103,7,1),(103,6,1),(104,8,1),(105,3,1),(105,4,2),(106,9,1),(106,1,5),(107,5,1),
(108,8,1),(108,4,1),(109,5,1),(110,2,4),(110,1,2),(111,6,1),(112,3,2),(112,7,1),(113,8,1),(113,9,2),(114,4,3);`,
    examples: [
      ['Look at a table', 'SELECT *\nFROM customers;'],
      ['Filter and sort', "SELECT name, price\nFROM products\nWHERE category = 'Electronics'\nORDER BY price DESC;"],
      ['Count per group', 'SELECT city, COUNT(*) AS customers\nFROM customers\nGROUP BY city\nORDER BY customers DESC, city;'],
      ['Join: who ordered what', 'SELECT o.id, c.name, p.name AS product, i.quantity\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nJOIN order_items i ON i.order_id = o.id\nJOIN products p ON p.id = i.product_id\nORDER BY o.id, product;'],
      ['Customers with no orders', 'SELECT c.name, c.joined\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.id IS NULL\nORDER BY c.name;'],
      ['Sales by month', "SELECT substr(o.ordered_on, 1, 7) AS month,\n       SUM(i.quantity * p.price) AS sales\nFROM orders o\nJOIN order_items i ON i.order_id = o.id\nJOIN products p ON p.id = i.product_id\nWHERE o.status NOT IN ('cancelled', 'returned')\nGROUP BY month\nORDER BY month;"],
    ],
  },
  {
    key: 'company', name: 'Company', about: 'Employees, managers and departments. The tables most interview questions use.',
    setup: `CREATE TABLE departments (id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL);
INSERT INTO departments VALUES (1,'Engineering','Bengaluru'),(2,'Sales','Mumbai'),(3,'Support','Pune'),(4,'Finance','Mumbai'),(5,'Legal','Delhi');
CREATE TABLE employees (id INTEGER PRIMARY KEY, name TEXT NOT NULL, dept_id INTEGER REFERENCES departments(id), salary INTEGER NOT NULL, manager_id INTEGER REFERENCES employees(id), hired_on TEXT NOT NULL);
INSERT INTO employees VALUES
(1,'Anita',1,210000,NULL,'2018-04-02'),(2,'Bharat',1,150000,1,'2019-07-15'),(3,'Chitra',1,150000,1,'2020-01-20'),(4,'Dev',1,98000,2,'2022-03-11'),
(5,'Esha',1,155000,2,'2023-06-05'),(6,'Farhan',2,120000,1,'2019-02-25'),(7,'Gauri',2,85000,6,'2021-09-13'),(8,'Harsh',2,85000,6,'2022-11-28'),
(9,'Isha',3,72000,1,'2020-08-17'),(10,'Jai',3,54000,9,'2023-01-09'),(11,'Kavya',3,58000,9,'2024-05-20'),(12,'Lokesh',4,110000,1,'2021-04-06'),
(13,'Mitali',4,91000,12,'2024-02-12'),(14,'Neel',NULL,64000,1,'2025-07-01');`,
    examples: [
      ['Join employees to departments', 'SELECT e.name, d.name AS department, e.salary\nFROM employees e\nJOIN departments d ON d.id = e.dept_id\nORDER BY department, e.salary DESC;'],
      ['Second highest salary', 'SELECT MAX(salary) AS second_highest\nFROM employees\nWHERE salary < (SELECT MAX(salary) FROM employees);'],
      ['Earns more than the manager', 'SELECT e.name, e.salary, m.name AS manager, m.salary AS manager_salary\nFROM employees e\nJOIN employees m ON m.id = e.manager_id\nWHERE e.salary > m.salary;'],
      ['Top 2 salaries per department', 'WITH ranked AS (\n  SELECT name, dept_id, salary,\n         DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk\n  FROM employees\n  WHERE dept_id IS NOT NULL\n)\nSELECT d.name AS department, r.name, r.salary, r.rnk\nFROM ranked r\nJOIN departments d ON d.id = r.dept_id\nWHERE r.rnk <= 2\nORDER BY department, r.rnk, r.name;'],
      ['Reporting chain (recursive)', 'WITH RECURSIVE chain AS (\n  SELECT id, name, 1 AS level\n  FROM employees\n  WHERE manager_id IS NULL\n  UNION ALL\n  SELECT e.id, e.name, c.level + 1\n  FROM employees e\n  JOIN chain c ON e.manager_id = c.id\n)\nSELECT level, name\nFROM chain\nORDER BY level, name;'],
      ['Change a row, then check it', "UPDATE employees\nSET salary = salary + 10000\nWHERE name = 'Jai';\n\nSELECT name, salary\nFROM employees\nWHERE name = 'Jai';"],
    ],
  },
  {
    key: 'bank', name: 'Bank', about: 'Accounts and dated transactions. Good for running totals and window functions.',
    setup: `CREATE TABLE accounts (id INTEGER PRIMARY KEY, holder TEXT NOT NULL, type TEXT NOT NULL, opened_on TEXT NOT NULL);
INSERT INTO accounts VALUES (1,'Ira','savings','2024-01-05'),(2,'Omkar','savings','2024-03-19'),(3,'Pia','current','2024-06-30'),(4,'Ravi','savings','2025-02-14'),(5,'Uma','current','2025-08-01');
CREATE TABLE transactions (id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id), made_on TEXT NOT NULL, amount INTEGER NOT NULL, note TEXT);
INSERT INTO transactions VALUES
(1,1,'2025-10-01',50000,'salary'),(2,2,'2025-10-01',42000,'salary'),(3,1,'2025-10-04',-15000,'rent'),(4,3,'2025-10-06',90000,'invoice'),
(5,2,'2025-10-09',-3200,'groceries'),(6,1,'2025-10-15',-2400,'groceries'),(7,3,'2025-10-20',-35000,'supplies'),(8,4,'2025-10-25',10000,NULL),
(9,1,'2025-11-01',50000,'salary'),(10,2,'2025-11-01',42000,'salary'),(11,1,'2025-11-04',-15000,'rent'),(12,2,'2025-11-08',-18000,'travel'),
(13,3,'2025-11-12',60000,'invoice'),(14,4,'2025-11-15',-2500,'groceries'),(15,1,'2025-11-22',-6100,'shopping'),(16,3,'2025-11-28',-12000,'supplies'),
(17,1,'2025-12-01',52000,'salary'),(18,2,'2025-12-01',42000,'salary'),(19,1,'2025-12-04',-15000,'rent'),(20,4,'2025-12-10',7500,NULL),
(21,2,'2025-12-18',-9900,'shopping'),(22,3,'2025-12-23',75000,'invoice');`,
    examples: [
      ['Balance of every account', 'SELECT a.holder, COALESCE(SUM(t.amount), 0) AS balance\nFROM accounts a\nLEFT JOIN transactions t ON t.account_id = a.id\nGROUP BY a.id, a.holder\nORDER BY balance DESC;'],
      ['Running balance', 'SELECT made_on, note, amount,\n       SUM(amount) OVER (ORDER BY made_on, id) AS balance\nFROM transactions\nWHERE account_id = 1\nORDER BY made_on, id;'],
      ['Latest transaction per account', 'WITH numbered AS (\n  SELECT account_id, made_on, amount,\n         ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY made_on DESC, id DESC) AS rn\n  FROM transactions\n)\nSELECT a.holder, n.made_on, n.amount\nFROM numbered n\nJOIN accounts a ON a.id = n.account_id\nWHERE n.rn = 1\nORDER BY a.holder;'],
      ['Money in and out by month', "SELECT substr(made_on, 1, 7) AS month,\n       SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) AS money_in,\n       SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END) AS money_out\nFROM transactions\nGROUP BY month\nORDER BY month;"],
      ['Days since the last transaction', 'SELECT account_id, made_on,\n       CAST(julianday(made_on) - julianday(\n         LAG(made_on) OVER (PARTITION BY account_id ORDER BY made_on, id)\n       ) AS INTEGER) AS days_since\nFROM transactions\nORDER BY account_id, made_on, id;'],
      ['Make your own table', "CREATE TABLE goals (\n  account_id INTEGER REFERENCES accounts(id),\n  goal TEXT NOT NULL,\n  target INTEGER\n);\n\nINSERT INTO goals VALUES\n  (1, 'Laptop', 80000),\n  (2, 'Goa trip', 30000);\n\nSELECT a.holder, g.goal, g.target\nFROM goals g\nJOIN accounts a ON a.id = g.account_id;"],
    ],
  },
];
