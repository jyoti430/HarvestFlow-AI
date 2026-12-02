import { LogOut, MapPin, Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { REGIONS, useRegion, type Region } from "@/contexts/RegionContext";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

export function TopBar({
  collapsed,
  onToggleSidebar,
}: {
  collapsed: boolean;
  onToggleSidebar: () => void;
}) {
  const [now, setNow] = useState(() => new Date());
  const { selectedRegion, setSelectedRegion } = useRegion();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      toast.error("You were signed out here, but the server could not confirm session revocation.");
    } finally {
      setIsLoggingOut(false);
      navigate("/", { replace: true });
    }
  }

  return (
    <header className="h-16 border-b bg-card px-4 md:px-8 flex items-center justify-between">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={onToggleSidebar}
          className="flex h-9 w-9 items-center justify-center rounded-md border bg-background text-foreground transition-colors hover:bg-accent"
        >
          <Menu className="h-4 w-4" />
        </button>
        <h1 className="text-base font-semibold tracking-tight truncate">HarvestFlow AI</h1>
        <span className="hidden lg:inline text-xs text-muted-foreground truncate">
          Decision Intelligence for Perishable Supply Chains
        </span>
      </div>
      <div className="flex items-center gap-3 md:gap-5 text-xs">
        <span
          className="hidden max-w-40 truncate text-muted-foreground sm:inline"
          title={user?.full_name}
        >
          {user?.full_name}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isLoggingOut}
          onClick={() => void handleLogout()}
          className="h-8 px-2 text-xs"
          aria-label="Log out"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{isLoggingOut ? "Logging out…" : "Log out"}</span>
        </Button>
        <div className="hidden md:flex items-center gap-1.5 text-muted-foreground">
          <span>
            {now.toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
          </span>
          <span className="opacity-40">·</span>
          <span>{now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1.5">
          <MapPin className="h-3.5 w-3.5 text-primary" />
          <select
            className="bg-transparent text-xs outline-none"
            value={selectedRegion}
            onChange={(event) => setSelectedRegion(event.target.value as Region)}
          >
            {REGIONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
}
