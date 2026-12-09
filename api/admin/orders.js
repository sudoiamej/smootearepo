const { orderRepo } = require("../../lib/db");

const STATUSES = new Set(["Pending", "Confirmed", "Preparing", "Ready", "Completed", "Cancelled"]);

module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    try {
      const orders = await orderRepo.getAll();
      return res.status(200).json({ orders });
    } catch (err) {
      console.error("GET /api/admin/orders error:", err);
      return res.status(500).json({ error: "Failed to load orders." });
    }
  }

  if (req.method === "PATCH") {
    const body = req.body || {};
    const orderRef = typeof body.orderRef === "string" ? body.orderRef.trim() : "";
    const status = typeof body.status === "string" ? body.status.trim() : "";
    if (!orderRef) return res.status(400).json({ error: "Order reference is required." });
    if (!STATUSES.has(status)) return res.status(400).json({ error: "Invalid order status." });

    try {
      const order = await orderRepo.updateStatus(orderRef, status);
      if (!order) return res.status(404).json({ error: "Order not found." });
      return res.status(200).json({ order });
    } catch (err) {
      console.error("PATCH /api/admin/orders error:", err);
      return res.status(500).json({ error: "Failed to update order." });
    }
  }

  if (req.method === "DELETE") {
    const body = req.body || {};
    if (body.clearAll === true) {
      try {
        await orderRepo.clearAll();
        return res.status(200).json({ ok: true });
      } catch (err) {
        console.error("DELETE /api/admin/orders clearAll error:", err);
        return res.status(500).json({ error: "Failed to clear orders." });
      }
    }
    const orderRef = typeof body.orderRef === "string" ? body.orderRef.trim() : "";
    if (!orderRef) return res.status(400).json({ error: "Order reference is required." });

    try {
      const deleted = await orderRepo.remove(orderRef);
      if (!deleted) return res.status(404).json({ error: "Order not found." });
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error("DELETE /api/admin/orders error:", err);
      return res.status(500).json({ error: "Failed to delete order." });
    }
  }

  res.setHeader("Allow", "GET, PATCH, DELETE");
  return res.status(405).json({ error: "Method not allowed." });
};
