const express = require("express");
const { data, persist, nextId } = require("../db");
const { authRequired, requireRole } = require("../auth");

const router = express.Router();

router.get("/", authRequired, (req, res) => {
  res.json([...data.products].sort((a, b) => a.name.localeCompare(b.name)));
});

// any logged-in user can ADD a new product
router.post("/", authRequired, (req, res) => {
  const { name, category, unit, price, stock, low_stock } = req.body;
  if (!name || !category || price === undefined) {
    return res.status(400).json({ error: "Name, category and price are required." });
  }
  if (!["wine", "beer", "spirit"].includes(category)) {
    return res.status(400).json({ error: "Category must be wine, beer or spirit." });
  }

  const product = {
    id: nextId("products"),
    name,
    category,
    unit: unit || "bottle",
    price: Number(price),
    stock: Number(stock) || 0,
    low_stock: Number(low_stock) || 5,
    created_by: req.user.id,
    updated_at: new Date().toISOString(),
  };
  data.products.push(product);
  data.priceHistory.push({
    id: nextId("priceHistory"),
    product_id: product.id,
    old_price: null,
    new_price: product.price,
    changed_by: req.user.id,
    changed_by_name: req.user.name,
    changed_at: new Date().toISOString(),
  });
  persist();
  res.status(201).json(product);
});

// ADMIN ONLY: fix / change a product's rate
router.put("/:id/rate", authRequired, requireRole("admin"), (req, res) => {
  const { price } = req.body;
  if (price === undefined || Number(price) < 0) return res.status(400).json({ error: "A valid price is required." });

  const product = data.products.find((p) => p.id === Number(req.params.id));
  if (!product) return res.status(404).json({ error: "Product not found." });

  const oldPrice = product.price;
  product.price = Number(price);
  product.updated_at = new Date().toISOString();

  data.priceHistory.push({
    id: nextId("priceHistory"),
    product_id: product.id,
    old_price: oldPrice,
    new_price: product.price,
    changed_by: req.user.id,
    changed_by_name: req.user.name,
    changed_at: new Date().toISOString(),
  });
  persist();
  res.json(product);
});

// any logged-in user: edit name/category/unit/low_stock — NOT price
router.put("/:id", authRequired, (req, res) => {
  const product = data.products.find((p) => p.id === Number(req.params.id));
  if (!product) return res.status(404).json({ error: "Product not found." });

  const { name, category, unit, low_stock } = req.body;
  if (name !== undefined) product.name = name;
  if (category !== undefined) product.category = category;
  if (unit !== undefined) product.unit = unit;
  if (low_stock !== undefined) product.low_stock = Number(low_stock);
  product.updated_at = new Date().toISOString();
  persist();
  res.json(product);
});

// any logged-in user: adjust stock (restock / correction)
router.put("/:id/stock", authRequired, (req, res) => {
  const { delta, setTo } = req.body;
  const product = data.products.find((p) => p.id === Number(req.params.id));
  if (!product) return res.status(404).json({ error: "Product not found." });

  product.stock = setTo !== undefined ? Math.max(0, Number(setTo)) : Math.max(0, product.stock + Number(delta || 0));
  product.updated_at = new Date().toISOString();
  persist();
  res.json(product);
});

router.get("/:id/price-history", authRequired, (req, res) => {
  const rows = data.priceHistory
    .filter((h) => h.product_id === Number(req.params.id))
    .sort((a, b) => new Date(b.changed_at) - new Date(a.changed_at));
  res.json(rows);
});

router.delete("/:id", authRequired, requireRole("admin"), (req, res) => {
  data.products = data.products.filter((p) => p.id !== Number(req.params.id));
  persist();
  res.json({ ok: true });
});

module.exports = router;
