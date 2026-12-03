const { productRepo } = require("../../lib/db");

module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    try {
      const products = await productRepo.getAll({ includeUnavailable: true });
      return res.status(200).json({ products });
    } catch (err) {
      console.error("GET /api/admin/products error:", err);
      return res.status(500).json({ error: "Failed to load products." });
    }
  }

  if (req.method === "PATCH") {
    const body = req.body || {};
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) return res.status(400).json({ error: "Product ID is required." });

    const existing = await productRepo.getById(id);
    if (!existing) return res.status(404).json({ error: "Product not found." });

    const updates = {};
    if (body.priceM !== undefined) {
      const m = Number(body.priceM);
      if (!Number.isInteger(m) || m < 1 || m > 9999) {
        return res.status(400).json({ error: "Medium price must be a whole number from 1 to 9999." });
      }
      updates.priceM = m;
    }
    if (body.priceL !== undefined) {
      const l = Number(body.priceL);
      if (!Number.isInteger(l) || l < 1 || l > 9999) {
        return res.status(400).json({ error: "Large price must be a whole number from 1 to 9999." });
      }
      updates.priceL = l;
    }
    if (typeof body.isAvailable === "boolean") {
      updates.isAvailable = body.isAvailable;
    }

    try {
      const product = await productRepo.update(id, updates);
      return res.status(200).json({ product });
    } catch (err) {
      console.error("PATCH /api/admin/products error:", err);
      return res.status(500).json({ error: "Failed to update product." });
    }
  }

  res.setHeader("Allow", "GET, PATCH");
  return res.status(405).json({ error: "Method not allowed." });
};
