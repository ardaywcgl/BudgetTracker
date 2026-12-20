const express = require("express");
const { asyncHandler } = require("../utils/errors");
const c = require("../controllers/auth.controller");

const router = express.Router();
router.post("/register", asyncHandler(c.register));
router.post("/login", asyncHandler(c.login));

module.exports = router;
