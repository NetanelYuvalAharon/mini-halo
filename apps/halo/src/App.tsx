import { useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, Clapperboard, Film, LogOut, Users } from "lucide-react";
import { Button, LiveDot, NativeSelect, SkipLink, cn, usePageChange } from "@halo/ui";
import { api, SessionProvider, useSession } from "./session";
import { SignIn } from "./pages/SignIn";
import { GamesPage } from "./pages/GamesPage";
import { GamePage } from "./pages/GamePage";
import { MyMomentsPage } from "./pages/MyMomentsPage";
import { RosterPage } from "./pages/RosterPage";
import { StatsPage } from "./pages/StatsPage";

export function App() {
  const qc = useQueryClient();
  const [token, setToken] = useState(api.getToken());
  const signIn = (id: string) => { api.setToken(id); localStorage.removeItem("halo.team"); qc.clear(); setToken(id); };
  const signOut = () => { api.setToken(null); qc.clear(); setToken(null); };

  if (!token) return <SignIn onPick={signIn} />;
  return (
    <SessionProvider key={token} onSignOut={signOut}>
      <Shell />
    </SessionProvider>
  );
}

export function TeamLogo({ name, logoUrl, className }: { name: string; logoUrl?: string | null; className?: string }) {
  return (
    <div className={cn("grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-xs font-bold text-primary-foreground", className)}>
      {logoUrl ? <img src={logoUrl} alt="" className="size-full object-cover" /> : name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
    </div>
  );
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
    isActive && "bg-accent text-foreground",
  );

// Phone: bottom tab bar (thumb reach), icon over label, full-height hit area.
const tabClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground [&_svg]:size-5",
    isActive && "font-semibold text-foreground [&_svg]:text-primary", // label stays readable on any team colour
  );

function Shell() {
  const { user, team, teams, config, setTeamId, signOut, live } = useSession();
  const isPlayer = user.role === "player";
  const isCoach = user.role === "coach";
  const showStats = !isPlayer || config.features.playerStats;
  const statsLabel = isPlayer ? "My stats" : "Player stats";
  const { pathname } = useLocation();
  const page = pathname.startsWith("/games/") ? "Game"
    : ({ "/my-moments": "My moments", "/roster": "Roster", "/stats": statsLabel } as Record<string, string>)[pathname] ?? "Games";
  const main = usePageChange(pathname, `${page} · ${team.name} · Halo`);

  return (
    <div className="min-h-dvh">
      <SkipLink />
      <header className="sticky top-0 z-30 border-b-[3px] border-b-primary bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-3 md:gap-4 md:px-5">
          <div className="flex min-w-0 items-center gap-2 font-semibold">
            <TeamLogo name={team.name} logoUrl={team.logoUrl} />
            <span className="truncate">{team.name}</span>
          </div>
          <nav className="hidden flex-1 gap-1 md:flex" aria-label="Main">
            <NavLink to="/games" className={navClass}>Games</NavLink>
            {isPlayer && <NavLink to="/my-moments" className={navClass}>My moments</NavLink>}
            {isCoach && <NavLink to="/roster" className={navClass}>Roster</NavLink>}
            {showStats && <NavLink to="/stats" className={navClass}>{statsLabel}</NavLink>}
          </nav>
          <div className="flex-1 md:hidden" />
          {teams.length > 1 && (
            <NativeSelect value={team.id} onChange={(e) => setTeamId(e.target.value)} aria-label="Team" className="h-8 w-28 md:w-auto">
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </NativeSelect>
          )}
          <LiveDot live={live} />
          <span className="hidden text-sm text-muted-foreground lg:inline">{user.name} · {user.role}</span>
          <Button variant="outline" size="sm" onClick={signOut} aria-label="Sign out" title={`Sign out ${user.name}`}>
            <LogOut /><span className="hidden md:inline">Sign out</span>
          </Button>
        </div>
      </header>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <NavLink to="/games" className={tabClass}><Film />Games</NavLink>
        {isPlayer && <NavLink to="/my-moments" className={tabClass}><Clapperboard />My moments</NavLink>}
        {isCoach && <NavLink to="/roster" className={tabClass}><Users />Roster</NavLink>}
        {showStats && <NavLink to="/stats" className={tabClass}><BarChart3 />{statsLabel}</NavLink>}
      </nav>
      <main id="main" ref={main} tabIndex={-1} className="outline-none mx-auto max-w-7xl px-3 pt-3 pb-[calc(5rem+env(safe-area-inset-bottom))] md:p-5">
        <Routes>
          <Route path="/games" element={<GamesPage />} />
          <Route path="/games/:gameId" element={<GamePage />} />
          {isPlayer && <Route path="/my-moments" element={<MyMomentsPage />} />}
          {isCoach && <Route path="/roster" element={<RosterPage />} />}
          {showStats && <Route path="/stats" element={<StatsPage />} />}
          <Route path="*" element={<Navigate to="/games" replace />} />
        </Routes>
      </main>
    </div>
  );
}
