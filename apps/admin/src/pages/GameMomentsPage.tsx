import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { MOMENT_TYPES, type Game, type Moment, type MomentType, type User } from "@halo/shared";
import { fmtTime, MOMENT_LABEL } from "@halo/shared/client";
import {
  Button, buttonVariants, Card, CardContent, CardHeader, CardTitle, ErrorText, Input, Muted, NativeSelect,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@halo/ui";
import { api, useTeams, useUsers } from "../api";

const cell = "h-8 text-xs";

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

  if (!game.data) return <Muted>Loading…</Muted>;
  const g = game.data;
  const rows = (moments.data ?? []).filter((m) => (!typeFilter || m.type === typeFilter) && (!teamFilter || m.teamId === teamFilter));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/games" className={buttonVariants({ variant: "ghost", size: "sm" })}><ArrowLeft />Games</Link>
        <h1 className="text-xl font-semibold tracking-tight">
          {teamName(g.homeTeamId)} <span className="tabular-nums">{g.score[0]}–{g.score[1]}</span> {teamName(g.awayTeamId)}
        </h1>
        <span className="text-sm text-muted-foreground">{g.date}</span>
      </div>

      <AddMoment game={g} playersOf={playersOf} teamName={teamName} />

      <Card>
        <CardHeader>
          <CardTitle>Moments <span className="text-sm font-normal text-muted-foreground">({rows.length})</span></CardTitle>
          <NativeSelect value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} aria-label="Team filter">
            <option value="">Both teams</option>
            {[g.homeTeamId, g.awayTeamId].map((t) => <option key={t} value={t}>{teamName(t)}</option>)}
          </NativeSelect>
          <NativeSelect value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as MomentType | "")} aria-label="Type filter">
            <option value="">All types</option>
            {MOMENT_TYPES.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
          </NativeSelect>
        </CardHeader>
        <CardContent>
          {update.error && <ErrorText className="mb-2">{(update.error as Error).message}</ErrorText>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead><TableHead>Team</TableHead><TableHead>Type</TableHead><TableHead>Player</TableHead>
                <TableHead>Assist</TableHead><TableHead>Status</TableHead><TableHead>Fixed by</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m) => (
                <TableRow key={m.id} data-moment-row={m.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {/* Uncontrolled so typing is not interrupted; keyed on the value so a live update (another admin, a refetch) replaces it */}
                      <Input key={m.startSec} type="number" step={0.1} defaultValue={m.startSec} className={`${cell} w-20`} aria-label={`Start seconds, moment at ${fmtTime(m.startSec)}`}
                        onBlur={(e) => +e.target.value !== m.startSec && update.mutate({ id: m.id, startSec: +e.target.value, endSec: +e.target.value + 8 })} />
                      <span className="text-xs tabular-nums text-muted-foreground">{fmtTime(m.startSec)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">{teamName(m.teamId)}</TableCell>
                  <TableCell>
                    <NativeSelect value={m.type} onChange={(e) => update.mutate({ id: m.id, type: e.target.value as MomentType })} aria-label={`Type at ${fmtTime(m.startSec)}`} className={cell}>
                      {MOMENT_TYPES.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
                    </NativeSelect>
                  </TableCell>
                  <TableCell><PlayerSelect label={`Player at ${fmtTime(m.startSec)}`} value={m.playerId} players={playersOf(m.teamId)} onChange={(v) => update.mutate({ id: m.id, playerId: v })} /></TableCell>
                  <TableCell><PlayerSelect label={`Assist at ${fmtTime(m.startSec)}`} value={m.assistById ?? null} players={playersOf(m.teamId)} onChange={(v) => update.mutate({ id: m.id, assistById: v })} /></TableCell>
                  <TableCell>
                    <NativeSelect value={m.status} onChange={(e) => update.mutate({ id: m.id, status: e.target.value as Moment["status"] })} aria-label={`Status at ${fmtTime(m.startSec)}`} className={cell} data-status={m.status === "auto" ? undefined : m.status}>
                      <option value="auto">auto</option><option value="fixed">fixed</option><option value="wrong">wrong</option>
                    </NativeSelect>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{m.fixedBy ? userById.get(m.fixedBy)?.name ?? m.fixedBy : ""}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function PlayerSelect({ label, value, players, onChange }: { label: string; value: string | null; players: User[]; onChange: (v: string | null) => void }) {
  return (
    <NativeSelect value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} aria-label={label} className={cell}>
      <option value="">—</option>
      {players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
    </NativeSelect>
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
    <Card>
      <form className="flex flex-wrap items-center gap-2 px-5" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
        <span className="mr-2 text-sm font-semibold">Add moment</span>
        <NativeSelect value={f.teamId} onChange={(e) => setF({ ...f, teamId: e.target.value, playerId: "", assistById: "" })} aria-label="Team">
          {[game.homeTeamId, game.awayTeamId].map((t) => <option key={t} value={t}>{teamName(t)}</option>)}
        </NativeSelect>
        <NativeSelect value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as MomentType })} aria-label="Type">
          {MOMENT_TYPES.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
        </NativeSelect>
        <Input type="number" min={0} step={0.1} value={f.startSec} onChange={(e) => setF({ ...f, startSec: +e.target.value })} className="w-24" aria-label="Start seconds" />
        <NativeSelect value={f.playerId} onChange={(e) => setF({ ...f, playerId: e.target.value })} aria-label="Player">
          <option value="">Player</option>
          {playersOf(f.teamId).map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
        </NativeSelect>
        <NativeSelect value={f.assistById} onChange={(e) => setF({ ...f, assistById: e.target.value })} aria-label="Assist by">
          <option value="">No assist</option>
          {playersOf(f.teamId).filter((p) => p.id !== f.playerId).map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
        </NativeSelect>
        <Button disabled={add.isPending}><Plus />Add</Button>
        {add.error && <ErrorText>{(add.error as Error).message}</ErrorText>}
      </form>
    </Card>
  );
}
