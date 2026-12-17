import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MOMENT_TYPES, type Game, type Moment, type MomentType, type Note, type User } from "@halo/shared";
import { fmtTime, MOMENT_LABEL } from "@halo/shared/client";
import { api, useSession } from "../session";
import { usePeople, useTeamNames } from "../useTeamNames";

export function GamePage() {
  const { gameId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { user, team, config } = useSession();
  const teamName = useTeamNames();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [type, setType] = useState<MomentType | "">("");
  const [playerId, setPlayerId] = useState("");
  const isCoach = user.role === "coach";

  const game = useQuery({ queryKey: ["games", "one", gameId], queryFn: () => api.get<Game>(`/games/${gameId}`) });
  const filters = { type, playerId };
  const moments = useQuery({
    queryKey: ["moments", gameId, filters],
    queryFn: () => api.get<Moment[]>(`/games/${gameId}/moments?${new URLSearchParams(filters)}`),
    placeholderData: (prev) => prev,
  });
  const people = usePeople(team.id);
  const byId = useMemo(() => new Map((people.data ?? []).map((u) => [u.id, u])), [people.data]);
  const players = (people.data ?? []).filter((u) => u.role === "player");

  // Type filter options: only what this user can actually get (players: Admin-allowed types)
  const typeOptions = user.role === "player" ? config.playerMomentTypes : [...MOMENT_TYPES];

  const selectedId = params.get("m");
  const selected = moments.data?.find((m) => m.id === selectedId) ?? null;

  const seek = (m: Moment) => {
    setParams({ m: m.id }, { replace: true }); // deep link: /games/g-1?m=m-12
    const v = videoRef.current;
    if (v) { v.currentTime = m.startSec; void v.play().catch(() => {}); }
  };

  // deep link: seek once the video and moments are ready
  const didDeepLink = useRef(false);
  useEffect(() => {
    if (didDeepLink.current || !selected || !videoRef.current) return;
    didDeepLink.current = true;
    videoRef.current.currentTime = selected.startSec;
  }, [selected]);

  if (game.error) return <div className="card error">{(game.error as Error).message}</div>;
  if (!game.data) return <div className="muted">Loading…</div>;
  const g = game.data;

  return (
    <div className="stack">
      <div className="row">
        <Link to="/games" className="muted">← Games</Link>
        <h2 style={{ margin: 0 }}>{teamName(g.homeTeamId)} {g.score[0]} – {g.score[1]} {teamName(g.awayTeamId)}</h2>
        <span className="muted">{new Date(g.date).toLocaleDateString()}</span>
      </div>
      <div className="grid2">
        <div className="stack">
          <video ref={videoRef} src={g.videoUrl} controls preload="metadata" />
          {selected && <MomentDetail moment={selected} videoUrl={g.videoUrl} people={byId} players={players} />}
        </div>
        <div className="card stack">
          <div className="row">
            <strong style={{ flex: 1 }}>Moments {moments.data && <span className="muted small">({moments.data.length})</span>}</strong>
            <select value={type} onChange={(e) => setType(e.target.value as MomentType | "")} aria-label="Filter by type">
              <option value="">All types</option>
              {typeOptions.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
            </select>
            <select value={playerId} onChange={(e) => setPlayerId(e.target.value)} aria-label="Filter by player">
              <option value="">All players</option>
              {players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
            </select>
          </div>
          <div className="list" role="list">
            {moments.data?.map((m) => (
              <button
                key={m.id}
                role="listitem"
                className={`list-item ${m.id === selectedId ? "active" : ""} ${m.status === "wrong" ? "wrong" : ""}`}
                onClick={() => seek(m)}
              >
                <span className="small muted" style={{ width: 40 }}>{fmtTime(m.startSec)}</span>
                <span className={`chip ${m.type}`}>{MOMENT_LABEL[m.type]}</span>
                <span style={{ flex: 1 }}>{m.playerId ? byId.get(m.playerId)?.name ?? "?" : "Unassigned"}</span>
                {m.status !== "auto" && <span className={`chip ${m.status}`}>{m.status}</span>}
              </button>
            ))}
            {moments.data?.length === 0 && <p className="muted">No moments match.</p>}
          </div>
        </div>
      </div>
      {isCoach && <GameSummary gameId={g.id} />}
    </div>
  );
}

function MomentDetail({ moment, videoUrl, people, players }: { moment: Moment; videoUrl: string; people: Map<string, User>; players: User[] }) {
  const { user, config } = useSession();
  const isCoach = user.role === "coach";
  const showNotes = isCoach || config.features.notesToPlayers;
  const scorer = moment.playerId ? people.get(moment.playerId) : null;
  const assist = moment.assistById ? people.get(moment.assistById) : null;

  return (
    <div className="card stack">
      <div className="row">
        <span className={`chip ${moment.type}`}>{MOMENT_LABEL[moment.type]}</span>
        <strong>{scorer?.name ?? "Unassigned"}</strong>
        {assist && <span className="muted">assist: {assist.name}</span>}
        <span className="muted small">{fmtTime(moment.startSec)}</span>
        {config.features.clipDownload && (
          // Stand-in: a media-fragment link to the clip range. A real build would cut the clip server-side.
          <a className="btn" href={`${videoUrl}#t=${moment.startSec},${moment.endSec}`} target="_blank" rel="noreferrer">
            Open clip
          </a>
        )}
      </div>
      {isCoach && <FixMoment moment={moment} players={players} />}
      {showNotes && <Notes moment={moment} people={people} players={players} />}
    </div>
  );
}

function FixMoment({ moment, players }: { moment: Moment; players: User[] }) {
  const qc = useQueryClient();
  const fix = useMutation({
    mutationFn: (body: Partial<Pick<Moment, "type" | "playerId" | "status">>) => api.patch<Moment>(`/moments/${moment.id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["moments", moment.gameId] }),
  });
  return (
    <div className="row small">
      <strong>Fix:</strong>
      <select value={moment.type} onChange={(e) => fix.mutate({ type: e.target.value as MomentType })} aria-label="Moment type">
        {MOMENT_TYPES.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
      </select>
      <select value={moment.playerId ?? ""} onChange={(e) => fix.mutate({ playerId: e.target.value || null })} aria-label="Player">
        <option value="">Unassigned</option>
        {players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
      </select>
      {moment.status === "wrong"
        ? <button className="btn" onClick={() => fix.mutate({ status: "fixed" })}>Restore</button>
        : <button className="btn" onClick={() => fix.mutate({ status: "wrong" })}>Mark wrong</button>}
      {fix.error && <span className="error">{(fix.error as Error).message}</span>}
    </div>
  );
}

function Notes({ moment, people, players }: { moment: Moment; people: Map<string, User>; players: User[] }) {
  const { user } = useSession();
  const qc = useQueryClient();
  const notes = useQuery({ queryKey: ["notes", moment.id], queryFn: () => api.get<Note[]>(`/moments/${moment.id}/notes`) });
  const [text, setText] = useState("");
  const [audience, setAudience] = useState("team");
  const add = useMutation({
    mutationFn: () => api.post<Note>(`/moments/${moment.id}/notes`, { text, audience: audience === "team" ? "team" : { playerId: audience } }),
    onSuccess: () => { setText(""); qc.invalidateQueries({ queryKey: ["notes", moment.id] }); },
  });

  return (
    <div className="stack">
      <strong className="small">Coach notes</strong>
      {notes.data?.length === 0 && <span className="muted small">No notes.</span>}
      {notes.data?.map((n) => (
        <div key={n.id} className="small">
          <strong>{people.get(n.authorId)?.name ?? "Coach"}</strong>{" "}
          <span className="muted">→ {n.audience === "team" ? "team" : people.get(n.audience.playerId)?.name}</span>
          <div>{n.text}</div>
        </div>
      ))}
      {user.role === "coach" && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (text.trim()) add.mutate(); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note…" style={{ flex: 1 }} aria-label="Note" />
          <select value={audience} onChange={(e) => setAudience(e.target.value)} aria-label="Share with">
            <option value="team">Whole team</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button className="btn primary" disabled={add.isPending}>Add</button>
        </form>
      )}
    </div>
  );
}

function GameSummary({ gameId }: { gameId: string }) {
  type Row = { player: User; madeShots: number; assists: number; rebounds: number };
  const summary = useQuery({
    queryKey: ["summary", gameId],
    queryFn: () => api.get<{ teamId: string; players: Row[] }[]>(`/games/${gameId}/summary`),
  });
  return (
    <div className="card">
      <h3>Per-player summary</h3>
      {summary.data?.map((t) => (
        <table key={t.teamId}>
          <thead><tr><th>#</th><th>Player</th><th>Made shots</th><th>Assists</th><th>Rebounds</th></tr></thead>
          <tbody>
            {t.players.map((r) => (
              <tr key={r.player.id}><td>{r.player.jersey}</td><td>{r.player.name}</td><td>{r.madeShots}</td><td>{r.assists}</td><td>{r.rebounds}</td></tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}
