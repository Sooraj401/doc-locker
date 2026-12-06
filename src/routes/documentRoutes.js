const express = require("express");
const {
  uploadDocument,
  getDocuments,
  deleteDocument,
  updateDocument,
} = require("../controllers/documentController");
const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

router.use(protect);


router.get("/", getDocuments);
router.post("/", upload.single("file"), uploadDocument);
router.delete("/:id", deleteDocument);
router.patch("/:id", upload.single("file"), updateDocument);

module.exports = router;