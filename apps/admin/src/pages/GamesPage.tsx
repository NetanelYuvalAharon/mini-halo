import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Game } from "@halo/shared";
import { api, useTeams } from "../api";

const SAMPLE = "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";

export function GamesPage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const teams = useTeams();
  const games = useQuery({ queryKey: ["games"], queryFn: () => api.get<Game[]>("/games") });
  const [teamFilter, setTeamFilter] = useState("");
  const name = (id: string) => teams.data?.find((t) => t.id === id)?.name ?? id;

  const [form, setForm] = useState({ homeTeamId: "", awayTeamId: "", date: "", home: 0, away: 0, videoUrl: SAMPLE });
  const create = useMutation({
    mutationFn: () => api.post<Game>("/games", {
      homeTeamId: form.homeTeamId, awayTeamId: form.awayTeamId, date: form.date,
      score: [Number(form.home), Number(form.away)], videoUrl: form.videoUrl,
    }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["games"] }),
  });

  const rows = (games.data ?? []).filter((g) => !teamFilter || g.homeTeamId === teamFilter || g.awayTeamId === teamFilter);

  return (
    <div className="stack">
      <div className="card stack">
        <div className="row">
          <h2 style={{ margin: 0, flex: 1 }}>Games <span className="muted small">({rows.length})</span></h2>
          <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} aria-label="Filter by team">
            <option value="">All teams</option>
            {teams.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <table>
          <thead><tr><th>Date</th><th>Home</th><th>Away</th><th>Score</th></tr></thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.id} className="clickable" onClick={() => nav(`/games/${g.id}`)}>
                <td>{g.date}</td><td>{name(g.homeTeamId)}</td><td>{name(g.awayTeamId)}</td><td>{g.score[0]}–{g.score[1]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form className="card stack" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <h3>New game</h3>
        <div className="row">
          <select required value={form.homeTeamId} onChange={(e) => setForm({ ...form, homeTeamId: e.target.value })} aria-label="Home team">
            <option value="">Home team</option>
            {teams.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select required value={form.awayTeamId} onChange={(e) => setForm({ ...form, awayTeamId: e.target.value })} aria-label="Away team">
            <option value="">Away team</option>
            {teams.data?.filter((t) => t.id !== form.homeTeamId).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} aria-label="Date" />
          <input type="number" min={0} value={form.home} onChange={(e) => setForm({ ...form, home: +e.target.value })} style={{ width: 70 }} aria-label="Home score" />
          <input type="number" min={0} value={form.away} onChange={(e) => setForm({ ...form, away: +e.target.value })} style={{ width: 70 }} aria-label="Away score" />
          <input required type="url" value={form.videoUrl} onChange={(e) => setForm({ ...form, videoUrl: e.target.value })} style={{ flex: 1 }} aria-label="Video URL" />
          <button className="btn primary" disabled={create.isPending}>Create</button>
        </div>
        {create.error && <p className="error">{(create.error as Error).message}</p>}
      </form>
    </div>
  );
}
