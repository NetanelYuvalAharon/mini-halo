import { useQuery } from "@tanstack/react-query";
import type { Role } from "@halo/shared";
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
    <main className="page stack">
      <h1>Sign in to Halo</h1>
      <p className="muted">Mocked sign-in: pick a player or coach.</p>
      {users.isLoading && <p className="muted">Loading…</p>}
      {users.error && <p className="error">Is the API running? {(users.error as Error).message}</p>}
      <div className="picker">
        {[...byTeam].map(([teamId, list]) => (
          <div key={teamId} className="card stack">
            <strong>{teamName(teamId)}</strong>
            {list.map((u) => (
              <button key={u.id} className="btn" onClick={() => onPick(u.id)}>
                {u.name} <span className="muted small">· {u.role}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </main>
  );
}
