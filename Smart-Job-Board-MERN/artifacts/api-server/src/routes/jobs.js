import { Router } from "express";
import { ApplicationModel, JobModel, nextId } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth.js";
import { GetJobParams, ApplyForJobParams } from "@workspace/api-zod";
const router = Router();
router.get("/jobs", async (_req, res) => {
    const jobs = await JobModel.find().sort({ postedAt: 1 }).lean();
    res.json(jobs.map(j => ({
        ...j,
        postedAt: j.postedAt.toISOString(),
    })));
});
router.get("/jobs/applied", requireAuth, async (req, res) => {
    const userId = req.session.userId;
    const apps = await ApplicationModel.find({ userId }).select({ jobId: 1, _id: 0 }).lean();
    res.json(apps.map(a => a.jobId));
});
router.get("/jobs/:jobId", async (req, res) => {
    if (req.params.jobId === "applied") {
        res.status(404).json({ error: "Not found" });
        return;
    }
    const params = GetJobParams.safeParse(req.params);
    if (!params.success) {
        res.status(400).json({ error: params.error.message });
        return;
    }
    const job = await JobModel.findOne({ id: params.data.jobId }).lean();
    if (!job) {
        res.status(404).json({ error: "Job not found" });
        return;
    }
    res.json({ ...job, postedAt: job.postedAt.toISOString() });
});
router.post("/jobs/:jobId/apply", requireAuth, async (req, res) => {
    const params = ApplyForJobParams.safeParse(req.params);
    if (!params.success) {
        res.status(400).json({ error: params.error.message });
        return;
    }
    const userId = req.session.userId;
    const jobId = params.data.jobId;
    try {
        await ApplicationModel.create({ id: await nextId("applications"), userId, jobId });
    }
    catch {
        res.status(400).json({ error: "Already applied for this job" });
        return;
    }
    res.json({ message: "Application submitted successfully" });
});
export default router;
