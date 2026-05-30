const express = require("express");
const router  = express.Router();
const ctrl    = require("../controllers/comment.controller");
const { authenticate } = require("../middleware/error.middleware");

router.use(authenticate);

router.get("/:roomId",                            ctrl.getComments);
router.post("/:roomId",                           ctrl.createComment);
router.post("/:roomId/reply/:commentId",          ctrl.addReply);
router.patch("/:roomId/resolve/:commentId",       ctrl.resolveComment);

module.exports = router;
