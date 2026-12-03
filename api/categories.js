const { productRepo } = require("../lib/db");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const categories = await productRepo.getCategories();
    return res.status(200).json({ categories });
  } catch (err) {
    console.error("GET /api/categories error:", err);
    return res.status(500).json({ error: "Failed to load categories." });
  }
};
