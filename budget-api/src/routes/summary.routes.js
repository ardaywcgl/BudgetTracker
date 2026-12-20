const express = require("express");
const auth = require("../middleware/auth");
const { asyncHandler } = require("../utils/errors");
const c = require("../controllers/summary.controller");

const router = express.Router();
router.get("/monthly", auth, asyncHandler(c.monthly));

module.exports = router;
