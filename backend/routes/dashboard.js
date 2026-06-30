const express = require("express");
const { data } = require("../db");
const { authRequired } = require("../auth");

const router = express.Router();

router.get("/summary", authRequired, (req, res) => {
  const todayStr = new Date().toDateString();
  const todaySales = data.sales.filter((s) => new Date(s.date).toDateString() === todayStr);

  const sum = (rows) => rows.reduce((a, s) => a + s.total, 0);
  const cashToday = sum(todaySales.filter((s) => s.payment === "cash"));
  const onlineToday = sum(todaySales.filter((s) => s.payment === "online"));
  const creditToday = sum(todaySales.filter((s) => s.payment === "credit"));
  const totalToday = cashToday + onlineToday + creditToday;

  const products = data.products;
  const lowStock = products.filter((p) => p.stock <= p.low_stock);
  const stockValue = products.reduce((a, p) => a + p.stock * p.price, 0);

  // recomputed fresh from each customer's current balance every time —
  // so as soon as a payment reduces a balance, this total drops immediately
  const customersWithCredit = data.customers
    .filter((c) => c.balance > 0)
    .sort((a, b) => b.balance - a.balance);
  const totalOutstanding = customersWithCredit.reduce((a, c) => a + c.balance, 0);

  res.json({
    totalToday, cashToday, onlineToday, creditToday,
    productCount: products.length, lowStock, stockValue,
    totalOutstanding, customersWithCredit,
  });
});

module.exports = router;
