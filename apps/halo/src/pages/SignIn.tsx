import { useQuery } from "@tanstack/react-query";
import type { Role } from "@halo/shared";
import { Button, Card, CardContent, CardHeader, CardTitle, ErrorText, Muted } from "@halo/ui";
import { api } from "../session";
import { useTeamNames } from "../useTeamNames";

type PickUser = { id: string; name: string; role: Role; teamIds: string[] };

/** Mocked sign-in: pick a user. The server still checks every request as that user. */
export function SignIn({ onPick }: { onPick: (id: string) => void }) {
  const teamName = useTeamNames();
  const users = useQuery({ queryKey: ["auth-users"], queryFn: () => api.get<PickUser[]>("/auth/users") });
  const byTeam = new Map<string, PickUser[]>();
  for (const u of users.data ?? []) {
    if (u.role === "admin") continue;
    for (const t of u.teamIds) byTeam.set(t, [...(byTeam.get(t) ?? []), u]);
  }
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 p-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sign in to Halo</h1>
        <Muted>Mocked sign-in: pick a player or coach.</Muted>
      </div>
      {users.isLoading && <Muted>Loading…</Muted>}
      {users.error && <ErrorText>Is the API running? {(users.error as Error).message}</ErrorText>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
        {[...byTeam].map(([teamId, list]) => (
          <Card key={teamId}>
            <CardHeader><CardTitle>{teamName(teamId)}</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2">
              {list.map((u) => (
                <Button key={u.id} variant="outline" className="justify-start" onClick={() => onPick(u.id)}>
                  {u.name} <span className="text-xs font-normal text-muted-foreground">· {u.role}</span>
                </Button>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}
