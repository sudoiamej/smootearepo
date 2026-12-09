const { createClient } = require("@libsql/client");

const client = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:local.db",
  authToken: process.env.TURSO_AUTH_TOKEN || undefined
});

const auditLog = [];
const MAX_AUDIT = 100;
const rawExecute = client.execute.bind(client);

client.execute = async function auditedExecute(stmt) {
  const sql = typeof stmt === "string" ? stmt : stmt.sql;
  const args = typeof stmt === "string" ? [] : (stmt.args || []);
  const res = await rawExecute(stmt);
  const opMatch = String(sql).trim().match(/^([a-zA-Z]+)/);
  const operation = opMatch ? opMatch[1].toUpperCase() : "SQL";
  const isInternal = /sqlite_master|PRAGMA|COUNT\(\*\)|^SELECT \* FROM "/i.test(sql);
  if (!isInternal) {
    auditLog.unshift({
      id: auditLog.length + 1,
      timestamp: new Date().toISOString(),
      operation,
      sql: String(sql).replace(/\s+/g, " ").trim(),
      args,
      output: `${res.rows ? res.rows.length : 0} row(s), ${res.rowsAffected ?? 0} affected${res.lastInsertRowid != null ? `, id=${res.lastInsertRowid}` : ""}`
    });
    if (auditLog.length > MAX_AUDIT) auditLog.length = MAX_AUDIT;
  }
  return res;
};

function getAuditLog() { return auditLog; }
function clearAuditLog() { auditLog.length = 0; }

const SIZES = {
  classic: { M: 100, L: 120 },
  premium: { L: 150 }
};

const BEST_SELLERS = new Set(["graham", "mango-premium", "melon-fruit"]);

const PRODUCTS = [
  { id: "mango-fruit", name: "Mango Fruit Shake", cat: "classic",
    desc: "Sun-ripened Philippine mangoes blended into a rich tropical classic." },
  { id: "strawberry-fruit", name: "Strawberry Fruit Shake", cat: "classic",
    desc: "Fresh, sweet strawberries blended with chilled milk into a bright, fruity classic." },
  { id: "buko-fruit", name: "Buko Fruit Shake", cat: "classic",
    desc: "Tender young coconut meat and fresh buko juice blended with creamy milk." },
  { id: "melon-fruit", name: "Melon Fruit Shake", cat: "classic",
    desc: "Crisp, chilled cantaloupe blended into a light, refreshing summer treat." },
  { id: "avocado-fruit", name: "Avocado Fruit Shake", cat: "classic",
    desc: "Thick, creamy ripe avocado blended with rich milk for a smooth, indulgent sip." },
  { id: "graham", name: "Graham Shake", cat: "classic",
    desc: "Rich cream and sweet milk layered with crushed honey graham crackers." },
  { id: "guyabano", name: "Guyabano Fruit Shake", cat: "classic",
    desc: "Sweet and tangy fresh guyabano blended with chilled milk for a bright refresh." },
  { id: "cookies-cream", name: "Cookies n\u2019 Cream Shake", cat: "classic",
    desc: "Crunchy chocolate sandwich cookies crushed into rich, velvety vanilla cream." },
  { id: "cheese", name: "Cheese Shake", cat: "classic",
    desc: "Creamy, savory-sweet cheddar blended with chilled milk into a nostalgic favorite." },
  { id: "mango-overload", name: "Mango Overload Shake", cat: "premium",
    prices: { M: 120, L: 150 },
    desc: "Creamy mango shake topped with boba, cheesecake foam, graham, and cheese." },
  { id: "mango-premium", name: "Mango Premium Shake", cat: "premium",
    desc: "Rich mango blend topped with chewy boba and creamy cheesecake foam." },
  { id: "corn", name: "Corn Shake", cat: "classic",
    desc: "Sweet golden corn kernels blended with creamy milk for a smooth, comforting sip." },
  { id: "chocolate", name: "Chocolate Shake", cat: "classic",
    desc: "Rich, velvety cocoa blended with creamy milk for a smooth everyday treat." },
  { id: "strawberry-premium", name: "Strawberry Premium Shake", cat: "premium",
    desc: "Sweet strawberry blend topped with chewy boba and cheesecake foam." },
  { id: "avocado-premium", name: "Avocado Premium Shake", cat: "premium",
    desc: "Creamy avocado blend topped with chewy boba and cheesecake foam." }
];

