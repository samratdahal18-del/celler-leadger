const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { data, persist, nextId } = require("../db");
const { authRequired, requireRole, JWT_SECRET } = require("../auth");

const router = express.Router();

router.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: "Username and password are required." });

  const user = data.users.find((u) => u.username === username);
  if (!user) return res.status(401).json({ error: "Incorrect username or password." });

  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: "Incorrect username or password." });

  const payload = { id: user.id, name: user.name, username: user.username, role: user.role };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "12h" });
  res.json({ token, user: payload });
});

router.get("/me", authRequired, (req, res) => {
  res.json({ user: req.user });
});

router.get("/users", authRequired, requireRole("admin"), (req, res) => {
  res.json(data.users.map(({ password_hash, ...rest }) => rest));
});

router.post("/users", authRequired, requireRole("admin"), (req, res) => {
  const { name, username, password, role } = req.body;
  if (!name || !username || !password) return res.status(400).json({ error: "Name, username and password are required." });
  if (!["admin", "staff"].includes(role)) return res.status(400).json({ error: "Role must be 'admin' or 'staff'." });

  if (data.users.find((u) => u.username === username)) {
    return res.status(409).json({ error: "That username is already taken." });
  }

  const user = {
    id: nextId("users"),
    name,
    username,
    password_hash: bcrypt.hashSync(password, 10),
    role,
    created_at: new Date().toISOString(),
  };
  data.users.push(user);
  persist();

  const { password_hash, ...safe } = user;
  res.status(201).json(safe);
});

router.delete("/users/:id", authRequired, requireRole("admin"), (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ error: "You can't delete your own account while logged in." });
  data.users = data.users.filter((u) => u.id !== id);
  persist();
  res.json({ ok: true });
});

module.exports = router;
