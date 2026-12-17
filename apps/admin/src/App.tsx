import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { staleKeys } from "@halo/shared/client";
import type { Role } from "@halo/shared";
import { api } from "./api";
import { GamesPage } from "./pages/GamesPage";
import { GameMomentsPage } from "./pages/GameMomentsPage";
import { TeamsPage } from "./pages/TeamsPage";
import { ConfigPage } from "./pages/ConfigPage";
import { AuditPage } from "./pages/AuditPage";

export function App() {
  const qc = useQueryClient();
  const [token, setToken] = useState(api.getToken());
  const [live, setLive] = useState(false);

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
    <>
      <header className="topbar">
        <div className="brand"><div className="logo">HA</div>Halo Admin</div>
        <nav>
          <NavLink to="/games">Games &amp; moments</NavLink>
          <NavLink to="/teams">Teams &amp; people</NavLink>
          <NavLink to="/config">Halo config</NavLink>
          <NavLink to="/audit">Audit trail</NavLink>
        </nav>
        <span className={`live ${live ? "on" : ""}`}>{live ? "Live" : "Offline"}</span>
        <button className="btn" onClick={signOut}>Sign out</button>
      </header>
      <main className="page">
        <Routes>
          <Route path="/games" element={<GamesPage />} />
          <Route path="/games/:gameId" element={<GameMomentsPage />} />
          <Route path="/teams" element={<TeamsPage />} />
          <Route path="/config" element={<ConfigPage />} />
          <Route path="/audit" element={<AuditPage />} />
          <Route path="*" element={<Navigate to="/games" replace />} />
        </Routes>
      </main>
    </>
  );
}

function SignIn({ onPick }: { onPick: (id: string) => void }) {
  const users = useQuery({
    queryKey: ["auth-users"],
    queryFn: () => api.get<{ id: string; name: string; role: Role }[]>("/auth/users"),
  });
  return (
    <main className="page stack">
      <h1>Halo Admin</h1>
      <p className="muted">Mocked sign-in. Non-admins can sign in too, and the API will refuse them (useful for the demo).</p>
      <div className="row">
        {users.data?.filter((u) => u.role !== "player").map((u) => (
          <button key={u.id} className={`btn ${u.role === "admin" ? "primary" : ""}`} onClick={() => onPick(u.id)}>
            {u.name} · {u.role}
          </button>
        ))}
      </div>
    </main>
  );
}
