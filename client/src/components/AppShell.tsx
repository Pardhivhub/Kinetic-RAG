import { Link, useLocation } from "wouter";
import { MessageSquare, LayoutDashboard, Settings } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/app/chat", icon: MessageSquare, label: "Chat Workspace" },
    { href: "/app/dashboards", icon: LayoutDashboard, label: "Dashboards" },
    { href: "/app/settings", icon: Settings, label: "Settings" },
  ];

  return (
    <div className="flex h-screen bg-background overflow-hidden text-foreground selection:bg-cyan-500/30">
      {/* Global Navigation Rail */}
      <div 
        className="w-16 flex flex-col items-center py-6 border-r z-20 relative"
        style={{
          background: "rgba(10, 15, 30, 0.95)",
          borderColor: "rgba(6,248,255,0.1)",
        }}
      >
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 mb-8 shadow-[0_0_15px_rgba(6,248,255,0.4)] flex items-center justify-center font-bold text-white text-xs">
          K
        </div>

        <nav className="flex flex-col gap-4 flex-1">
          {navItems.map((item) => {
            const isActive = location.startsWith(item.href);
            const Icon = item.icon;
            
            return (
              <Tooltip key={item.href} delayDuration={0}>
                <TooltipTrigger asChild>
                  <Link href={item.href}>
                    <div
                      className={`p-3 rounded-xl cursor-pointer transition-all duration-200 group relative ${
                        isActive ? "bg-cyan-500/10 text-cyan-400" : "text-muted-foreground hover:text-white hover:bg-white/5"
                      }`}
                    >
                      {isActive && (
                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-1/2 bg-cyan-400 rounded-r-full shadow-[0_0_10px_#06f8ff]" />
                      )}
                      <Icon className="w-5 h-5" />
                    </div>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right" className="bg-[#050818] border-cyan-400/20 text-cyan-50">
                  {item.label}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </nav>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 relative flex">
        {children}
      </main>
    </div>
  );
}
