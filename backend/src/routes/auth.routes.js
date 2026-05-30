// routes/auth.routes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/auth.controller");
const { authenticate } = require("../middleware/error.middleware");

router.post("/register", ctrl.registerValidation, ctrl.register);
router.post("/login", ctrl.loginValidation, ctrl.login);
router.post("/refresh", ctrl.refresh);
router.post("/logout", authenticate, ctrl.logout);
router.get("/me", authenticate, ctrl.getMe);

module.exports = router;
