import { Router, type IRouter } from "express";
import { ApplicationModel, EnrollmentModel, JobModel } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.get("/dashboard/summary", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const applications = await ApplicationModel.find({ userId })
    .sort({ appliedAt: -1 })
    .limit(5)
    .lean();

  const enrollments = await EnrollmentModel.find({ userId }).lean();

  let recentApplications: Array<{
    id: number;
    title: string;
    company: string;
    location: string;
    salary: string;
    type: string;
    skills: string[];
    description: string;
    postedAt: string;
  }> = [];

  if (applications.length > 0) {
    const jobIds = applications.map(a => a.jobId);
    const jobs = await JobModel.find({ id: { $in: jobIds } }).lean();

    recentApplications = jobs.map(j => ({
      ...j,
      postedAt: j.postedAt.toISOString(),
    }));
  }

  res.json({
    appliedJobsCount: applications.length,
    enrolledCoursesCount: enrollments.length,
    recentApplications,
  });
});

export default router;
