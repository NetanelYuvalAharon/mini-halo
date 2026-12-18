import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, UserPlus } from "lucide-react";
import type { Team, User } from "@halo/shared";
import {
  Badge, Button, Card, CardContent, CardHeader, CardTitle, ErrorText, Input, NativeSelect,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@halo/ui";
import { api, useTeams, useUsers } from "../api";

export function TeamsPage() {
  const teams = useTeams();
  const users = useUsers();
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      <h1 className="sr-only">Teams &amp; people</h1>
      <div className="flex flex-col gap-4">
        {teams.data?.map((t) => <TeamCard key={t.id} team={t} users={users.data ?? []} />)}
      </div>
      <div className="flex flex-col gap-4">
        <NewTeam />
        <NewPerson teams={teams.data ?? []} />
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
    <Card className="border-t-4" style={{ borderTopColor: team.primaryColor }} data-team={team.id} role="group" aria-label={team.name}>
      <CardContent className="flex flex-col gap-4">
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Input value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} aria-label="Team name" className="min-w-40 flex-1 font-medium" />
          <Input type="color" value={b.primaryColor} onChange={(e) => setB({ ...b, primaryColor: e.target.value })} aria-label="Primary colour" />
          <Input value={b.logoUrl} onChange={(e) => setB({ ...b, logoUrl: e.target.value })} placeholder="Logo URL" aria-label="Logo URL" />
          <Button disabled={save.isPending}>Save branding</Button>
        </form>
        {save.error && <ErrorText>{(save.error as Error).message}</ErrorText>}
        <Table>
          <TableHeader>
            <TableRow><TableHead>#</TableHead><TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead>Position</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {members.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="text-muted-foreground tabular-nums">{u.jersey ?? ""}</TableCell>
                <TableCell className="font-medium">{u.name}</TableCell>
                <TableCell><Badge variant={u.role === "coach" ? "default" : "secondary"}>{u.role}</Badge></TableCell>
                <TableCell className="text-muted-foreground">{u.position ?? ""}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (invite) addMember.mutate(); }}>
          <NativeSelect value={invite} onChange={(e) => setInvite(e.target.value)} aria-label="Invite user" className="flex-1">
            <option value="">Invite an existing user…</option>
            {others.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
          </NativeSelect>
          <Button variant="outline" disabled={!invite}><UserPlus />Add to team</Button>
        </form>
      </CardContent>
    </Card>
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
    <Card>
      <CardHeader><CardTitle>New team</CardTitle></CardHeader>
      <CardContent>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name" aria-label="Team name" className="flex-1" />
          <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Colour" />
          <Button><Plus />Create</Button>
        </form>
        {create.error && <ErrorText className="mt-2">{(create.error as Error).message}</ErrorText>}
      </CardContent>
    </Card>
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
    <Card>
      <CardHeader><CardTitle>New person</CardTitle></CardHeader>
      <CardContent>
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Name" aria-label="Name" />
          <div className="flex gap-2">
            <NativeSelect value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as "player" | "coach" })} aria-label="Role" className="min-w-28 flex-1">
              <option value="player">Athlete</option><option value="coach">Coach</option>
            </NativeSelect>
            {f.role === "player" && <>
              <Input type="number" min={0} max={99} value={f.jersey} onChange={(e) => setF({ ...f, jersey: e.target.value })} placeholder="#" className="w-16" aria-label="Jersey" />
              <Input value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })} placeholder="Position" className="w-24" aria-label="Position" />
            </>}
          </div>
          <NativeSelect value={f.teamId} onChange={(e) => setF({ ...f, teamId: e.target.value })} aria-label="Team">
            <option value="">No team yet</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </NativeSelect>
          <Button><Plus />Create</Button>
          {create.error && <ErrorText>{(create.error as Error).message}</ErrorText>}
        </form>
      </CardContent>
    </Card>
  );
}