const PRODUCT_BY_NAME = new Map(PRODUCTS.map((p) => [p.name, p]));
const PRODUCT_BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));
const SIZE_CODE_TO_NAME = { M: "Medium", L: "Large" };
const SIZE_NAME_TO_CODE = { Medium: "M", Large: "L" };

let dbReady = null;

async function initDb() {
  if (dbReady) return dbReady;
  dbReady = (async () => {
    await client.batch([
      `CREATE TABLE IF NOT EXISTS customer (
        CUSTOMER_ID INTEGER PRIMARY KEY AUTOINCREMENT,
        CUSTOMER_FNAME TEXT NOT NULL,
        CUSTOMER_LNAME TEXT NOT NULL,
        CUSTOMER_CONTACT_NUM TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS employee (
        EMPLOYEE_ID INTEGER PRIMARY KEY AUTOINCREMENT,
        EMPLOYEE_FNAME TEXT NOT NULL,
        EMPLOYEE_LNAME TEXT NOT NULL,
        EMPLOYEE_ROLE TEXT NOT NULL CHECK (EMPLOYEE_ROLE IN ('Admin', 'Staff'))
      )`,
      `CREATE TABLE IF NOT EXISTS category (
        CATEGORY_ID INTEGER PRIMARY KEY AUTOINCREMENT,
        CATEGORY_NAME TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS product (
        PRODUCT_ID INTEGER PRIMARY KEY AUTOINCREMENT,
        CATEGORY_ID INTEGER NOT NULL,
        PRODUCT_NAME TEXT NOT NULL,
        PRODUCT_SIZE TEXT CHECK (PRODUCT_SIZE IN ('Small', 'Medium', 'Large')),
        PRODUCT_PRICE REAL NOT NULL CHECK (PRODUCT_PRICE >= 0),
        PRODUCT_AVAILABILITY INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (CATEGORY_ID) REFERENCES category(CATEGORY_ID)
      )`,
      `CREATE TABLE IF NOT EXISTS "order" (
        ORDER_ID INTEGER PRIMARY KEY AUTOINCREMENT,
        CUSTOMER_ID INTEGER NOT NULL,
        EMPLOYEE_ID INTEGER NOT NULL,
        ORDER_DATE TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        ORDER_STATUS TEXT NOT NULL CHECK (ORDER_STATUS IN ('Pending', 'Paid', 'Completed', 'Cancelled')),
        ORDER_TOTAL_AMOUNT REAL NOT NULL CHECK (ORDER_TOTAL_AMOUNT >= 0),
        FOREIGN KEY (CUSTOMER_ID) REFERENCES customer(CUSTOMER_ID),
        FOREIGN KEY (EMPLOYEE_ID) REFERENCES employee(EMPLOYEE_ID)
      )`,
      `CREATE TABLE IF NOT EXISTS order_item (
        ORDER_ITEM_ID INTEGER PRIMARY KEY AUTOINCREMENT,
        ORDER_ID INTEGER NOT NULL,
        PRODUCT_ID INTEGER NOT NULL,
        ORDER_ITEM_QUANTITY INTEGER NOT NULL CHECK (ORDER_ITEM_QUANTITY >= 1),
        FOREIGN KEY (ORDER_ID) REFERENCES "order"(ORDER_ID),
        FOREIGN KEY (PRODUCT_ID) REFERENCES product(PRODUCT_ID)
      )`,
      `CREATE TABLE IF NOT EXISTS payment_method (
        PAYMENT_METHOD_ID INTEGER PRIMARY KEY AUTOINCREMENT,
        PAYMENT_METHOD_NAME TEXT NOT NULL CHECK (PAYMENT_METHOD_NAME IN ('Cash', 'GCash', 'Card'))
      )`,
      `CREATE TABLE IF NOT EXISTS payment (
        PAYMENT_ID INTEGER PRIMARY KEY AUTOINCREMENT,
        ORDER_ID INTEGER NOT NULL UNIQUE,
        PAYMENT_METHOD_ID INTEGER NOT NULL,
        PAYMENT_AMOUNT_PAID REAL NOT NULL CHECK (PAYMENT_AMOUNT_PAID >= 0),
        FOREIGN KEY (ORDER_ID) REFERENCES "order"(ORDER_ID),
        FOREIGN KEY (PAYMENT_METHOD_ID) REFERENCES payment_method(PAYMENT_METHOD_ID)
      )`
    ], "write");

    const catCount = await client.execute("SELECT COUNT(*) AS cnt FROM category");
    if (Number(catCount.rows[0].cnt) === 0) {
      await client.batch([
        { sql: "INSERT INTO category (CATEGORY_ID, CATEGORY_NAME) VALUES (1, 'Classic')", args: [] },
        { sql: "INSERT INTO category (CATEGORY_ID, CATEGORY_NAME) VALUES (2, 'Premium')", args: [] }
      ], "write");
    }

    const empCount = await client.execute("SELECT COUNT(*) AS cnt FROM employee");
    if (Number(empCount.rows[0].cnt) === 0) {
      await client.execute({
        sql: "INSERT INTO employee (EMPLOYEE_ID, EMPLOYEE_FNAME, EMPLOYEE_LNAME, EMPLOYEE_ROLE) VALUES (1, 'Smooteas', 'Admin', 'Admin')",
        args: []
      });
    }

    const pmCount = await client.execute("SELECT COUNT(*) AS cnt FROM payment_method");
    if (Number(pmCount.rows[0].cnt) === 0) {
      await client.batch([
        { sql: "INSERT INTO payment_method (PAYMENT_METHOD_ID, PAYMENT_METHOD_NAME) VALUES (1, 'Cash')", args: [] },
        { sql: "INSERT INTO payment_method (PAYMENT_METHOD_ID, PAYMENT_METHOD_NAME) VALUES (2, 'GCash')", args: [] },
        { sql: "INSERT INTO payment_method (PAYMENT_METHOD_ID, PAYMENT_METHOD_NAME) VALUES (3, 'Card')", args: [] }
      ], "write");
    }

    const prodCount = await client.execute("SELECT COUNT(*) AS cnt FROM product");
    if (Number(prodCount.rows[0].cnt) === 0) {
      const inserts = [];
      for (const p of PRODUCTS) {
        const catId = p.cat === "premium" ? 2 : 1;
        const prices = p.prices || SIZES[p.cat];
        for (const [sizeCode, price] of Object.entries(prices)) {
          inserts.push({
            sql: "INSERT INTO product (CATEGORY_ID, PRODUCT_NAME, PRODUCT_SIZE, PRODUCT_PRICE, PRODUCT_AVAILABILITY) VALUES (?, ?, ?, ?, 1)",
            args: [catId, p.name, SIZE_CODE_TO_NAME[sizeCode], price]
          });
        }
      }
      await client.batch(inserts, "write");
    }
  })();
  return dbReady;
}

