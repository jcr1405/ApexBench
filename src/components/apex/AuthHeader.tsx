// AuthHeader.tsx — Sidebar auth widget.
// Shows username + logout button when logged in, or Sign In link when not.

import { useAuth } from "@/context/auth";
import { LogIn, LogOut, User } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export function AuthHeader() {
  const { user, isLoading, logout } = useAuth();

  if (isLoading) {
    return (
      <div className="glass-panel rounded-xl px-3 py-2.5 flex items-center gap-2 animate-pulse">
        <div className="h-7 w-7 rounded-lg bg-card/60" />
        <div className="h-3 w-20 rounded bg-card/60" />
      </div>
    );
  }

  if (!user) {
    return (
      <Link
        to="/login"
        id="sidebar-login-link"
        className={cn(
          "flex items-center gap-2.5 rounded-xl px-3 py-2.5 border border-border/60",
          "text-sm font-semibold text-muted-foreground hover:text-foreground",
          "hover:border-cyan/40 hover:bg-card/40 transition-all",
        )}
      >
        <div className="h-7 w-7 rounded-lg bg-card/60 grid place-items-center">
          <LogIn className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
        <span>Sign In</span>
      </Link>
    );
  }

  const initial = user.username.charAt(0).toUpperCase();

  return (
    <div className="glass-panel rounded-xl px-3 py-2.5 flex items-center gap-2.5">
      {/* Avatar */}
      <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-cyan to-emerald grid place-items-center shrink-0">
        <span className="text-xs font-bold text-background">{initial}</span>
      </div>

      {/* Username */}
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold truncate">{user.username}</div>
        <div className="text-[10px] text-muted-foreground">Signed in</div>
      </div>

      {/* Logout */}
      <button
        id="sidebar-logout-btn"
        onClick={logout}
        title="Sign out"
        className="h-6 w-6 rounded-lg grid place-items-center text-muted-foreground hover:text-destructive transition-colors"
      >
        <LogOut className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
