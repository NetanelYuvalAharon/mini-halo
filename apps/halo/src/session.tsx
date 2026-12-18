// Session = signed-in user + active team + that team's effective config.
// Live updates are wired here once, for the whole app.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createApi, staleKeys } from "@halo/shared/client";
import type { EffectiveConfig, Team, User } from "@halo/shared";
import { Button, ErrorText, Muted } from "@halo/ui";
import { readableOn } from "./contrast";

export const api = createApi("halo.token");

interface Session {
  user: User;
  team: Team;
  teams: Team[];
  config: EffectiveConfig;
  setTeamId: (id: string) => void;
  signOut: () => void;
  live: boolean;
}
const Ctx = createContext<Session | null>(null);
export const useSession = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession outside SessionProvider");
  return s;
};

export function SessionProvider({ children, onSignOut }: { children: ReactNode; onSignOut: () => void }) {
  const qc = useQueryClient();
  const [teamId, setTeamId] = useState<string | null>(() => localStorage.getItem("halo.team"));
  const [live, setLive] = useState(false);

  const me = useQuery({ queryKey: ["me"], queryFn: () => api.get<{ user: User; teams: Team[] }>("/me") });
  const team = me.data?.teams.find((t) => t.id === teamId) ?? me.data?.teams[0];
  const config = useQuery({
    queryKey: ["config", team?.id],
    queryFn: () => api.get<EffectiveConfig>(`/config/effective/${team!.id}`),
    enabled: !!team,
  });

  // Admin change -> SSE event -> invalidate -> refetch. No reload.
  useEffect(
    () => api.subscribe((e) => staleKeys(e).forEach((queryKey) => qc.invalidateQueries({ queryKey })), setLive),
    [qc],
  );

  // Team branding as a CSS variable
  useEffect(() => {
    if (!team) return;
    const root = document.documentElement.style;
    root.setProperty("--brand", team.primaryColor);
    root.setProperty("--primary-foreground", readableOn(team.primaryColor));
  }, [team]);

  if (me.error)
    return (
      <div className="flex items-center gap-3 p-5">
        <ErrorText>Could not load session: {(me.error as Error).message}</ErrorText>
        <Button variant="outline" size="sm" onClick={onSignOut}>Sign out</Button>
      </div>
    );
  if (!me.data || !team || !config.data) return <Muted className="p-5">Loading…</Muted>;

  return (
    <Ctx.Provider
      value={{
        user: me.data.user, teams: me.data.teams, team, config: config.data, live, signOut: onSignOut,
        setTeamId: (id) => { localStorage.setItem("halo.team", id); setTeamId(id); },
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
