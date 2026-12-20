const express = require("express");
const auth = require("../middleware/auth");
const { asyncHandler } = require("../utils/errors");
const c = require("../controllers/debt.controller");

const router = express.Router();
router.use(auth); // tüm borç route'ları oturum ister; sahiplik kontrolü controller'da (userId filtresi)

router.get("/", asyncHandler(c.getDebts));
router.post("/", asyncHandler(c.createDebt));
router.get("/:id", asyncHandler(c.getDebt));
router.delete("/:id", asyncHandler(c.deleteDebt));
router.post("/:id/payments", asyncHandler(c.addDebtPayment));
router.post("/:id/simulate", asyncHandler(c.simulateDebt));

module.exports = router;
