import { getGetDashboardSummaryQueryKey, getGetMeQueryKey, useGetMe, useGetDashboardSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Briefcase, BookOpen, MapPin, DollarSign, Clock } from "lucide-react";

export default function Dashboard() {
  const { data: user, isLoading: userLoading } = useGetMe({
    query: { queryKey: getGetMeQueryKey(), retry: false },
  });
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() }
  });

  const isLoading = userLoading || summaryLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-32" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900" data-testid="text-page-title">Dashboard</h1>
        <p className="text-slate-500 mt-1">Welcome back, here's your activity overview</p>
      </div>

      {/* User Profile Card */}
      <Card className="bg-gradient-to-br from-blue-600 to-blue-700 border-0 text-white shadow-lg">
        <CardContent className="pt-6 pb-6">
          <div className="flex items-center gap-5">
            <Avatar className="h-20 w-20 border-4 border-white/30 shadow-xl">
              <AvatarImage src={user?.profileImage || undefined} />
              <AvatarFallback className="bg-blue-500 text-white text-2xl font-bold">
                {user?.name?.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-2xl font-bold" data-testid="text-user-name">{user?.name}</h2>
              <p className="text-blue-100 text-sm mt-1">{user?.email}</p>
              <Badge className="mt-2 bg-white/20 text-white border-white/30 hover:bg-white/30">Active Member</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-blue-100 shadow-sm hover:shadow-md transition-shadow" data-testid="card-applied-jobs">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Jobs Applied</p>
                <p className="text-3xl font-bold text-slate-900 mt-1" data-testid="text-applied-count">
                  {summary?.appliedJobsCount ?? 0}
                </p>
                <p className="text-xs text-slate-400 mt-1">Total applications</p>
              </div>
              <div className="h-14 w-14 bg-blue-50 rounded-xl flex items-center justify-center">
                <Briefcase className="h-7 w-7 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-blue-100 shadow-sm hover:shadow-md transition-shadow" data-testid="card-enrolled-courses">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Courses Enrolled</p>
                <p className="text-3xl font-bold text-slate-900 mt-1" data-testid="text-enrolled-count">
                  {summary?.enrolledCoursesCount ?? 0}
                </p>
                <p className="text-xs text-slate-400 mt-1">Active enrollments</p>
              </div>
              <div className="h-14 w-14 bg-blue-50 rounded-xl flex items-center justify-center">
                <BookOpen className="h-7 w-7 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Applications */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Recent Applications</CardTitle>
          <CardDescription>Your most recent job applications</CardDescription>
        </CardHeader>
        <CardContent>
          {!summary?.recentApplications || summary.recentApplications.length === 0 ? (
            <div className="text-center py-10 text-slate-400">
              <Briefcase className="h-12 w-12 mx-auto mb-3 opacity-40" />
              <p className="text-sm font-medium">No applications yet</p>
              <p className="text-xs mt-1">Apply for jobs to see them here</p>
            </div>
          ) : (
            <div className="space-y-3">
              {summary.recentApplications.map((job) => (
                <div
                  key={job.id}
                  className="flex items-start gap-4 p-4 rounded-lg bg-slate-50 hover:bg-blue-50 transition-colors border border-slate-100"
                  data-testid={`card-recent-job-${job.id}`}
                >
                  <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center shrink-0">
                    <Briefcase className="h-5 w-5 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{job.title}</p>
                    <p className="text-sm text-slate-500">{job.company}</p>
                    <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-400">
                      <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{job.location}</span>
                      <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" />{job.salary}</span>
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{job.type}</span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="bg-green-50 text-green-700 border-green-100 shrink-0">Applied</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
