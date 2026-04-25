import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import jobsRouter from "./jobs";
import profileRouter from "./profile";
import coursesRouter from "./courses";
import resumeRouter from "./resume";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(jobsRouter);
router.use(profileRouter);
router.use(coursesRouter);
router.use(resumeRouter);
router.use(dashboardRouter);

export default router;
