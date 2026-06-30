const express = require("express");
const { data, persist, nextId } = require("../db");
const { authRequired } = require("../auth");

const router = express.Router();

router.get("/", authRequired, (req, res) => {
  res.json([...data.sales].sort((a, b) => new Date(b.date) - new Date(a.date)));
});

// create a sale: auto-calculates totals from each product's current rate,
// deducts stock, and (for credit sales) ADDS to the customer's balance
router.post("/", authRequired, (req, res) => {
  const { items, discountPct = 0, payment, customerId, newCustomerName } = req.body;
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: "Add at least one item to the cart." });
  if (!["cash", "online", "credit"].includes(payment)) return res.status(400).json({ error: "Invalid payment method." });

  const lines = [];
  let subtotal = 0;

  for (const it of items) {
    const product = data.products.find((p) => p.id === Number(it.productId));
    if (!product) return res.status(400).json({ error: `Product ${it.productId} not found.` });
    if (!it.qty || it.qty <= 0) return res.status(400).json({ error: "Quantity must be greater than zero." });
    if (product.stock < it.qty) return res.status(400).json({ error: `Not enough stock for ${product.name}. Only ${product.stock} left.` });

    const lineTotal = product.price * it.qty; // auto-calculate using the rate currently set on the product
    subtotal += lineTotal;
    lines.push({ product, qty: it.qty, lineTotal });
  }

  const discountAmt = (subtotal * Number(discountPct || 0)) / 100;
  const total = Math.max(0, subtotal - discountAmt);

  let customer = null;
  if (payment === "credit") {
    if (customerId) {
      customer = data.customers.find((c) => c.id === Number(customerId));
    } else if (newCustomerName && newCustomerName.trim()) {
      customer = { id: nextId("customers"), name: newCustomerName.trim(), phone: "", balance: 0, created_at: new Date().toISOString() };
      data.customers.push(customer);
    }
    if (!customer) return res.status(400).json({ error: "A customer is required for credit sales." });
    customer.balance = Number(customer.balance) + total; // <-- credit goes UP here
  }

  for (const l of lines) {
    l.product.stock = Math.max(0, l.product.stock - l.qty);
    l.product.updated_at = new Date().toISOString();
  }

  const sale = {
    id: nextId("sales"),
    date: new Date().toISOString(),
    subtotal,
    discount_pct: Number(discountPct || 0),
    discount_amt: discountAmt,
    total,
    payment,
    customer_id: customer ? customer.id : null,
    served_by: req.user.id,
    items: lines.map((l) => ({
      product_id: l.product.id, name: l.product.name, qty: l.qty, price: l.product.price, line_total: l.lineTotal,
    })),
  };
  data.sales.push(sale);
  persist();

  res.status(201).json(sale);
});

module.exports = router;