const productRepo = {
  async getAll({ includeUnavailable = false } = {}) {
    await initDb();
    const res = await client.execute(
      `SELECT p.PRODUCT_ID, p.PRODUCT_NAME, p.PRODUCT_SIZE, p.PRODUCT_PRICE, p.PRODUCT_AVAILABILITY, c.CATEGORY_NAME
       FROM product p
       JOIN category c ON c.CATEGORY_ID = p.CATEGORY_ID
       ORDER BY p.PRODUCT_ID ASC`
    );

    const grouped = new Map();
    for (const row of res.rows) {
      const name = String(row.PRODUCT_NAME);
      const meta = PRODUCT_BY_NAME.get(name);
      const id = meta ? meta.id : name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const cat = String(row.CATEGORY_NAME).toLowerCase();
      const sizeCode = SIZE_NAME_TO_CODE[String(row.PRODUCT_SIZE)] || "L";
      const available = Boolean(row.PRODUCT_AVAILABILITY);

      if (!grouped.has(name)) {
        grouped.set(name, {
          id,
          name,
          desc: meta ? meta.desc : "",
          cat,
          img: `assets/images/products/${id}.jpg`,
          prices: {},
          isAvailable: available,
          isBestSeller: BEST_SELLERS.has(id)
        });
      }
      const entry = grouped.get(name);
      entry.prices[sizeCode] = Number(row.PRODUCT_PRICE);
      entry.isAvailable = entry.isAvailable && available;
    }

    const list = Array.from(grouped.values());
    return includeUnavailable ? list : list.filter((p) => p.isAvailable);
  },

  async getById(id) {
    const all = await this.getAll({ includeUnavailable: true });
    return all.find((p) => p.id === id) || null;
  },

  async update(id, { priceM, priceL, isAvailable }) {
    await initDb();
    const meta = PRODUCT_BY_ID.get(id);
    if (!meta) return null;

    if (typeof isAvailable === "boolean") {
      await client.execute({
        sql: "UPDATE product SET PRODUCT_AVAILABILITY = ? WHERE PRODUCT_NAME = ?",
        args: [isAvailable ? 1 : 0, meta.name]
      });
    }
    if (typeof priceM === "number") {
      await client.execute({
        sql: "UPDATE product SET PRODUCT_PRICE = ? WHERE PRODUCT_NAME = ? AND PRODUCT_SIZE = 'Medium'",
        args: [priceM, meta.name]
      });
    }
    if (typeof priceL === "number") {
      await client.execute({
        sql: "UPDATE product SET PRODUCT_PRICE = ? WHERE PRODUCT_NAME = ? AND PRODUCT_SIZE = 'Large'",
        args: [priceL, meta.name]
      });
    }

    return this.getById(id);
  }
};

