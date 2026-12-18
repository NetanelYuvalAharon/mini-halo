import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { Game } from "@halo/shared";
import { Badge, Card, CardContent, CardHeader, CardTitle, Muted, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@halo/ui";
import { api, useSession } from "../session";
import { useTeamNames } from "../useTeamNames";

export function GamesPage() {
  const { team } = useSession();
  const nav = useNavigate();
  const name = useTeamNames();
  const games = useQuery({ queryKey: ["games", team.id], queryFn: () => api.get<Game[]>(`/games?teamId=${team.id}`) });

  return (
    <Card>
      <CardHeader><CardTitle as="h1" className="text-lg">Games</CardTitle></CardHeader>
      {/* Phone: one tappable row per game */}
      <ul className="-mb-5 divide-y border-t md:hidden">
        {games.data?.map((g) => {
          const home = g.homeTeamId === team.id;
          const [us, them] = home ? g.score : [g.score[1], g.score[0]];
          return (
            <li key={g.id}>
              <Link to={`/games/${g.id}`} className="flex items-center gap-3 px-5 py-3 active:bg-accent">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{home ? "vs" : "@"} {name(home ? g.awayTeamId : g.homeTeamId)}</div>
                  <div className="text-xs text-muted-foreground">{new Date(g.date).toLocaleDateString()}</div>
                </div>
                <span className="font-semibold tabular-nums">{us}–{them}</span>
                <Badge variant={us > them ? "default" : "secondary"}>{us > them ? "W" : "L"}</Badge>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
      <CardContent className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Date</TableHead><TableHead>Opponent</TableHead><TableHead>Score</TableHead><TableHead><span className="sr-only">Open</span></TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {games.data?.map((g) => {
              const home = g.homeTeamId === team.id;
              const [us, them] = home ? g.score : [g.score[1], g.score[0]];
              const won = us > them;
              return (
                <TableRow key={g.id} className="cursor-pointer" onClick={() => nav(`/games/${g.id}`)}>
                  <TableCell className="text-muted-foreground">{new Date(g.date).toLocaleDateString()}</TableCell>
                  <TableCell className="font-medium">
                    {/* The row is a mouse shortcut; this link is what keyboards and screen readers use */}
                    <Link to={`/games/${g.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                      {home ? "vs" : "@"} {name(home ? g.awayTeamId : g.homeTeamId)}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold tabular-nums">{us}–{them}</span>{" "}
                    <Badge variant={won ? "default" : "secondary"} className="ml-1">{won ? "W" : "L"}</Badge>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    <span className="inline-flex items-center gap-1 text-xs">Watch <ChevronRight className="size-4" /></span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
      {games.isLoading && <Muted className="px-5">Loading…</Muted>}
    </Card>
  );
}
