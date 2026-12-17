import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Team, User } from "@halo/shared";
import { api, useTeams, useUsers } from "../api";

export function TeamsPage() {
  const teams = useTeams();
  const users = useUsers();
  return (
    <div className="stack">
      <div className="grid2">
        <div className="stack">
          {teams.data?.map((t) => <TeamCard key={t.id} team={t} users={users.data ?? []} />)}
        </div>
        <div className="stack">
          <NewTeam />
          <NewPerson teams={teams.data ?? []} />
        </div>
      </div>
    </div>
  );
}

function TeamCard({ team, users }: { team: Team; users: User[] }) {
  const qc = useQueryClient();
  const [b, setB] = useState({ name: team.name, primaryColor: team.primaryColor, logoUrl: team.logoUrl ?? "" });
  const save = useMutation({
    mutationFn: () => api.patch<Team>(`/teams/${team.id}`, { ...b, logoUrl: b.logoUrl || null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teams"] }),
  });
  const [invite, setInvite] = useState("");
  const addMember = useMutation({
    mutationFn: () => api.post<User>(`/teams/${team.id}/members`, { userId: invite }),
    onSuccess: () => { setInvite(""); qc.invalidateQueries({ queryKey: ["users"] }); },
  });
  const members = users.filter((u) => u.teamIds.includes(team.id));
  const others = users.filter((u) => u.role !== "admin" && !u.teamIds.includes(team.id));

  return (
    <div className="card stack" style={{ borderTop: `4px solid ${team.primaryColor}` }}>
      <form className="row" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <input value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} aria-label="Team name" style={{ flex: 1 }} />
        <input type="color" value={b.primaryColor} onChange={(e) => setB({ ...b, primaryColor: e.target.value })} aria-label="Primary colour" />
        <input value={b.logoUrl} onChange={(e) => setB({ ...b, logoUrl: e.target.value })} placeholder="Logo URL" aria-label="Logo URL" />
        <button className="btn primary" disabled={save.isPending}>Save branding</button>
      </form>
      {save.error && <p className="error">{(save.error as Error).message}</p>}
      <table>
        <thead><tr><th>#</th><th>Name</th><th>Role</th><th>Position</th></tr></thead>
        <tbody>
          {members.map((u) => <tr key={u.id}><td>{u.jersey ?? ""}</td><td>{u.name}</td><td>{u.role}</td><td>{u.position ?? ""}</td></tr>)}
        </tbody>
      </table>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (invite) addMember.mutate(); }}>
        <select value={invite} onChange={(e) => setInvite(e.target.value)} aria-label="Invite user">
          <option value="">Invite an existing user…</option>
          {others.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
        </select>
        <button className="btn" disabled={!invite}>Add to team</button>
      </form>
    </div>
  );
}

function NewTeam() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#16a34a");
  const create = useMutation({
    mutationFn: () => api.post<Team>("/teams", { name, primaryColor: color }),
    onSuccess: () => { setName(""); qc.invalidateQueries({ queryKey: ["teams"] }); },
  });
  return (
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
      <h3>New team</h3>
      <div className="row">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name" aria-label="Team name" style={{ flex: 1 }} />
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Colour" />
        <button className="btn primary">Create</button>
      </div>
      {create.error && <p className="error">{(create.error as Error).message}</p>}
    </form>
  );
}

function NewPerson({ teams }: { teams: Team[] }) {
  const qc = useQueryClient();
  const empty = { name: "", role: "player" as "player" | "coach", jersey: "", position: "", teamId: "" };
  const [f, setF] = useState(empty);
  const create = useMutation({
    mutationFn: () => api.post<User>("/users", {
      name: f.name, role: f.role, teamId: f.teamId || undefined,
      jersey: f.role === "player" && f.jersey !== "" ? Number(f.jersey) : null,
      position: f.role === "player" ? f.position || null : null,
    }),
    onSuccess: () => { setF(empty); qc.invalidateQueries({ queryKey: ["users"] }); },
  });
  return (
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
      <h3>New person</h3>
      <input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Name" aria-label="Name" />
      <div className="row">
        <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as "player" | "coach" })} aria-label="Role">
          <option value="player">Athlete</option><option value="coach">Coach</option>
        </select>
        {f.role === "player" && <>
          <input type="number" min={0} max={99} value={f.jersey} onChange={(e) => setF({ ...f, jersey: e.target.value })} placeholder="#" style={{ width: 70 }} aria-label="Jersey" />
          <input value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })} placeholder="Position" style={{ width: 90 }} aria-label="Position" />
        </>}
      </div>
      <select value={f.teamId} onChange={(e) => setF({ ...f, teamId: e.target.value })} aria-label="Team">
        <option value="">No team yet</option>
        {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <button className="btn primary">Create</button>
      {create.error && <p className="error">{(create.error as Error).message}</p>}
    </form>
  );
}
