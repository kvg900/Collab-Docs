const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/file.controller");
const { authenticate } = require("../middleware/error.middleware");
const { upload } = require("../config/upload");

router.post("/:roomId/upload", authenticate, upload.single("file"), ctrl.uploadAndParse);

module.exports = router;
