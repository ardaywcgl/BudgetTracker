const express = require("express");
const auth = require("../middleware/auth");
const { asyncHandler } = require("../utils/errors");
const c = require("../controllers/wallet.controller");

const router = express.Router();
router.use(auth);
router.get("/", asyncHandler(c.getWallets));
router.post("/", asyncHandler(c.createWallet));
router.put("/:id", asyncHandler(c.updateWallet));
router.delete("/:id", asyncHandler(c.deleteWallet));

module.exports = router;
