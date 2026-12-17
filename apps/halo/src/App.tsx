import { useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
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

function Shell() {
  const { user, team, teams, config, setTeamId, signOut, live } = useSession();
  const isPlayer = user.role === "player";
  const showStats = !isPlayer || config.features.playerStats;

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <div className="logo">{team.logoUrl ? <img src={team.logoUrl} alt="" /> : team.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</div>
          {team.name}
        </div>
        <nav>
          <NavLink to="/games">Games</NavLink>
          {isPlayer && <NavLink to="/my-moments">My moments</NavLink>}
          {showStats && <NavLink to="/stats">{isPlayer ? "My stats" : "Player stats"}</NavLink>}
        </nav>
        {teams.length > 1 && (
          <select value={team.id} onChange={(e) => setTeamId(e.target.value)} aria-label="Team">
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
        <span className={`live ${live ? "on" : ""}`}>{live ? "Live" : "Offline"}</span>
        <span className="small">{user.name} · {user.role}</span>
        <button className="btn" onClick={signOut}>Sign out</button>
      </header>
      <main className="page">
        <Routes>
          <Route path="/games" element={<GamesPage />} />
          <Route path="/games/:gameId" element={<GamePage />} />
          {isPlayer && <Route path="/my-moments" element={<MyMomentsPage />} />}
          {showStats && <Route path="/stats" element={<StatsPage />} />}
          <Route path="*" element={<Navigate to="/games" replace />} />
        </Routes>
      </main>
    </>
  );
}
