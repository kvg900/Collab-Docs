// routes/document.routes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/document.controller");
const { authenticate } = require("../middleware/error.middleware");

router.use(authenticate);

router.get("/:roomId", ctrl.getDocument);
router.put("/:roomId/content", ctrl.saveContent);
router.get("/:roomId/export/:format", ctrl.exportDocument);

module.exports = router;
