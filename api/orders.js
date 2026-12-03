const { productRepo, orderRepo } = require("../lib/db");
const { generateOrderRef, validateOrderPayload } = require("../lib/validation");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const parsed = validateOrderPayload(req.body);
  if (!parsed.ok) {
    return res.status(400).json({ error: parsed.errors[0], errors: parsed.errors });
  }

  try {
    const { customer, paymentMethod, items } = parsed.data;
    const resolvedItems = [];
    let totalAmount = 0;

    for (const item of items) {
      const product = await productRepo.getById(item.id);
      if (!product) {
        return res.status(400).json({ error: `Unknown product: ${item.id}` });
      }
      if (!product.isAvailable) {
        return res.status(400).json({ error: `${product.name} is currently unavailable.` });
      }
      const unitPrice = product.prices && product.prices[item.size];
      if (typeof unitPrice !== "number" || unitPrice <= 0) {
        return res.status(400).json({ error: `Size ${item.size} is not available for ${product.name}.` });
      }

      const lineTotal = unitPrice * item.qty;
      totalAmount += lineTotal;
      resolvedItems.push({
        productId: product.id,
        productName: product.name,
        size: item.size,
        quantity: item.qty,
        unitPrice,
        lineTotal
      });
    }

    const orderRef = generateOrderRef();
    const savedOrder = await orderRepo.create({
      orderRef,
      customer,
      paymentMethod,
      totalAmount,
      status: "Pending",
      items: resolvedItems
    });

    return res.status(201).json({ order: savedOrder });
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return res.status(500).json({ error: "Failed to place order. Please try again." });
  }
};
