import { useState } from "react";
import {
  useGetJobs,
  useApplyForJob,
  useGetAppliedJobs,
  getGetAppliedJobsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetJobsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, DollarSign, Briefcase, Clock, CheckCircle, X } from "lucide-react";

export default function Jobs() {
  const queryClient = useQueryClient();
  const [successJobTitle, setSuccessJobTitle] = useState<string | null>(null);
  const [applyingJobId, setApplyingJobId] = useState<number | null>(null);

  const { data: jobs, isLoading: jobsLoading } = useGetJobs({
    query: { queryKey: getGetJobsQueryKey() }
  });

  const { data: appliedIds } = useGetAppliedJobs({
    query: { queryKey: getGetAppliedJobsQueryKey() }
  });

  const applyMutation = useApplyForJob();

  const handleApply = (jobId: number, jobTitle: string) => {
    setApplyingJobId(jobId);
    applyMutation.mutate({ jobId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAppliedJobsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        setSuccessJobTitle(jobTitle);
        setApplyingJobId(null);
      },
      onError: () => {
        setApplyingJobId(null);
      }
    });
  };

  const isApplied = (jobId: number) => Array.isArray(appliedIds) && appliedIds.includes(jobId);

  if (jobsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4">
          {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-48" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Full-screen success popup */}
      {successJobTitle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          data-testid="overlay-apply-success"
        >
          <div className="bg-white rounded-2xl shadow-2xl p-10 mx-4 max-w-md w-full text-center animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="h-10 w-10 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Successfully Applied for Job 🥳</h2>
            <p className="text-slate-500 mb-6">Your application for <span className="font-semibold text-blue-700">{successJobTitle}</span> has been submitted.</p>
            <Button
              onClick={() => setSuccessJobTitle(null)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-8"
              data-testid="button-close-success"
            >
              Continue Browsing
            </Button>
          </div>
        </div>
      )}

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Find Jobs</h1>
        <p className="text-slate-500 mt-1">Browse {jobs?.length ?? 0} available opportunities</p>
      </div>

      <div className="grid gap-4">
        {jobs?.map((job) => {
          const applied = isApplied(job.id);
          return (
            <Card
              key={job.id}
              className="shadow-sm hover:shadow-md transition-all border-slate-100 hover:border-blue-200"
              data-testid={`card-job-${job.id}`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg text-slate-900">{job.title}</CardTitle>
                    <CardDescription className="text-blue-700 font-medium mt-0.5">{job.company}</CardDescription>
                  </div>
                  <Badge
                    variant="secondary"
                    className="bg-blue-50 text-blue-700 border-blue-100 shrink-0"
                  >
                    {job.type}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-4 text-sm text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    {job.location}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <DollarSign className="h-4 w-4 text-slate-400" />
                    {job.salary}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-slate-400" />
                    {new Date(job.postedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </span>
                </div>

                <p className="text-sm text-slate-600 line-clamp-2">{job.description}</p>

                <div className="flex flex-wrap gap-2">
                  {job.skills.map((skill) => (
                    <Badge
                      key={skill}
                      variant="outline"
                      className="text-xs bg-slate-50 border-slate-200 text-slate-600"
                      data-testid={`badge-skill-${skill}`}
                    >
                      {skill}
                    </Badge>
                  ))}
                </div>

                <div className="flex justify-end pt-1">
                  {applied ? (
                    <Badge className="bg-green-50 text-green-700 border-green-200 px-4 py-2 text-sm">
                      <CheckCircle className="h-4 w-4 mr-1.5" />
                      Applied
                    </Badge>
                  ) : (
                    <Button
                      onClick={() => handleApply(job.id, job.title)}
                      disabled={applyingJobId === job.id}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                      data-testid={`button-apply-${job.id}`}
                    >
                      <Briefcase className="h-4 w-4 mr-2" />
                      {applyingJobId === job.id ? "Applying..." : "Apply Now"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
