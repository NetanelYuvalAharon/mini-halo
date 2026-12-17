import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { PlayerGameStats, User } from "@halo/shared";
import { api, useSession } from "../session";
import { usePeople, useTeamNames } from "../useTeamNames";

type Stats = { player: User; teamId: string; games: (Omit<PlayerGameStats, "madeShots" | "assists" | "rebounds"> & Record<"madeShots" | "assists" | "rebounds", number | null>)[] };

export function StatsPage() {
  const { user, team } = useSession();
  const people = usePeople(team.id);
  const players = (people.data ?? []).filter((u) => u.role === "player");
  const [picked, setPicked] = useState("");
  const playerId = user.role === "player" ? user.id : picked || players[0]?.id;

  return (
    <div className="card stack">
      <div className="row">
        <h2 style={{ margin: 0, flex: 1 }}>{user.role === "player" ? "My stats" : "Player stats"}</h2>
        {user.role === "coach" && (
          <select value={playerId ?? ""} onChange={(e) => setPicked(e.target.value)} aria-label="Player">
            {players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
          </select>
        )}
      </div>
      {playerId && <StatsTable playerId={playerId} teamId={team.id} />}
    </div>
  );
}

function StatsTable({ playerId, teamId }: { playerId: string; teamId: string }) {
  const teamName = useTeamNames();
  const games = useQuery({ queryKey: ["games", teamId], queryFn: () => api.get<import("@halo/shared").Game[]>(`/games?teamId=${teamId}`) });
  const stats = useQuery({ queryKey: ["stats", playerId, teamId], queryFn: () => api.get<Stats>(`/players/${playerId}/stats?teamId=${teamId}`) });
  if (stats.error) return <p className="error">{(stats.error as Error).message}</p>;
  if (!stats.data) return <p className="muted">Loading…</p>;
  const cols = (["madeShots", "assists", "rebounds"] as const).filter((k) => stats.data.games.some((g) => g[k] !== null));
  const label = { madeShots: "Made shots", assists: "Assists", rebounds: "Rebounds" };
  const opp = (gameId: string) => {
    const g = games.data?.find((x) => x.id === gameId);
    return g ? teamName(g.homeTeamId === teamId ? g.awayTeamId : g.homeTeamId) : gameId;
  };
  return (
    <table>
      <thead><tr><th>Game</th>{cols.map((c) => <th key={c}>{label[c]}</th>)}</tr></thead>
      <tbody>
        {stats.data.games.map((g) => (
          <tr key={g.gameId}><td>vs {opp(g.gameId)}</td>{cols.map((c) => <td key={c}>{g[c]}</td>)}</tr>
        ))}
        <tr><th>Total</th>{cols.map((c) => <th key={c}>{stats.data.games.reduce((s, g) => s + (g[c] ?? 0), 0)}</th>)}</tr>
      </tbody>
    </table>
  );
}
