const { client, initDb, getAuditLog, clearAuditLog } = require("../lib/db");

function translateMysqlToSqlite(raw) {
  const trimmed = raw.trim().replace(/;+\s*$/, "");

  if (/^SHOW\s+TABLES$/i.test(trimmed)) {
    return "SELECT name AS table_name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name";
  }

  const descMatch = trimmed.match(/^(?:DESCRIBE|DESC)\s+`?([a-zA-Z0-9_]+)`?$/i);
  if (descMatch) {
    return `PRAGMA table_info("${descMatch[1]}")`;
  }

  const showColsMatch = trimmed.match(/^SHOW\s+COLUMNS\s+FROM\s+`?([a-zA-Z0-9_]+)`?$/i);
  if (showColsMatch) {
    return `PRAGMA table_info("${showColsMatch[1]}")`;
  }

  return raw.trim();
}

module.exports = async function handler(req, res) {
  try {
    await initDb();

    if (req.method === "GET") {
      const tblRes = await client.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      );

      const tables = [];
      for (const row of tblRes.rows) {
        const name = String(row.name);
        const infoRes = await client.execute(`PRAGMA table_info("${name}")`);
        const dataRes = await client.execute(`SELECT * FROM "${name}"`);
        tables.push({
          name,
          columns: infoRes.rows.map((c) => ({
            name: String(c.name),
            type: String(c.type || ""),
            pk: Boolean(c.pk)
          })),
          rows: dataRes.rows
        });
      }

      return res.status(200).json({
        tables,
        audit: getAuditLog(),
        dbTarget: process.env.TURSO_DATABASE_URL ? "Turso (.env)" : "local.db (SQLite)"
      });
    }

    if (req.method === "POST") {
      const { query } = req.body || {};
      if (typeof query !== "string" || !query.trim()) {
        return res.status(400).json({ error: "Please enter a SQL query." });
      }

      const executedSql = translateMysqlToSqlite(query);
      const start = Date.now();
      const result = await client.execute(executedSql);
      const durationMs = Date.now() - start;

      return res.status(200).json({
        columns: result.columns || [],
        rows: result.rows || [],
        rowsAffected: result.rowsAffected ?? 0,
        lastInsertRowid: result.lastInsertRowid != null ? String(result.lastInsertRowid) : null,
        executedSql,
        durationMs
      });
    }

    if (req.method === "DELETE") {
      clearAuditLog();
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (err) {
    return res.status(400).json({ error: err.message || "SQL execution failed." });
  }
};
