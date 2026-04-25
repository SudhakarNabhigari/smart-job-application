import { useState, useMemo } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useGetCourses,
  useEnrollCourse,
  useGetEnrolledCourses,
  getGetEnrolledCoursesQueryKey,
  getGetCoursesQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { CheckCircle, BookOpen, ExternalLink, Clock, Award, AlertCircle, X } from "lucide-react";

const enrollSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email required"),
  phone: z.string().min(7, "Phone number required"),
});

function getStoredMissingSkills(): string[] {
  try {
    const raw = localStorage.getItem("resumeMissingSkills");
    if (!raw) return [];
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

export default function Courses() {
  const queryClient = useQueryClient();
  const [selectedCourse, setSelectedCourse] = useState<{ id: number; title: string } | null>(null);
  const [enrollSuccess, setEnrollSuccess] = useState(false);
  const [missingSkills] = useState<string[]>(getStoredMissingSkills);
  const [showAll, setShowAll] = useState(false);

  const { data: courses, isLoading } = useGetCourses({
    query: { queryKey: getGetCoursesQueryKey() }
  });

  const { data: enrolledIds } = useGetEnrolledCourses({
    query: { queryKey: getGetEnrolledCoursesQueryKey() }
  });

  const enrollMutation = useEnrollCourse();

  const form = useForm<z.infer<typeof enrollSchema>>({
    resolver: zodResolver(enrollSchema),
    defaultValues: { name: "", email: "", phone: "" },
  });

  const isEnrolled = (courseId: number) => Array.isArray(enrolledIds) && enrolledIds.includes(courseId);

  const isFiltered = missingSkills.length > 0 && !showAll;

  const displayedCourses = useMemo(() => {
    if (!courses) return [];
    if (!isFiltered) return courses;
    return courses.filter((c) =>
      missingSkills.some(
        (s) => c.skill.toLowerCase() === s.toLowerCase() ||
               c.skill.toLowerCase().includes(s.toLowerCase()) ||
               s.toLowerCase().includes(c.skill.toLowerCase())
      )
    );
  }, [courses, missingSkills, isFiltered]);

  const handleEnroll = (values: z.infer<typeof enrollSchema>) => {
    if (!selectedCourse) return;
    enrollMutation.mutate(
      { courseId: selectedCourse.id, data: values },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetEnrolledCoursesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          setEnrollSuccess(true);
          form.reset();
        },
      }
    );
  };

  const closeModal = () => {
    setSelectedCourse(null);
    setEnrollSuccess(false);
    form.reset();
  };

  const levelColor = (level: string) => {
    if (level === "Beginner") return "bg-green-50 text-green-700 border-green-100";
    if (level === "Intermediate") return "bg-yellow-50 text-yellow-700 border-yellow-100";
    return "bg-red-50 text-red-700 border-red-100";
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-48" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Skill Courses</h1>
        <p className="text-slate-500 mt-1">Enhance your skills with curated courses from top providers</p>
      </div>

      {/* Missing skills filter banner */}
      {isFiltered && (
        <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
          <AlertCircle className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-blue-800">Showing courses for your missing skills</p>
            <p className="text-xs text-blue-600 mt-0.5">
              Based on your resume analysis: {missingSkills.slice(0, 5).join(", ")}{missingSkills.length > 5 ? ` +${missingSkills.length - 5} more` : ""}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {missingSkills.map((s) => (
                <Badge key={s} className="bg-blue-100 text-blue-700 border-blue-200 text-xs">{s}</Badge>
              ))}
            </div>
          </div>
          <button
            onClick={() => setShowAll(true)}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium shrink-0 mt-0.5"
          >
            <X className="h-3.5 w-3.5" />
            Show all
          </button>
        </div>
      )}

      {isFiltered && displayedCourses.length === 0 && (
        <div className="text-center py-12 text-slate-400">
          <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium text-slate-500">No courses found for your missing skills</p>
          <p className="text-sm mt-1">Try browsing all courses below</p>
          <Button variant="outline" className="mt-4" onClick={() => setShowAll(true)}>
            Show All Courses
          </Button>
        </div>
      )}

      {/* Enrollment Modal */}
      <Dialog open={!!selectedCourse} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {enrollSuccess ? "Enrollment Successful!" : `Enroll in Course`}
            </DialogTitle>
            <DialogDescription>
              {enrollSuccess
                ? `You are now enrolled in "${selectedCourse?.title}".`
                : `Complete your enrollment for "${selectedCourse?.title}"`}
            </DialogDescription>
          </DialogHeader>

          {enrollSuccess ? (
            <div className="text-center py-6">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <p className="text-slate-600 mb-4">Good luck with your learning journey!</p>
              <Button onClick={closeModal} className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="button-close-enroll">
                Done
              </Button>
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleEnroll)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Your full name" {...field} data-testid="input-enroll-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input placeholder="your@email.com" type="email" {...field} data-testid="input-enroll-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input placeholder="+1 555 000 0000" {...field} data-testid="input-enroll-phone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeModal}
                    className="flex-1"
                    data-testid="button-cancel-enroll"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                    disabled={enrollMutation.isPending}
                    data-testid="button-submit-enroll"
                  >
                    {enrollMutation.isPending ? "Enrolling..." : "Confirm Enrollment"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </DialogContent>
      </Dialog>

      <div className="grid gap-4">
        {displayedCourses.map((course) => {
          const enrolled = isEnrolled(course.id);
          return (
            <Card
              key={course.id}
              className="shadow-sm hover:shadow-md transition-all border-slate-100 hover:border-blue-200"
              data-testid={`card-course-${course.id}`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 bg-blue-50 rounded-lg flex items-center justify-center shrink-0">
                      <BookOpen className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <CardTitle className="text-base text-slate-900">{course.title}</CardTitle>
                      <CardDescription className="text-blue-700 font-medium">{course.provider}</CardDescription>
                    </div>
                  </div>
                  <Badge className={`shrink-0 ${levelColor(course.level)}`}>{course.level}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-600">{course.description}</p>
                <div className="flex flex-wrap gap-3 text-sm text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-slate-400" />
                    {course.duration}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-slate-400" />
                    <Badge variant="outline" className="text-xs bg-slate-50 border-slate-200 text-slate-600">
                      {course.skill}
                    </Badge>
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <a
                    href={course.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                    data-testid={`link-course-${course.id}`}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    View Course
                  </a>

                  {enrolled ? (
                    <Badge className="bg-green-50 text-green-700 border-green-200 px-4 py-2 text-sm">
                      <CheckCircle className="h-4 w-4 mr-1.5" />
                      Enrolled
                    </Badge>
                  ) : (
                    <Button
                      onClick={() => setSelectedCourse({ id: course.id, title: course.title })}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                      data-testid={`button-enroll-${course.id}`}
                    >
                      Enroll Now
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
