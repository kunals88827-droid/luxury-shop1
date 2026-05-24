const express = require("express");
const nodemailer = require("nodemailer");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");

// 🔥 Neon PostgreSQL
const { Pool } = require("pg");

// Cloudinary
const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");

const app = express();
app.use(express.json());
app.use(cors({ origin: "*" }));

// uploads folder (optional)
if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
}
app.use("/uploads", express.static("uploads"));

// 🔥 CLOUDINARY CONFIG
cloudinary.config({
  cloud_name: "derjoghop",
  api_key: "134954314735198",
  api_secret: "xRLclRy0UveZrvN63g0JK0eZ6F8",
});

// 🔥 EMAIL SETUP
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "sonisingh991093@gmail.com",
    pass: "kaus zbur homa rngd"
  }
});

transporter.verify((error) => {
  if (error) console.log("❌ EMAIL ERROR:", error);
  else console.log("✅ EMAIL SERVER READY");
});

// 🔥 NEON DB CONNECTION
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// 🔥 CREATE TABLES (AUTO)
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT,
      price TEXT,
      image TEXT
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      name TEXT,
      phone TEXT,
      address TEXT,
      cart TEXT,
      total TEXT
    )
  `);

  console.log("✅ Database Ready");
}

initDB();

// 🔥 CLOUDINARY STORAGE
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "luxury_shop",
    allowed_formats: ["jpg", "png", "jpeg"],
  },
});

const upload = multer({ storage });

// ---------------- PRODUCTS ----------------

app.get("/products", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM products ORDER BY id DESC");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json(err.message);
  }
});

app.post("/add-product", upload.single("image"), async (req, res) => {
  try {
    const { name, price } = req.body;
    const image = req.file ? req.file.path : "";

    await pool.query(
      "INSERT INTO products (name, price, image) VALUES ($1,$2,$3)",
      [name, price, image]
    );

    res.json({ msg: "Added" });
  } catch (err) {
    res.status(500).json(err.message);
  }
});

app.delete("/delete-product/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM products WHERE id=$1", [req.params.id]);
    res.json({ msg: "Deleted" });
  } catch (err) {
    res.status(500).json(err.message);
  }
});

// ---------------- ORDERS ----------------

app.post("/place-order", async (req, res) => {
  try {
    const { name, phone, address, cart, total } = req.body;

    if (!name || !phone) return res.status(400).send("Missing data");

    let parsedCart = typeof cart === "string" ? JSON.parse(cart) : cart;

    await pool.query(
      "INSERT INTO orders (name, phone, address, cart, total) VALUES ($1,$2,$3,$4,$5)",
      [name, phone, address, JSON.stringify(parsedCart), total]
    );

    const mailOptions = {
      from: "sonisingh991093@gmail.com",
      to: "sonisingh991093@gmail.com",
      subject: "🔥 New Order Received",
      text: `
🛒 New Order

👤 Name: ${name}
📞 Phone: ${phone}
🏠 Address: ${address}

🧾 Items:
${parsedCart.map(i => `- ${i.name} (₹${i.price})`).join("\n")}

💰 Total: ₹${total}
      `
    };

    transporter.sendMail(mailOptions);

    res.send("OK");

  } catch (err) {
    console.log(err);
    res.status(500).send("Server Error");
  }
});

// ---------------- ORDERS GET ----------------

app.get("/orders", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM orders ORDER BY id DESC");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json(err.message);
  }
});

// ---------------- SERVER ----------------

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});