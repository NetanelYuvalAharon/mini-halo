import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { Game } from "@halo/shared";
import {
  Button, Card, CardContent, CardHeader, CardTitle, ErrorText, Input, NativeSelect,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@halo/ui";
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
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle as="h1" className="text-lg">Games <span className="text-sm font-normal text-muted-foreground">({rows.length})</span></CardTitle>
          <NativeSelect value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} aria-label="Filter by team">
            <option value="">All teams</option>
            {teams.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </NativeSelect>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Date</TableHead><TableHead>Home</TableHead><TableHead>Away</TableHead><TableHead className="text-right">Score</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((g) => (
                <TableRow key={g.id} className="cursor-pointer" onClick={() => nav(`/games/${g.id}`)}>
                  <TableCell className="text-muted-foreground tabular-nums">
                    <Link to={`/games/${g.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline"
                      aria-label={`${g.date}, ${name(g.homeTeamId)} vs ${name(g.awayTeamId)}`}>{g.date}</Link>
                  </TableCell>
                  <TableCell className="font-medium">{name(g.homeTeamId)}</TableCell>
                  <TableCell className="font-medium">{name(g.awayTeamId)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{g.score[0]}–{g.score[1]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>New game</CardTitle></CardHeader>
        <CardContent>
          <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
            <NativeSelect required value={form.homeTeamId} onChange={(e) => setForm({ ...form, homeTeamId: e.target.value })} aria-label="Home team">
              <option value="">Home team</option>
              {teams.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </NativeSelect>
            <NativeSelect required value={form.awayTeamId} onChange={(e) => setForm({ ...form, awayTeamId: e.target.value })} aria-label="Away team">
              <option value="">Away team</option>
              {teams.data?.filter((t) => t.id !== form.homeTeamId).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </NativeSelect>
            <Input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} aria-label="Date" />
            <Input type="number" min={0} value={form.home} onChange={(e) => setForm({ ...form, home: +e.target.value })} className="w-20" aria-label="Home score" />
            <Input type="number" min={0} value={form.away} onChange={(e) => setForm({ ...form, away: +e.target.value })} className="w-20" aria-label="Away score" />
            <Input required type="url" value={form.videoUrl} onChange={(e) => setForm({ ...form, videoUrl: e.target.value })} className="min-w-64 flex-1" aria-label="Video URL" />
            <Button disabled={create.isPending}><Plus />Create</Button>
          </form>
          {create.error && <ErrorText className="mt-2">{(create.error as Error).message}</ErrorText>}
        </CardContent>
      </Card>
    </div>
  );
}
