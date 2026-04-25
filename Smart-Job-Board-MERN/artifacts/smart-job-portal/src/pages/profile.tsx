import { useEffect, useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useGetProfile,
  useUpdateProfile,
  getGetProfileQueryKey,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Github, Linkedin, Phone, MapPin, Image, X } from "lucide-react";

const profileSchema = z.object({
  mobile: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  linkedinUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  githubUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  profileImage: z.string().url("Must be a valid URL").optional().or(z.literal("")),
});

export default function Profile() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: profile, isLoading } = useGetProfile({
    query: { queryKey: getGetProfileQueryKey() }
  });

  const updateProfile = useUpdateProfile();

  const [skillInputValue, setSkillInputValue] = useState("");

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      mobile: "",
      address: "",
      linkedinUrl: "",
      githubUrl: "",
      profileImage: "",
    },
  });

  useEffect(() => {
    if (profile) {
      form.reset({
        mobile: profile.mobile ?? "",
        address: profile.address ?? "",
        linkedinUrl: profile.linkedinUrl ?? "",
        githubUrl: profile.githubUrl ?? "",
        profileImage: profile.profileImage ?? "",
      });
    }
  }, [profile, form]);

  const currentSkills = profile?.skills ?? [];

  const addSkill = () => {
    const skill = skillInputValue.trim();
    if (!skill) return;
    if (currentSkills.includes(skill)) return;
    updateProfile.mutate(
      { data: { skills: [...currentSkills, skill] } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
          setSkillInputValue("");
        },
      }
    );
  };

  const removeSkill = (skill: string) => {
    updateProfile.mutate(
      { data: { skills: currentSkills.filter(s => s !== skill) } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        },
      }
    );
  };

  const onSubmit = (values: z.infer<typeof profileSchema>) => {
    updateProfile.mutate(
      {
        data: {
          mobile: values.mobile || null,
          address: values.address || null,
          linkedinUrl: values.linkedinUrl || null,
          githubUrl: values.githubUrl || null,
          profileImage: values.profileImage || null,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          toast({ title: "Profile updated successfully" });
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const profileImageUrl = form.watch("profileImage") || profile?.profileImage;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Profile</h1>
        <p className="text-slate-500 mt-1">Manage your personal and professional details</p>
      </div>

      {/* Profile Preview */}
      <Card className="shadow-sm border-blue-100">
        <CardContent className="pt-6">
          <div className="flex items-center gap-5">
            <Avatar className="h-20 w-20 border-4 border-blue-100 shadow">
              <AvatarImage src={profileImageUrl || undefined} />
              <AvatarFallback className="bg-blue-600 text-white text-2xl font-bold">
                {profile?.userId?.toString().charAt(0) ?? "U"}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-2">
              {profile?.mobile && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Phone className="h-4 w-4 text-blue-500" />
                  <span data-testid="text-mobile">{profile.mobile}</span>
                </div>
              )}
              {profile?.address && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 text-blue-500" />
                  <span data-testid="text-address">{profile.address}</span>
                </div>
              )}
              {profile?.linkedinUrl && (
                <div className="flex items-center gap-2 text-sm">
                  <Linkedin className="h-4 w-4 text-blue-600" />
                  <a
                    href={profile.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 hover:underline"
                    data-testid="link-linkedin"
                  >
                    LinkedIn Profile
                  </a>
                </div>
              )}
              {profile?.githubUrl && (
                <div className="flex items-center gap-2 text-sm">
                  <Github className="h-4 w-4 text-slate-700" />
                  <a
                    href={profile.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-slate-700 hover:underline"
                    data-testid="link-github"
                  >
                    GitHub Profile
                  </a>
                </div>
              )}
            </div>
          </div>

          {currentSkills.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium text-slate-500 mb-2">Skills</p>
              <div className="flex flex-wrap gap-2">
                {currentSkills.map((skill) => (
                  <Badge
                    key={skill}
                    variant="secondary"
                    className="bg-blue-50 text-blue-700 border-blue-100 flex items-center gap-1"
                    data-testid={`badge-profile-skill-${skill}`}
                  >
                    {skill}
                    <button
                      onClick={() => removeSkill(skill)}
                      className="ml-1 hover:text-red-500"
                      data-testid={`button-remove-skill-${skill}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Form */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>Edit Profile</CardTitle>
          <CardDescription>Update your personal and professional information</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="mobile"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mobile Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+1 (555) 000-0000"
                        {...field}
                        data-testid="input-mobile"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="City, State, Country"
                        {...field}
                        data-testid="input-address"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="linkedinUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>LinkedIn URL</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="https://linkedin.com/in/yourprofile"
                        {...field}
                        data-testid="input-linkedin"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="githubUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>GitHub URL</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="https://github.com/yourusername"
                        {...field}
                        data-testid="input-github"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="profileImage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Profile Image URL</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="https://example.com/your-photo.jpg"
                        {...field}
                        data-testid="input-profile-image"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white w-full"
                disabled={updateProfile.isPending}
                data-testid="button-save-profile"
              >
                {updateProfile.isPending ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </Form>

          {/* Skills Section */}
          <div className="mt-6 pt-6 border-t border-slate-100">
            <p className="text-sm font-semibold text-slate-700 mb-3">Add Skills</p>
            <div className="flex gap-2">
              <Input
                placeholder="e.g. React, Python, SQL"
                value={skillInputValue}
                onChange={(e) => setSkillInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                data-testid="input-skill"
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                onClick={addSkill}
                className="border-blue-200 text-blue-700 hover:bg-blue-50"
                data-testid="button-add-skill"
              >
                Add Skill
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