function splitName(fullName) {
  const parts = String(fullName || "Guest").trim().split(/\s+/);
  const fname = parts[0] || "Guest";
  const lname = parts.slice(1).join(" ") || "-";
  return { fname, lname };
}

function mapStatus(s) {
  const map = { pending: "Pending", preparing: "Paid", ready: "Paid", completed: "Completed", cancelled: "Cancelled" };
  return map[String(s || "").toLowerCase()] || "Pending";
}

const orderRepo = {
  async create({ customer, customerName, contactNumber, paymentMethod, items }) {
    await initDb();
    const { fname, lname } = customer
      ? { fname: customer.firstName || "Guest", lname: customer.lastName || "-" }
      : splitName(customerName);
    const phone = customer ? customer.phone : contactNumber;
    const custRes = await client.execute({
      sql: "INSERT INTO customer (CUSTOMER_FNAME, CUSTOMER_LNAME, CUSTOMER_CONTACT_NUM) VALUES (?, ?, ?)",
      args: [fname, lname, String(phone || "").slice(0, 11)]
    });
    const customerId = Number(custRes.lastInsertRowid);

    let total = 0;
    const resolvedItems = [];
    for (const item of items) {
      const pid = item.productId || item.id;
      const qty = Number(item.quantity ?? item.qty ?? 1);
      const meta = PRODUCT_BY_ID.get(pid);
      if (!meta) throw new Error(`Product "${pid}" not found.`);
      const sizeName = SIZE_CODE_TO_NAME[item.size];
      const prodRes = await client.execute({
        sql: "SELECT PRODUCT_ID, PRODUCT_PRICE, PRODUCT_AVAILABILITY FROM product WHERE PRODUCT_NAME = ? AND PRODUCT_SIZE = ? LIMIT 1",
        args: [meta.name, sizeName]
      });
      if (!prodRes.rows.length || !prodRes.rows[0].PRODUCT_AVAILABILITY) {
        throw new Error(`Product "${meta.name}" (${sizeName}) is unavailable.`);
      }
      const prod = prodRes.rows[0];
      const unitPrice = Number(prod.PRODUCT_PRICE);
      total += unitPrice * qty;
      resolvedItems.push({ productId: Number(prod.PRODUCT_ID), qty });
    }

    const orderRes = await client.execute({
      sql: `INSERT INTO "order" (CUSTOMER_ID, EMPLOYEE_ID, ORDER_STATUS, ORDER_TOTAL_AMOUNT) VALUES (?, 1, 'Pending', ?)`,
      args: [customerId, total]
    });
    const orderId = Number(orderRes.lastInsertRowid);

    for (const ri of resolvedItems) {
      await client.execute({
        sql: "INSERT INTO order_item (ORDER_ID, PRODUCT_ID, ORDER_ITEM_QUANTITY) VALUES (?, ?, ?)",
        args: [orderId, ri.productId, ri.qty]
      });
    }

    const pmName = String(paymentMethod || "").toLowerCase() === "gcash" ? "GCash" : "Cash";
    const pmRes = await client.execute({
      sql: "SELECT PAYMENT_METHOD_ID FROM payment_method WHERE PAYMENT_METHOD_NAME = ? LIMIT 1",
      args: [pmName]
    });
    const pmId = pmRes.rows.length ? Number(pmRes.rows[0].PAYMENT_METHOD_ID) : 1;
    await client.execute({
      sql: "INSERT INTO payment (ORDER_ID, PAYMENT_METHOD_ID, PAYMENT_AMOUNT_PAID) VALUES (?, ?, ?)",
      args: [orderId, pmId, total]
    });

    return this.getById(orderId);
  },

  async getAll() {
    await initDb();
    const res = await client.execute(
      `SELECT o.ORDER_ID, o.ORDER_DATE, o.ORDER_STATUS, o.ORDER_TOTAL_AMOUNT,
              c.CUSTOMER_FNAME, c.CUSTOMER_LNAME, c.CUSTOMER_CONTACT_NUM,
              pm.PAYMENT_METHOD_NAME
       FROM "order" o
       JOIN customer c ON c.CUSTOMER_ID = o.CUSTOMER_ID
       LEFT JOIN payment p ON p.ORDER_ID = o.ORDER_ID
       LEFT JOIN payment_method pm ON pm.PAYMENT_METHOD_ID = p.PAYMENT_METHOD_ID
       ORDER BY o.ORDER_ID DESC`
    );

    const orders = [];
    for (const row of res.rows) {
      const itemsRes = await client.execute({
        sql: `SELECT oi.ORDER_ITEM_QUANTITY, p.PRODUCT_NAME, p.PRODUCT_SIZE, p.PRODUCT_PRICE
              FROM order_item oi
              JOIN product p ON p.PRODUCT_ID = oi.PRODUCT_ID
              WHERE oi.ORDER_ID = ?`,
        args: [row.ORDER_ID]
      });
      orders.push({
        id: String(row.ORDER_ID),
        orderRef: `SMO-${String(row.ORDER_ID).padStart(4, "0")}`,
        customer: {
          firstName: String(row.CUSTOMER_FNAME),
          lastName: row.CUSTOMER_LNAME === "-" ? "" : String(row.CUSTOMER_LNAME),
          phone: String(row.CUSTOMER_CONTACT_NUM)
        },
        customerName: `${row.CUSTOMER_FNAME} ${row.CUSTOMER_LNAME === "-" ? "" : row.CUSTOMER_LNAME}`.trim(),
        contactNumber: row.CUSTOMER_CONTACT_NUM,
        paymentMethod: String(row.PAYMENT_METHOD_NAME || "Cash").toLowerCase(),
        status: String(row.ORDER_STATUS).toLowerCase(),
        total: Number(row.ORDER_TOTAL_AMOUNT),
        totalAmount: Number(row.ORDER_TOTAL_AMOUNT),
        createdAt: row.ORDER_DATE,
        items: itemsRes.rows.map((i) => ({
          productName: i.PRODUCT_NAME,
          size: SIZE_NAME_TO_CODE[String(i.PRODUCT_SIZE)] || "L",
          unitPrice: Number(i.PRODUCT_PRICE),
          qty: Number(i.ORDER_ITEM_QUANTITY),
          lineTotal: Number(i.PRODUCT_PRICE) * Number(i.ORDER_ITEM_QUANTITY)
        }))
      });
    }

    // Also include legacy `orders` table rows if that table exists (e.g. pre-migration Turso data)
    try {
      const legacyCheck = await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='orders'");
      if (legacyCheck.rows.length > 0) {
        const legacyRes = await client.execute("SELECT * FROM orders ORDER BY created_at DESC");
        for (const row of legacyRes.rows) {
          const itemsRes = await client.execute({
            sql: "SELECT * FROM order_items WHERE order_id = ?",
            args: [row.id]
          });
          orders.push({
            id: String(row.id),
            orderRef: row.order_ref || String(row.id),
            customer: {
              firstName: String(row.customer_first_name || "Guest"),
              lastName: String(row.customer_last_name || ""),
              phone: String(row.customer_phone || "")
            },
            customerName: `${row.customer_first_name || "Guest"} ${row.customer_last_name || ""}`.trim(),
            contactNumber: row.customer_phone || "",
            paymentMethod: String(row.payment_method || "cash").toLowerCase(),
            status: String(row.status || "Pending").toLowerCase(),
            total: Number(row.total_amount || 0),
            totalAmount: Number(row.total_amount || 0),
            createdAt: row.created_at,
            items: itemsRes.rows.map((i) => ({
              productName: i.product_name,
              size: i.size,
              unitPrice: Number(i.unit_price),
              qty: Number(i.quantity),
              lineTotal: Number(i.line_total)
            }))
          });
        }
      }
    } catch (_) {}

    return orders;
  },

  async getById(id) {
    const numId = Number(String(id).replace(/^SMO-0*/i, ""));
    const all = await this.getAll();
    return all.find((o) => Number(o.id) === numId) || null;
  },

  async updateStatus(id, status) {
    await initDb();
    const numId = Number(String(id).replace(/^SMO-0*/i, ""));
    if (!Number.isInteger(numId) || numId <= 0) return null;
    const mapped = mapStatus(status);
    const res = await client.execute({
      sql: `UPDATE "order" SET ORDER_STATUS = ? WHERE ORDER_ID = ?`,
      args: [mapped, numId]
    });
    if (res.rowsAffected === 0) return null;
    return this.getById(numId);
  },

  async remove(id) {
    await initDb();
    const numId = Number(String(id).replace(/^SMO-0*/i, ""));
    if (!Number.isInteger(numId) || numId <= 0) return false;
    await client.execute({ sql: "DELETE FROM payment WHERE ORDER_ID = ?", args: [numId] });
    await client.execute({ sql: "DELETE FROM order_item WHERE ORDER_ID = ?", args: [numId] });
    const res = await client.execute({ sql: `DELETE FROM "order" WHERE ORDER_ID = ?`, args: [numId] });
    return res.rowsAffected > 0;
  },

  async clearAll() {
    await initDb();
    await client.execute("DELETE FROM payment");
    await client.execute("DELETE FROM order_item");
    await client.execute(`DELETE FROM "order"`);
    await client.execute("DELETE FROM customer");
    try {
      await client.execute("DELETE FROM order_items");
      await client.execute("DELETE FROM orders");
    } catch (_) {}
    return true;
  }
};

module.exports = { client, initDb, productRepo, orderRepo, getAuditLog, clearAuditLog };
