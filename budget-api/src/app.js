// src/app.js
const express = require("express");
const cors = require("cors");

const { CORS_ORIGINS } = require("./config");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const authRoutes = require("./routes/auth.routes");
const categoryRoutes = require("./routes/category.routes");
const recordRoutes = require("./routes/record.routes");
const summaryRoutes = require("./routes/summary.routes");
const walletRoutes = require("./routes/wallet.routes");
const debtRoutes = require("./routes/debt.routes");

const app = express();

app.use(
  cors({
    origin(origin, cb) {
      // origin yoksa (curl, sunucu-sunucu) izin ver; aksi halde listede olmalı
      if (!origin || CORS_ORIGINS.includes(origin)) return cb(null, true);
      return cb(new Error("CORS: bu origin'e izin verilmiyor"));
    },
  })
);
app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => res.json({ message: "Budget API çalışıyor!" }));

app.use("/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/records", recordRoutes);
app.use("/api/summary", summaryRoutes);
app.use("/api/wallets", walletRoutes);
app.use("/api/debts", debtRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
