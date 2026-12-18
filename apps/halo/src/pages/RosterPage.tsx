import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import {
  Card, CardContent, CardHeader, CardTitle, ErrorText, Muted,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@halo/ui";
import { useSession } from "../session";
import { usePeople } from "../useTeamNames";

/** Coach view: everyone on the team. Each player links to their stats. */
export function RosterPage() {
  const { team } = useSession();
  const people = usePeople(team.id);
  const players = (people.data ?? []).filter((u) => u.role === "player");
  const coaches = (people.data ?? []).filter((u) => u.role === "coach");

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1" className="text-lg">
          Roster {people.data && <span className="text-sm font-normal text-muted-foreground">({players.length})</span>}
        </CardTitle>
        {coaches.length > 0 && <Muted>Staff: {coaches.map((c) => c.name).join(", ")}</Muted>}
      </CardHeader>
      <CardContent>
        {people.error && <ErrorText>{(people.error as Error).message}</ErrorText>}
        {people.isLoading && <Muted>Loading…</Muted>}
        {people.data && players.length === 0 && <Muted>No players on this team yet.</Muted>}
        {players.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead><TableHead>Player</TableHead><TableHead>Position</TableHead>
                <TableHead><span className="sr-only">Stats</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {players.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="tabular-nums text-muted-foreground">{p.jersey ?? "–"}</TableCell>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>{p.position ?? "–"}</TableCell>
                  <TableCell className="text-right">
                    <Link
                      to={`/stats?player=${p.id}`}
                      aria-label={`Stats for ${p.name}`}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-2 text-xs text-muted-foreground hover:text-foreground hover:underline"
                    >
                      Stats <ChevronRight className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
