import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import MainLayout from "@/components/layout/main-layout";
import Login from "@/pages/login";
import Register from "@/pages/register";
import Dashboard from "@/pages/dashboard";
import Jobs from "@/pages/jobs";
import Profile from "@/pages/profile";
import Courses from "@/pages/courses";
import Resume from "@/pages/resume";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      
      {/* Protected Routes */}
      <Route path="/dashboard">
        <MainLayout><Dashboard /></MainLayout>
      </Route>
      <Route path="/jobs">
        <MainLayout><Jobs /></MainLayout>
      </Route>
      <Route path="/profile">
        <MainLayout><Profile /></MainLayout>
      </Route>
      <Route path="/courses">
        <MainLayout><Courses /></MainLayout>
      </Route>
      <Route path="/resume">
        <MainLayout><Resume /></MainLayout>
      </Route>

      <Route path="/">
        <Redirect to="/dashboard" />
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
