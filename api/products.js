const { productRepo } = require("../lib/db");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const products = await productRepo.getAll();
    const bestSellers = products.filter((p) => p.isBestSeller).map((p) => p.id);
    return res.status(200).json({
      products,
      bestSellers,
      provisionalPricing: true
    });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return res.status(500).json({ error: "Failed to load products." });
  }
};
