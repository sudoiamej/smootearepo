const { orderRepo } = require("../../lib/db");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const orderRef = req.query && typeof req.query.id === "string" ? req.query.id.trim() : "";
  if (!orderRef) {
    return res.status(400).json({ error: "Order reference is required." });
  }

  try {
    const order = await orderRepo.getByRef(orderRef);
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }
    return res.status(200).json({ order });
  } catch (err) {
    console.error("GET /api/orders/[id] error:", err);
    return res.status(500).json({ error: "Failed to retrieve order." });
  }
};
