import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import { PreviewProvider } from "./contexts/PreviewContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";

const AuthEntry = lazy(() => import("./components/AuthEntry"));
const Workout = lazy(() => import("./pages/Workout"));
const History = lazy(() => import("./pages/History"));
const Progress = lazy(() => import("./pages/Progress"));
const Assistant = lazy(() => import("./pages/Assistant"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Exercises = lazy(() =>
  import("./pages/PlatformModules").then(m => ({ default: m.Exercises }))
);
const Recommendations = lazy(() =>
  import("./pages/PlatformModules").then(m => ({ default: m.Recommendations }))
);
const Consistency = lazy(() =>
  import("./pages/PlatformModules").then(m => ({ default: m.Consistency }))
);
const Notifications = lazy(() =>
  import("./pages/PlatformModules").then(m => ({ default: m.Notifications }))
);
const Profile = lazy(() =>
  import("./pages/PlatformModules").then(m => ({ default: m.Profile }))
);
const Settings = lazy(() =>
  import("./pages/PlatformModules").then(m => ({ default: m.Settings }))
);

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground"
    >
      Loading...
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Switch>
        <Route path="/signin">{() => <AuthEntry variant="page" />}</Route>
        <Route path="/login">{() => <AuthEntry variant="page" />}</Route>
        <Route>
          <DashboardLayout>
            <Suspense fallback={<RouteFallback />}>
              <Switch>
                <Route path="/" component={Home} />
                <Route path="/workout" component={Workout} />
                <Route path="/history" component={History} />
                <Route path="/progress" component={Progress} />
                <Route path="/assistant" component={Assistant} />
                <Route path="/onboarding" component={Onboarding} />
                <Route path="/exercises" component={Exercises} />
                <Route path="/recommendations" component={Recommendations} />
                <Route path="/consistency" component={Consistency} />
                <Route path="/notifications" component={Notifications} />
                <Route path="/profile" component={Profile} />
                <Route path="/settings" component={Settings} />
                <Route path="/404" component={NotFound} />
                <Route component={NotFound} />
              </Switch>
            </Suspense>
          </DashboardLayout>
        </Route>
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <PreviewProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </PreviewProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
