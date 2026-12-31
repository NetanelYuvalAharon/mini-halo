import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, RotateCcw, Send, XCircle } from "lucide-react";
import { MOMENT_TYPES, type Game, type Moment, type MomentType, type Note, type User } from "@halo/shared";
import { fmtTime, MOMENT_LABEL } from "@halo/shared/client";
import {
  Button, buttonVariants, Card, CardContent, CardHeader, CardTitle, ErrorText, Input, MomentChip, Muted, NativeSelect, StatusChip,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, cn,
} from "@halo/ui";
import { api, useSession } from "../session";
import { useStickyClearance } from "../useStickyClearance";
import { usePeople, useTeamNames } from "../useTeamNames";
import { useTimelineKeys } from "../useTimelineKeys";

const Kbd = ({ children }: { children: string }) => (
  <kbd className="rounded border bg-muted px-1 font-mono text-[11px] text-foreground">{children}</kbd>
);

export function GamePage() {
  const { gameId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { user, team, config } = useSession();
  const teamName = useTeamNames();
  const videoRef = useRef<HTMLVideoElement>(null);
  useStickyClearance(videoRef);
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

  const seek = (m: Moment, play = true) => {
    setParams({ m: m.id }, { replace: true }); // deep link: /games/g-1?m=m-12
    const v = videoRef.current;
    if (v) { v.currentTime = m.startSec; if (play) void v.play().catch(() => {}); }
  };

  // j / k step through the list (keeping play/pause as it is), space toggles playback.
  const list = moments.data ?? [];
  const selectedIndex = list.findIndex((m) => m.id === selectedId);
  const [keysOn, setKeysOn] = useState(() => localStorage.getItem("halo.shortcuts") !== "off");
  const toggleKeys = () => { localStorage.setItem("halo.shortcuts", keysOn ? "off" : "on"); setKeysOn(!keysOn); };
  useTimelineKeys({
    enabled: keysOn,
    count: list.length,
    selectedIndex,
    select: (i) => {
      const v = videoRef.current;
      seek(list[i], !!v && !v.paused);
      // Focus follows, so screen readers announce the moment and Tab continues from it.
      const item = document.querySelector<HTMLElement>(`[data-timeline-item="${list[i].id}"]`);
      item?.focus({ preventScroll: true });
      item?.scrollIntoView({ block: "nearest" });
    },
    togglePlay: () => {
      const v = videoRef.current;
      if (!v) return;
      if (v.paused) void v.play().catch(() => {});
      else v.pause();
    },
  });

  // deep link: seek once the video and moments are ready
  const didDeepLink = useRef(false);
  useEffect(() => {
    if (didDeepLink.current || !selected || !videoRef.current) return;
    didDeepLink.current = true;
    videoRef.current.currentTime = selected.startSec;
  }, [selected]);

  if (game.error) return <Card><CardContent><ErrorText>{(game.error as Error).message}</ErrorText></CardContent></Card>;
  if (!game.data) return <Muted>Loading…</Muted>;
  const g = game.data;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/games" className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2 hidden md:inline-flex" })}><ArrowLeft />Games</Link>
        <h1 className="text-lg font-semibold tracking-tight md:text-xl">
          {teamName(g.homeTeamId)} <span className="tabular-nums">{g.score[0]} – {g.score[1]}</span> {teamName(g.awayTeamId)}
        </h1>
        <span className="text-sm text-muted-foreground">{new Date(g.date).toLocaleDateString()}</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <div className="flex flex-col gap-4 max-lg:contents">
          <video ref={videoRef} src={g.videoUrl} controls playsInline preload="metadata" className="sticky top-[calc(3.5rem+3px)] z-20 -mx-3 w-[calc(100%+1.5rem)] max-w-none lg:static lg:mx-0 lg:w-full lg:rounded-xl" />
          {selected && <MomentDetail moment={selected} videoUrl={g.videoUrl} people={byId} players={players} />}
        </div>
        <Card className="gap-3 pb-0">
          <CardHeader>
            <CardTitle>Moments {moments.data && <span className="text-sm font-normal text-muted-foreground">({moments.data.length})</span>}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <NativeSelect value={type} onChange={(e) => setType(e.target.value as MomentType | "")} aria-label="Filter by type" className="flex-1">
              <option value="">All types</option>
              {typeOptions.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
            </NativeSelect>
            <NativeSelect value={playerId} onChange={(e) => setPlayerId(e.target.value)} aria-label="Filter by player" className="flex-1">
              <option value="">All players</option>
              {players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
            </NativeSelect>
          </CardContent>
          <ul className="border-t lg:max-h-[60vh] lg:overflow-auto">
            {moments.data?.map((m) => (
              <li key={m.id}>
              <button
                data-timeline-item={m.id}
                aria-current={m.id === selectedId || undefined}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-3 border-b border-l-[3px] border-l-transparent px-4 py-3 text-left text-sm max-lg:scroll-mb-20 lg:py-2 transition-colors hover:bg-accent/60 focus-visible:-outline-offset-2",
                  m.id === selectedId && "border-l-primary bg-accent",
                  m.status === "wrong" && "text-muted-foreground line-through",
                )}
                onClick={() => seek(m)}
              >
                <span className="w-10 text-xs tabular-nums text-muted-foreground">{fmtTime(m.startSec)}</span>
                <MomentChip type={m.type} label={MOMENT_LABEL[m.type]} />
                <span className="flex-1 truncate">{m.playerId ? byId.get(m.playerId)?.name ?? "?" : "Unassigned"}</span>
                {m.status !== "auto" && <StatusChip status={m.status} />}
              </button>
              </li>
            ))}
          </ul>
          {moments.data?.length === 0 && <Muted role="status" className="px-4 pb-4">No moments match.</Muted>}
          <div className="hidden items-center justify-between gap-2 px-4 pb-3 text-xs text-muted-foreground md:flex">
            {keysOn
              ? <p><Kbd>j</Kbd> / <Kbd>k</Kbd> next / previous · <Kbd>space</Kbd> play / pause</p>
              : <p>Keyboard shortcuts are off</p>}
            {/* Single-letter keys clash with speech input and some screen readers, so they can be turned off */}
            <button className="cursor-pointer whitespace-nowrap underline underline-offset-4 hover:text-foreground" onClick={toggleKeys}>
              {keysOn ? "Turn shortcuts off" : "Turn shortcuts on"}
            </button>
          </div>
        </Card>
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
    <Card>
      <CardHeader>
        <MomentChip type={moment.type} label={MOMENT_LABEL[moment.type]} />
        <h2 className="font-bold">{scorer?.name ?? "Unassigned"}</h2>
        {assist && <span className="text-sm text-muted-foreground">assist: {assist.name}</span>}
        <span className="flex-1 text-xs tabular-nums text-muted-foreground">{fmtTime(moment.startSec)}</span>
        {config.features.clipDownload && (
          // Stand-in: a media-fragment link to the clip range. A real build would cut the clip server-side.
          <a className={buttonVariants({ variant: "outline", size: "sm" })} href={`${videoUrl}#t=${moment.startSec},${moment.endSec}`} target="_blank" rel="noreferrer">
            <ExternalLink />Open clip
          </a>
        )}
      </CardHeader>
      {(isCoach || showNotes) && (
        <CardContent className="flex flex-col gap-4">
          {isCoach && <FixMoment moment={moment} players={players} />}
          {showNotes && <Notes moment={moment} people={people} players={players} />}
        </CardContent>
      )}
    </Card>
  );
}

