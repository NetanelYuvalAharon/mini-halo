import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import type { Game } from "@halo/shared";
import { api, useSession } from "../session";
import { useTeamNames } from "../useTeamNames";

export function GamesPage() {
  const { team } = useSession();
  const nav = useNavigate();
  const name = useTeamNames();
  const games = useQuery({ queryKey: ["games", team.id], queryFn: () => api.get<Game[]>(`/games?teamId=${team.id}`) });

  return (
    <div className="card">
      <h2>Games</h2>
      <table>
        <thead><tr><th>Date</th><th>Opponent</th><th>Score</th><th></th></tr></thead>
        <tbody>
          {games.data?.map((g) => {
            const home = g.homeTeamId === team.id;
            const [us, them] = home ? g.score : [g.score[1], g.score[0]];
            return (
              <tr key={g.id} className="clickable" onClick={() => nav(`/games/${g.id}`)}>
                <td>{new Date(g.date).toLocaleDateString()}</td>
                <td>{home ? "vs" : "@"} {name(home ? g.awayTeamId : g.homeTeamId)}</td>
                <td><strong>{us}–{them}</strong> <span className="muted small">{us > them ? "W" : "L"}</span></td>
                <td className="muted small">Watch →</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {games.isLoading && <p className="muted">Loading…</p>}
    </div>
  );
}
