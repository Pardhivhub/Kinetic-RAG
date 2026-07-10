import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Landing from "./pages/Landing";
import Workspace from "./pages/Workspace";
import { AppShell } from "./components/AppShell";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={Landing} />
      <Route path={"/workspace"}>
        {() => {
          window.location.href = "/app/chat";
          return null;
        }}
      </Route>
      
      {/* App Routes wrapped in Shell */}
      <Route path="/app/:rest*">
        <AppShell>
          <Switch>
            <Route path="/app/chat" component={Workspace} />
            <Route path="/app/dashboards">
              <div className="flex-1 flex items-center justify-center text-muted-foreground">Dashboards coming soon...</div>
            </Route>
            <Route path="/app/settings">
              <div className="flex-1 flex items-center justify-center text-muted-foreground">Settings coming soon...</div>
            </Route>
            <Route component={NotFound} />
          </Switch>
        </AppShell>
      </Route>

      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="dark"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
