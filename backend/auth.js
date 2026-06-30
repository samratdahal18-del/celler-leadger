const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "cellar-ledger-dev-secret-change-me";

function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token. Please log in." });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload; // { id, name, username, role }
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session. Please log in again." });
  }
}

// restrict a route to certain roles, e.g. requireRole('admin')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Only ${roles.join(" or ")} can do this.` });
    }
    next();
  };
}

module.exports = { authRequired, requireRole, JWT_SECRET };
