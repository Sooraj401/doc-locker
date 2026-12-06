require("dotenv").config();
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const documentRoutes = require("./routes/documentRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "DocLocker API" });
});

app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);

// Global Error Handler (including Multer errors)
app.use((err, req, res, next) => {
  console.error("Unhandled Error:", err);
  return res.status(err.status || 500).json({
    message: err.message || "Internal Server Error",
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});