// Lightweight pure-JS JSON file datastore — no native compilation required.
// Good enough for a single small shop's data volume; swap for Postgres/MySQL later if needed.
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");

const DATA_FILE = path.join(__dirname, "data.json");

function defaultData() {
  return {
    nextId: { users: 1, products: 1, customers: 1, sales: 1, priceHistory: 1 },
    users: [],
    products: [],
    customers: [],
    sales: [],
    priceHistory: [],
  };
}

function load() {
  if (!fs.existsSync(DATA_FILE)) {
    const fresh = defaultData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(fresh, null, 2));
    return fresh;
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

const data = load();

function persist() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function nextId(collection) {
  const id = data.nextId[collection]++;
  persist();
  return id;
}

// ---- seed default admin on first run ----
if (data.users.length === 0) {
  const hash = bcrypt.hashSync("samrat1718", 10);
  data.users.push({
    id: nextId("users"),
    name: "Shop Owner",
    username: "samrat",
    password_hash: hash,
    role: "admin",
    created_at: new Date().toISOString(),
  });
  persist();
  console.log("Seeded default admin -> username: samrat / password: samrat1718");
}

module.exports = { data, persist, nextId };
