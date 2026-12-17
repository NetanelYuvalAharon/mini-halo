import { useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Button, LiveDot, NativeSelect, cn } from "@halo/ui";
import { api, SessionProvider, useSession } from "./session";
import { SignIn } from "./pages/SignIn";
import { GamesPage } from "./pages/GamesPage";
import { GamePage } from "./pages/GamePage";
import { MyMomentsPage } from "./pages/MyMomentsPage";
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

function Shell() {
  const { user, team, teams, config, setTeamId, signOut, live } = useSession();
  const isPlayer = user.role === "player";
  const showStats = !isPlayer || config.features.playerStats;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b-[3px] border-b-primary bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-2.5">
          <div className="flex items-center gap-2 font-semibold">
            <TeamLogo name={team.name} logoUrl={team.logoUrl} />
            <span>{team.name}</span>
          </div>
          <nav className="flex flex-1 gap-1">
            <NavLink to="/games" className={navClass}>Games</NavLink>
            {isPlayer && <NavLink to="/my-moments" className={navClass}>My moments</NavLink>}
            {showStats && <NavLink to="/stats" className={navClass}>{isPlayer ? "My stats" : "Player stats"}</NavLink>}
          </nav>
          {teams.length > 1 && (
            <NativeSelect value={team.id} onChange={(e) => setTeamId(e.target.value)} aria-label="Team" className="h-8 w-auto">
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </NativeSelect>
          )}
          <LiveDot live={live} />
          <span className="text-sm text-muted-foreground">{user.name} · {user.role}</span>
          <Button variant="outline" size="sm" onClick={signOut}><LogOut />Sign out</Button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-5">
        <Routes>
          <Route path="/games" element={<GamesPage />} />
          <Route path="/games/:gameId" element={<GamePage />} />
          {isPlayer && <Route path="/my-moments" element={<MyMomentsPage />} />}
          {showStats && <Route path="/stats" element={<StatsPage />} />}
          <Route path="*" element={<Navigate to="/games" replace />} />
        </Routes>
      </main>
    </div>
  );
}
