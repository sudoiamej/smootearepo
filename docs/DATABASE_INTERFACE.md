# Smootea Database Interface & Expected Data Model

This document defines the repository contract used by the Node.js backend (`lib/db.js`) so the SQL database implementation can be connected without changing any API endpoints.

---

## 1. Repository Interface (`lib/db.js`)

API routes import `{ productRepo, orderRepo }` from `lib/db.js`. Any SQL adapter must implement these async methods:

### `productRepo`
- `getAll({ includeUnavailable = false }): Promise<Product[]>`
  - Returns an array of products:
    ```ts
    {
      id: string,           // e.g. "mango-fruit"
      name: string,
      desc: string,
      cat: string,          // e.g. "classic" | "premium"
      img: string,          // e.g. "assets/images/products/mango-fruit.jpg"
      prices: { M: number, L: number },
      isAvailable: boolean,
      isBestSeller: boolean
    }
    ```
- `getById(id: string): Promise<Product | null>`
- `getCategories(): Promise<Array<{ id: string, name: string }>>`

### `orderRepo`
- `create(orderInput): Promise<Order>`
  - `orderInput`:
    ```ts
    {
      orderRef: string,
      customer: {
        firstName: string,
        lastName: string,
        phone: string,
        email: string
      },
      paymentMethod: "cash" | "gcash" | "card",
      totalAmount: number,
      status: string,       // "Pending" | "Confirmed" | "Preparing" | "Ready" | "Completed" | "Cancelled"
      items: Array<{
        productId: string,
        productName: string,
        size: "M" | "L",
        quantity: number,
        unitPrice: number,
        lineTotal: number
      }>
    }
    ```
  - Returns the saved `Order` including `id` and `createdAt` (ISO-8601 string).
- `getByRef(orderRef: string): Promise<Order | null>`

---

## 2. Expected Tables, Fields & Relationships

1. **`products`**
   - `id` (PK, text)
   - `name` (text, not null)
   - `description` (text, not null)
   - `category` (text, not null)
   - `price_m` (integer, not null) — *note: current `js/data.js` prices are provisional*
   - `price_l` (integer, not null)
   - `image_url` (text, not null)
   - `is_available` (boolean/integer, default true)
   - `is_best_seller` (boolean/integer, default false)
   - `created_at` (timestamp)

2. **`orders`**
   - `id` (PK, auto-increment integer)
   - `order_ref` (unique text, not null)
   - `customer_first_name` (text, not null)
   - `customer_last_name` (text)
   - `customer_phone` (text, not null)
   - `customer_email` (text)
   - `payment_method` (text, not null: `cash`, `gcash`, `card`)
   - `total_amount` (integer, not null)
   - `status` (text, not null, default `'Pending'`)
   - `created_at` (timestamp)

3. **`order_items`**
   - `id` (PK, auto-increment integer)
   - `order_id` (FK -> `orders.id`, on delete cascade)
   - `product_id` (FK -> `products.id`)
   - `product_name` (text, not null — snapshot at order time)
   - `size` (text, not null: `M` or `L`)
   - `quantity` (integer, not null)
   - `unit_price` (integer, not null — snapshot at order time)
   - `line_total` (integer, not null)
