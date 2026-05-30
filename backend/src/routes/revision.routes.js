const express = require("express");
const router  = express.Router();
const ctrl    = require("../controllers/revision.controller");
const { authenticate } = require("../middleware/error.middleware");

router.use(authenticate);

router.get("/:roomId",                         ctrl.getRevisions);
router.post("/:roomId",                        ctrl.createManualRevision);
router.get("/:roomId/revision/:revisionId",    ctrl.getRevision);
router.post("/:roomId/revert/:revisionId",     ctrl.revertRevision);

module.exports = router;
