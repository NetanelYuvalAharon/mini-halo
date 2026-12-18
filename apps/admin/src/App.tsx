import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { staleKeys } from "@halo/shared/client";
import type { Role } from "@halo/shared";
import { Button, LiveDot, Muted, SkipLink, cn, usePageChange } from "@halo/ui";
import { api } from "./api";
import { GamesPage } from "./pages/GamesPage";
import { GameMomentsPage } from "./pages/GameMomentsPage";
import { TeamsPage } from "./pages/TeamsPage";
import { ConfigPage } from "./pages/ConfigPage";
import { AuditPage } from "./pages/AuditPage";

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
    isActive && "bg-accent text-foreground",
  );

export function App() {
  const qc = useQueryClient();
  const [token, setToken] = useState(api.getToken());
  const [live, setLive] = useState(false);
  const { pathname } = useLocation();
  const page = pathname.startsWith("/games/") ? "Game moments"
    : ({ "/teams": "Teams & people", "/config": "Halo config", "/audit": "Audit trail" } as Record<string, string>)[pathname] ?? "Games";
  const main = usePageChange(pathname, token ? `${page} · Halo Admin` : "Halo Admin");

  // Coach fixes made in Halo show up here live, through the same event stream.
  useEffect(() => {
    if (!token) return;
    return api.subscribe((e) => {
      staleKeys(e).forEach((queryKey) => qc.invalidateQueries({ queryKey }));
      qc.invalidateQueries({ queryKey: ["audit"] });
    }, setLive);
  }, [token, qc]);

  if (!token) return <SignIn onPick={(id) => { api.setToken(id); setToken(id); }} />;
  const signOut = () => { api.setToken(null); qc.clear(); setToken(null); };

  return (
    <div className="min-h-dvh">
      <SkipLink />
      <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-2.5">
          <div className="flex items-center gap-2 font-semibold">
            <div className="grid size-8 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">HA</div>
            Halo Admin
          </div>
          <nav aria-label="Main" className="flex flex-1 gap-1 overflow-x-auto">
            <NavLink to="/games" className={navClass}>Games &amp; moments</NavLink>
            <NavLink to="/teams" className={navClass}>Teams &amp; people</NavLink>
            <NavLink to="/config" className={navClass}>Halo config</NavLink>
            <NavLink to="/audit" className={navClass}>Audit trail</NavLink>
          </nav>
          <LiveDot live={live} />
          <Button variant="outline" size="sm" onClick={signOut}><LogOut />Sign out</Button>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="mx-auto max-w-7xl outline-none p-5">
        <Routes>
          <Route path="/games" element={<GamesPage />} />
          <Route path="/games/:gameId" element={<GameMomentsPage />} />
          <Route path="/teams" element={<TeamsPage />} />
          <Route path="/config" element={<ConfigPage />} />
          <Route path="/audit" element={<AuditPage />} />
          <Route path="*" element={<Navigate to="/games" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function SignIn({ onPick }: { onPick: (id: string) => void }) {
  const users = useQuery({
    queryKey: ["auth-users"],
    queryFn: () => api.get<{ id: string; name: string; role: Role }[]>("/auth/users"),
  });
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Halo Admin</h1>
        <Muted>Mocked sign-in. Non-admins can sign in too, and the API will refuse them (useful for the demo).</Muted>
      </div>
      <div className="flex flex-wrap gap-2">
        {users.data?.filter((u) => u.role !== "player").map((u) => (
          <Button key={u.id} variant={u.role === "admin" ? "default" : "outline"} onClick={() => onPick(u.id)}>
            {u.name} <span className="font-normal opacity-70">· {u.role}</span>
          </Button>
        ))}
      </div>
    </main>
  );
}
