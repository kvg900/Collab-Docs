const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/room.controller");
const { authenticate } = require("../middleware/error.middleware");

router.use(authenticate);

router.get("/", ctrl.getMyRooms);
router.post("/", ctrl.createRoom);
router.post("/join", ctrl.joinRoom);
router.get("/:roomId", ctrl.getRoom);
router.patch("/:roomId", ctrl.updateRoom);
router.delete("/:roomId", ctrl.archiveRoom);
router.post("/:roomId/access", ctrl.updateAccess);

module.exports = router;
