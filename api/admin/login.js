const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASS = process.env.ADMIN_PASS || "smooteas123";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const body = req.body || {};
  const user = typeof body.user === "string" ? body.user.trim() : "";
  const pass = typeof body.pass === "string" ? body.pass : "";

  if (user === ADMIN_USER && pass === ADMIN_PASS) {
    return res.status(200).json({ ok: true, user });
  }
  return res.status(401).json({ error: "Incorrect username or password." });
};