function FixMoment({ moment, players }: { moment: Moment; players: User[] }) {
  const qc = useQueryClient();
  const fix = useMutation({
    mutationFn: (body: Partial<Pick<Moment, "type" | "playerId" | "status">>) => api.patch<Moment>(`/moments/${moment.id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["moments", moment.gameId] }),
  });
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-3">
      <span className="text-sm font-medium">Fix</span>
      <NativeSelect value={moment.type} onChange={(e) => fix.mutate({ type: e.target.value as MomentType })} aria-label="Moment type" className="h-8">
        {MOMENT_TYPES.map((t) => <option key={t} value={t}>{MOMENT_LABEL[t]}</option>)}
      </NativeSelect>
      <NativeSelect value={moment.playerId ?? ""} onChange={(e) => fix.mutate({ playerId: e.target.value || null })} aria-label="Player" className="h-8">
        <option value="">Unassigned</option>
        {players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
      </NativeSelect>
      {moment.status === "wrong"
        ? <Button variant="outline" size="sm" onClick={() => fix.mutate({ status: "fixed" })}><RotateCcw />Restore</Button>
        : <Button variant="outline" size="sm" onClick={() => fix.mutate({ status: "wrong" })}><XCircle />Mark wrong</Button>}
      {fix.error && <ErrorText>{(fix.error as Error).message}</ErrorText>}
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
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Coach notes</h3>
      {notes.data?.length === 0 && <Muted>No notes.</Muted>}
      {notes.data?.map((n) => (
        <div key={n.id} className="rounded-lg border bg-background px-3 py-2 text-sm">
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{people.get(n.authorId)?.name ?? "Coach"}</span>
            {" → "}{n.audience === "team" ? "team" : people.get(n.audience.playerId)?.name}
          </div>
          <div>{n.text}</div>
        </div>
      ))}
      {user.role === "coach" && (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) add.mutate(); }}>
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note…" className="min-w-48 flex-1" aria-label="Note" />
          <NativeSelect value={audience} onChange={(e) => setAudience(e.target.value)} aria-label="Share with">
            <option value="team">Whole team</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </NativeSelect>
          <Button disabled={add.isPending}><Send />Add</Button>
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
    <Card>
      <CardHeader><CardTitle>Per-player summary</CardTitle></CardHeader>
      <CardContent>
        {summary.data?.map((t) => (
          <Table key={t.teamId}>
            <TableHeader>
              <TableRow><TableHead>#</TableHead><TableHead>Player</TableHead><TableHead className="text-right">Made shots</TableHead><TableHead className="text-right">Assists</TableHead><TableHead className="text-right">Rebounds</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {t.players.map((r) => (
                <TableRow key={r.player.id}>
                  <TableCell className="text-muted-foreground tabular-nums">{r.player.jersey}</TableCell>
                  <TableCell className="font-medium">{r.player.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.madeShots}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.assists}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.rebounds}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ))}
      </CardContent>
    </Card>
  );
}
