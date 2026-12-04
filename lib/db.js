const { createClient } = require("@libsql/client");

const client = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:local.db",
  authToken: process.env.TURSO_AUTH_TOKEN || undefined
});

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

let dbReady = null;

async function initDb() {
  if (dbReady) return dbReady;
  dbReady = (async () => {
    await client.batch([
      `CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        price_m INTEGER NOT NULL,
        price_l INTEGER NOT NULL,
        image_url TEXT NOT NULL,
        is_available INTEGER NOT NULL DEFAULT 1,
        is_best_seller INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_ref TEXT NOT NULL UNIQUE,
        customer_first_name TEXT NOT NULL,
        customer_last_name TEXT NOT NULL DEFAULT '',
        customer_phone TEXT NOT NULL,
        customer_email TEXT NOT NULL DEFAULT '',
        payment_method TEXT NOT NULL,
        total_amount INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL REFERENCES products(id),
        product_name TEXT NOT NULL,
        size TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price INTEGER NOT NULL,
        line_total INTEGER NOT NULL
      )`
    ], "write");

    const countRes = await client.execute("SELECT COUNT(*) AS cnt FROM products");
    if (Number(countRes.rows[0].cnt) === 0) {
      const inserts = PRODUCTS.map((p) => ({
        sql: `INSERT INTO products (id, name, description, category, price_m, price_l, image_url, is_available, is_best_seller)
              VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        args: [
          p.id,
          p.name,
          p.desc,
          p.cat,
          p.prices ? p.prices.M : (SIZES[p.cat].M || 0),
          p.prices ? p.prices.L : SIZES[p.cat].L,
          `assets/images/products/${p.id}.jpg`,
          BEST_SELLERS.has(p.id) ? 1 : 0
        ]
      }));
      await client.batch(inserts, "write");
    }
  })();
  return dbReady;
}

function mapProduct(row) {
  const prices = (row.category === "premium" && row.id !== "mango-overload")
    ? { L: Number(row.price_l) }
    : { M: Number(row.price_m), L: Number(row.price_l) };
  return {
    id: row.id,
    name: row.name,
    desc: row.description,
    cat: row.category,
    img: row.image_url,
    prices,
    isAvailable: Boolean(row.is_available),
    isBestSeller: Boolean(row.is_best_seller)
  };
}

const productRepo = {
  async getAll({ includeUnavailable = false } = {}) {
    await initDb();
    const sql = includeUnavailable
      ? "SELECT * FROM products ORDER BY rowid ASC"
      : "SELECT * FROM products WHERE is_available = 1 ORDER BY rowid ASC";
    const res = await client.execute(sql);
    return res.rows.map(mapProduct);
  },

  async getById(id) {
    await initDb();
    const res = await client.execute({
      sql: "SELECT * FROM products WHERE id = ?",
      args: [id]
    });
    return res.rows[0] ? mapProduct(res.rows[0]) : null;
  },

  async getCategories() {
    await initDb();
    const res = await client.execute("SELECT DISTINCT category FROM products ORDER BY rowid ASC");
    return res.rows.map((r) => ({
      id: r.category,
      name: r.category.charAt(0).toUpperCase() + r.category.slice(1)
    }));
  },

  async update(id, { priceM, priceL, isAvailable }) {
    await initDb();
    const fields = [];
    const args = [];
    if (typeof priceM === "number") { fields.push("price_m = ?"); args.push(priceM); }
    if (typeof priceL === "number") { fields.push("price_l = ?"); args.push(priceL); }
    if (typeof isAvailable === "boolean") { fields.push("is_available = ?"); args.push(isAvailable ? 1 : 0); }
    if (fields.length === 0) return this.getById(id);

    args.push(id);
    await client.execute({
      sql: `UPDATE products SET ${fields.join(", ")} WHERE id = ?`,
      args
    });
    return this.getById(id);
  }
};

const orderRepo = {
  async create({ orderRef, customer, paymentMethod, totalAmount, status, items }) {
    await initDb();
    const tx = await client.transaction("write");
    try {
      const orderRes = await tx.execute({
        sql: `INSERT INTO orders (order_ref, customer_first_name, customer_last_name, customer_phone, customer_email, payment_method, total_amount, status)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          orderRef,
          customer.firstName,
          customer.lastName || "",
          customer.phone,
          customer.email || "",
          paymentMethod,
          totalAmount,
          status
        ]
      });

      const orderId = Number(orderRes.lastInsertRowid);
      for (const item of items) {
        await tx.execute({
          sql: `INSERT INTO order_items (order_id, product_id, product_name, size, quantity, unit_price, line_total)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [
            orderId,
            item.productId,
            item.productName,
            item.size,
            item.quantity,
            item.unitPrice,
            item.lineTotal
          ]
        });
      }

      await tx.commit();
      return this.getByRef(orderRef);
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  },

  async getByRef(orderRef) {
    await initDb();
    const orderRes = await client.execute({
      sql: "SELECT * FROM orders WHERE order_ref = ?",
      args: [orderRef]
    });
    const row = orderRes.rows[0];
    if (!row) return null;

    const itemsRes = await client.execute({
      sql: "SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC",
      args: [row.id]
    });

    return {
      id: Number(row.id),
      orderRef: row.order_ref,
      customer: {
        firstName: row.customer_first_name,
        lastName: row.customer_last_name,
        phone: row.customer_phone,
        email: row.customer_email
      },
      paymentMethod: row.payment_method,
      totalAmount: Number(row.total_amount),
      status: row.status,
      createdAt: row.created_at,
      items: itemsRes.rows.map((i) => ({
        productId: i.product_id,
        productName: i.product_name,
        size: i.size,
        quantity: Number(i.quantity),
        unitPrice: Number(i.unit_price),
        lineTotal: Number(i.line_total)
      }))
    };
  },

  async getAll() {
    await initDb();
    const res = await client.execute("SELECT * FROM orders ORDER BY id DESC");
    return res.rows.map((row) => ({
      id: Number(row.id),
      orderRef: row.order_ref,
      customer: {
        firstName: row.customer_first_name,
        lastName: row.customer_last_name,
        phone: row.customer_phone,
        email: row.customer_email
      },
      paymentMethod: row.payment_method,
      totalAmount: Number(row.total_amount),
      status: row.status,
      createdAt: row.created_at
    }));
  },

  async updateStatus(orderRef, status) {
    await initDb();
    await client.execute({
      sql: "UPDATE orders SET status = ? WHERE order_ref = ?",
      args: [status, orderRef]
    });
    return this.getByRef(orderRef);
  },

  async remove(orderRef) {
    await initDb();
    const res = await client.execute({
      sql: "DELETE FROM orders WHERE order_ref = ?",
      args: [orderRef]
    });
    return res.rowsAffected > 0;
  }
};

module.exports = { productRepo, orderRepo };
