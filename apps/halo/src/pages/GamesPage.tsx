import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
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
      <CardHeader><CardTitle className="text-lg">Games</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow><TableHead>Date</TableHead><TableHead>Opponent</TableHead><TableHead>Score</TableHead><TableHead /></TableRow>
          </TableHeader>
          <TableBody>
            {games.data?.map((g) => {
              const home = g.homeTeamId === team.id;
              const [us, them] = home ? g.score : [g.score[1], g.score[0]];
              const won = us > them;
              return (
                <TableRow key={g.id} className="cursor-pointer" onClick={() => nav(`/games/${g.id}`)}>
                  <TableCell className="text-muted-foreground">{new Date(g.date).toLocaleDateString()}</TableCell>
                  <TableCell className="font-medium">{home ? "vs" : "@"} {name(home ? g.awayTeamId : g.homeTeamId)}</TableCell>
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
        {games.isLoading && <Muted>Loading…</Muted>}
      </CardContent>
    </Card>
  );
}
