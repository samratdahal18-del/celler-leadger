const express = require("express");
const { data, persist, nextId } = require("../db");
const { authRequired } = require("../auth");

const router = express.Router();

router.get("/", authRequired, (req, res) => {
  res.json([...data.customers].sort((a, b) => a.name.localeCompare(b.name)));
});

router.post("/", authRequired, (req, res) => {
  const { name, phone } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: "Customer name is required." });

  const customer = {
    id: nextId("customers"),
    name: name.trim(),
    phone: phone || "",
    balance: 0,
    created_at: new Date().toISOString(),
  };
  data.customers.push(customer);
  persist();
  res.status(201).json(customer);
});

// record a credit repayment -> reduces balance AND logs a sale row so dashboard totals stay in sync
router.post("/:id/payments", authRequired, (req, res) => {
  const { amount } = req.body;
  const customer = data.customers.find((c) => c.id === Number(req.params.id));
  if (!customer) return res.status(404).json({ error: "Customer not found." });
  if (!amount || Number(amount) <= 0) return res.status(400).json({ error: "Enter a valid amount." });

  const amt = Number(amount);
  customer.balance = Math.max(0, Number(customer.balance) - amt); // <-- this is what drives the dashboard's "credit outstanding"

  const sale = {
    id: nextId("sales"),
    date: new Date().toISOString(),
    subtotal: amt,
    discount_pct: 0,
    discount_amt: 0,
    total: amt,
    payment: "credit-repayment",
    customer_id: customer.id,
    served_by: req.user.id,
    items: [],
  };
  data.sales.push(sale);
  persist();

  res.json(customer);
});

router.delete("/:id", authRequired, (req, res) => {
  data.customers = data.customers.filter((c) => c.id !== Number(req.params.id));
  persist();
  res.json({ ok: true });
});

module.exports = router;
