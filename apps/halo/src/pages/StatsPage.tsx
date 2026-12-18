import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { Game, PlayerGameStats, User } from "@halo/shared";
import {
  Card, CardContent, CardHeader, CardTitle, ErrorText, Muted, NativeSelect,
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from "@halo/ui";
import { api, useSession } from "../session";
import { usePeople, useTeamNames } from "../useTeamNames";

type Stats = { player: User; teamId: string; games: (Omit<PlayerGameStats, "madeShots" | "assists" | "rebounds"> & Record<"madeShots" | "assists" | "rebounds", number | null>)[] };

export function StatsPage() {
  const { user, team } = useSession();
  const people = usePeople(team.id);
  const players = (people.data ?? []).filter((u) => u.role === "player");
  // In the URL so the roster can link to a player; ignored if they are not on the active team.
  const [params, setParams] = useSearchParams();
  const picked = players.find((p) => p.id === params.get("player"));
  const playerId = user.role === "player" ? user.id : (picked ?? players[0])?.id;

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1" className="text-lg">{user.role === "player" ? "My stats" : "Player stats"}</CardTitle>
        {user.role === "coach" && (
          <NativeSelect value={playerId ?? ""} onChange={(e) => setParams({ player: e.target.value }, { replace: true })} aria-label="Player">
            {players.map((p) => <option key={p.id} value={p.id}>#{p.jersey} {p.name}</option>)}
          </NativeSelect>
        )}
      </CardHeader>
      <CardContent>{playerId && <StatsTable playerId={playerId} teamId={team.id} />}</CardContent>
    </Card>
  );
}

function StatsTable({ playerId, teamId }: { playerId: string; teamId: string }) {
  const teamName = useTeamNames();
  const games = useQuery({ queryKey: ["games", teamId], queryFn: () => api.get<Game[]>(`/games?teamId=${teamId}`) });
  const stats = useQuery({ queryKey: ["stats", playerId, teamId], queryFn: () => api.get<Stats>(`/players/${playerId}/stats?teamId=${teamId}`) });
  if (stats.error) return <ErrorText>{(stats.error as Error).message}</ErrorText>;
  if (!stats.data) return <Muted>Loading…</Muted>;
  const cols = (["madeShots", "assists", "rebounds"] as const).filter((k) => stats.data.games.some((g) => g[k] !== null));
  const label = { madeShots: "Made shots", assists: "Assists", rebounds: "Rebounds" };
  const opp = (gameId: string) => {
    const g = games.data?.find((x) => x.id === gameId);
    return g ? teamName(g.homeTeamId === teamId ? g.awayTeamId : g.homeTeamId) : gameId;
  };
  return (
    <Table>
      <TableHeader>
        <TableRow><TableHead>Game</TableHead>{cols.map((c) => <TableHead key={c} className="text-right">{label[c]}</TableHead>)}</TableRow>
      </TableHeader>
      <TableBody>
        {stats.data.games.map((g) => (
          <TableRow key={g.gameId}>
            <TableCell className="font-medium">vs {opp(g.gameId)}</TableCell>
            {cols.map((c) => <TableCell key={c} className="text-right tabular-nums">{g[c]}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          {cols.map((c) => <TableCell key={c} className="text-right tabular-nums">{stats.data.games.reduce((s, g) => s + (g[c] ?? 0), 0)}</TableCell>)}
        </TableRow>
      </TableFooter>
    </Table>
  );
}
