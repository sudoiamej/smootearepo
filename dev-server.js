const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml"
};

const apiRoutes = {
  "/api/products": require("./api/products"),
  "/api/categories": require("./api/categories"),
  "/api/orders": require("./api/orders"),
  "/api/admin/login": require("./api/admin/login"),
  "/api/admin/products": require("./api/admin/products"),
  "/api/admin/orders": require("./api/admin/orders"),
  "/api/sql": require("./api/sql")
};
const orderById = require("./api/orders/[id]");

function enhanceRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    if (!res.getHeader("Content-Type")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
    }
    res.end(JSON.stringify(data));
    return res;
  };
  return res;
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      if (!raw) return resolve(undefined);
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(null);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath.startsWith("/api/")) {
    enhanceRes(res);
    req.body = await readJsonBody(req);

    if (apiRoutes[urlPath]) {
      return apiRoutes[urlPath](req, res);
    }
    if (urlPath.startsWith("/api/orders/")) {
      req.query = { id: decodeURIComponent(urlPath.slice("/api/orders/".length)) };
      return orderById(req, res);
    }
    return res.status(404).json({ error: "API route not found." });
  }

  const relPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = path.normalize(path.join(ROOT, relPath));

  if (!filePath.startsWith(ROOT)) {
    res.statusCode = 403;
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.statusCode = err.code === "ENOENT" ? 404 : 500;
      return res.end(err.code === "ENOENT" ? "Not Found" : "Server Error");
    }
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`Smootea local dev server running at http://localhost:${PORT}`);
});
