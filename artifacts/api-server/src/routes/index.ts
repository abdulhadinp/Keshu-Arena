import { Router, type IRouter } from "express";
import adminRouter from "./admin";
import healthRouter from "./health";
import storageRouter from "./storage";
import tournamentsRouter from "./tournaments";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use(tournamentsRouter);
router.use(adminRouter);

export default router;
