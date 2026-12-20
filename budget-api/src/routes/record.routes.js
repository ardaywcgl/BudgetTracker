const express = require("express");
const auth = require("../middleware/auth");
const { asyncHandler } = require("../utils/errors");
const c = require("../controllers/record.controller");

const router = express.Router();
router.use(auth);
router.get("/", asyncHandler(c.getAll));
router.get("/:id", asyncHandler(c.getOne));
router.post("/", asyncHandler(c.create));
router.put("/:id", asyncHandler(c.update));
router.delete("/:id", asyncHandler(c.remove));

module.exports = router;
