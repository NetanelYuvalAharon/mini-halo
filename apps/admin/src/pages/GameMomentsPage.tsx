import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MOMENT_TYPES, type Game, type Moment, type MomentType, type User } from "@halo/shared";
import { fmtTime, MOMENT_LABEL } from "@halo/shared/client";
import { api, useTeams, useUsers } from "../api";

/** All moments of a game in one editable table. 60-ish rows per game; virtualise if this grows. */
export function GameMomentsPage() {
  const { gameId = "" } = useParams();
  const qc = useQueryClient();
  const teams = useTeams();
  const users = useUsers();
  const game = useQuery({ queryKey: ["games", "one", gameId], queryFn: () => api.get<Game>(`/games/${gameId}`) });
  const moments = useQuery({ queryKey: ["moments", gameId], queryFn: () => api.get<Moment[]>(`/games/${gameId}/moments`) });
  const [typeFilter, setTypeFilter] = useState<MomentType | "">("");
  const [teamFilter, setTeamFilter] = useState("");

  const userById = useMemo(() => new Map((users.data ?? []).map((u) => [u.id, u])), [users.data]);
  const playersOf = (teamId: string) => (users.data ?? []).filter((u) => u.role === "player" && u.teamIds.includes(teamId));
  const teamName = (id: string) => teams.data?.find((t) => t.id === id)?.name ?? id;

  const update = useMutation({
    mutationFn: ({ id, ...body }: Partial<Moment> & { id: string }) => api.patch<Moment>(`/moments/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["moments", gameId] }),
  });

  if (!game.data) return <p className="muted">Loading…</p>;
  const g = game.data;
  const rows = (moments.data ?? []).filter((m) => (!typeFilter || m.type === typeFilter) && (!teamFilter || m.teamId === teamFilter));

  return (
    <div className="stack">
      <div className="row">
        <Link to="/games" className="muted">← Games</Link>
        <h2 style={{ margin: 0 }}>{teamName(g.homeTeamId)} {g.score[0]}–{g.score[1]} {teamName(g.awayTeamId)}</h2>
        <span className="muted">{g.date}</span>
      </div>

      <AddMoment game={g} playersOf={playersOf} teamName={teamName} />

      <div className="card stack">
        <div className="row">
          <strong style={{ flex: 1 }}>Moments <span className="muted small">({rows.length})</span></strong>
          <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} aria-label="Team filter">
            <option value="">Both teams</option>
            {[g.homeTeamId, g.awayTeamId].map((t) => <option key={t} value={t}>{teamName(t)}</option>)}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as MomentType | "")} aria-label="Type filter">
            <option value="">All types</option>
            {MOMENT_TYPES.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
          </select>
        </div>
        {update.error && <p className="error">{(update.error as Error).message}</p>}
        <table>
          <thead><tr><th>Time</th><th>Team</th><th>Type</th><th>Player</th><th>Assist</th><th>Status</th><th>Fixed by</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td>
                  <input type="number" step={0.1} defaultValue={m.startSec} style={{ width: 80 }} aria-label="Start seconds"
                    onBlur={(e) => +e.target.value !== m.startSec && update.mutate({ id: m.id, startSec: +e.target.value, endSec: +e.target.value + 8 })} />
                  <span className="muted small"> {fmtTime(m.startSec)}</span>
                </td>
                <td className="small">{teamName(m.teamId)}</td>
                <td>
                  <select value={m.type} onChange={(e) => update.mutate({ id: m.id, type: e.target.value as MomentType })} aria-label="Type">
                    {MOMENT_TYPES.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
                  </select>
                </td>
                <td><PlayerSelect value={m.playerId} players={playersOf(m.teamId)} onChange={(v) => update.mutate({ id: m.id, playerId: v })} /></td>
                <td><PlayerSelect value={m.assistById ?? null} players={playersOf(m.teamId)} onChange={(v) => update.mutate({ id: m.id, assistById: v })} /></td>
                <td>
                  <select value={m.status} onChange={(e) => update.mutate({ id: m.id, status: e.target.value as Moment["status"] })} aria-label="Status">
                    <option value="auto">auto</option><option value="fixed">fixed</option><option value="wrong">wrong</option>
                  </select>
                </td>
                <td className="small muted">{m.fixedBy ? userById.get(m.fixedBy)?.name ?? m.fixedBy : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PlayerSelect({ value, players, onChange }: { value: string | null; players: User[]; onChange: (v: string | null) => void }) {
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} aria-label="Player">
      <option value="">—</option>
      {players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
    </select>
  );
}

function AddMoment({ game, playersOf, teamName }: { game: Game; playersOf: (t: string) => User[]; teamName: (id: string) => string }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ teamId: game.homeTeamId, type: "made_shot" as MomentType, startSec: 0, playerId: "", assistById: "" });
  const add = useMutation({
    mutationFn: () => api.post<Moment>(`/games/${game.id}/moments`, {
      teamId: f.teamId, type: f.type, startSec: Number(f.startSec), playerId: f.playerId || null, assistById: f.assistById || null,
    }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["moments", game.id] }),
  });
  return (
    <form className="card row" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
      <strong>Add moment</strong>
      <select value={f.teamId} onChange={(e) => setF({ ...f, teamId: e.target.value, playerId: "", assistById: "" })} aria-label="Team">
        {[game.homeTeamId, game.awayTeamId].map((t) => <option key={t} value={t}>{teamName(t)}</option>)}
      </select>
      <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as MomentType })} aria-label="Type">
        {MOMENT_TYPES.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
      </select>
      <input type="number" min={0} step={0.1} value={f.startSec} onChange={(e) => setF({ ...f, startSec: +e.target.value })} style={{ width: 90 }} aria-label="Start seconds" />
      <select value={f.playerId} onChange={(e) => setF({ ...f, playerId: e.target.value })} aria-label="Player">
        <option value="">Player</option>
        {playersOf(f.teamId).map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
      </select>
      <select value={f.assistById} onChange={(e) => setF({ ...f, assistById: e.target.value })} aria-label="Assist by">
        <option value="">No assist</option>
        {playersOf(f.teamId).filter((p) => p.id !== f.playerId).map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
      </select>
      <button className="btn primary" disabled={add.isPending}>Add</button>
      {add.error && <span className="error">{(add.error as Error).message}</span>}
    </form>
  );
}
