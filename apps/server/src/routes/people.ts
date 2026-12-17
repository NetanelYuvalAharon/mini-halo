// Auth (mocked), teams, people.
import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import { addMemberBody, createTeamBody, createUserBody, updateTeamBody } from "@halo/shared";
import { canManage, canViewTeam, ensure, notFound, visibleTeamIds } from "../policy";
import { parseBody, type AppEnv, type Deps } from "../context";

export function peopleRoutes({ db, store, mutate }: Deps) {
  const r = new Hono<AppEnv>();

  r.get("/me", (c) => {
    const user = c.get("user");
    return c.json({ user, teams: store.listTeams(visibleTeamIds(user)) });
  });

  // ---- teams
  r.get("/teams", (c) => c.json(store.listTeams(visibleTeamIds(c.get("user")))));

  r.get("/teams/:id", (c) => {
    const team = store.getTeam(c.req.param("id")) ?? notFound();
    ensure(canViewTeam(c.get("user"), team.id));
    return c.json(team);
  });

  r.get("/teams/:id/members", (c) => {
    const id = c.req.param("id");
    ensure(canViewTeam(c.get("user"), id));
    return c.json(store.listTeamMembers(id));
  });

  r.post("/teams", async (c) => {
    const user = c.get("user");
    ensure(canManage(user));
    const body = await parseBody(c, createTeamBody);
    const id = `t-${randomUUID().slice(0, 8)}`;
    const team = mutate({
      actor: user, action: "team.create", entity: "team", entityId: id,
      run: () => {
        db.prepare("INSERT INTO teams (id, name, primary_color, logo_url) VALUES (?, ?, ?, ?)").run(id, body.name, body.primaryColor, body.logoUrl ?? null);
        return store.getTeam(id)!;
      },
      event: { type: "team.changed", teamId: id },
    });
    return c.json(team, 201);
  });

  // branding lives on the team
  r.patch("/teams/:id", async (c) => {
    const user = c.get("user");
    ensure(canManage(user));
    const before = store.getTeam(c.req.param("id")) ?? notFound();
    const body = await parseBody(c, updateTeamBody);
    const team = mutate({
      actor: user, action: "team.update", entity: "team", entityId: before.id, before,
      run: () => {
        db.prepare("UPDATE teams SET name = ?, primary_color = ?, logo_url = ? WHERE id = ?").run(
          body.name ?? before.name, body.primaryColor ?? before.primaryColor,
          body.logoUrl === undefined ? before.logoUrl ?? null : body.logoUrl, before.id,
        );
        return store.getTeam(before.id)!;
      },
      event: { type: "team.changed", teamId: before.id },
    });
    return c.json(team);
  });

  // ---- people
  r.get("/users", (c) => {
    ensure(canManage(c.get("user")));
    return c.json(store.listUsers());
  });

  r.post("/users", async (c) => {
    const user = c.get("user");
    ensure(canManage(user));
    const body = await parseBody(c, createUserBody);
    if (body.teamId && !store.getTeam(body.teamId)) notFound("Team not found");
    const id = `${body.role === "coach" ? "c" : "p"}-${randomUUID().slice(0, 8)}`;
    const created = mutate({
      actor: user, action: "user.create", entity: "user", entityId: id,
      run: () => {
        db.prepare("INSERT INTO users (id, name, role, jersey, position) VALUES (?, ?, ?, ?, ?)").run(id, body.name, body.role, body.jersey ?? null, body.position ?? null);
        if (body.teamId) db.prepare("INSERT INTO memberships (user_id, team_id) VALUES (?, ?)").run(id, body.teamId);
        return store.getUser(id)!;
      },
      event: body.teamId ? { type: "team.changed", teamId: body.teamId } : undefined,
    });
    return c.json(created, 201);
  });

  // "invite a user to a team"
  r.post("/teams/:id/members", async (c) => {
    const user = c.get("user");
    ensure(canManage(user));
    const teamId = c.req.param("id");
    if (!store.getTeam(teamId)) notFound("Team not found");
    const { userId } = await parseBody(c, addMemberBody);
    if (!store.getUser(userId)) notFound("User not found");
    const member = mutate({
      actor: user, action: "team.addMember", entity: "team", entityId: teamId,
      run: () => {
        db.prepare("INSERT OR IGNORE INTO memberships (user_id, team_id) VALUES (?, ?)").run(userId, teamId);
        return store.getUser(userId)!;
      },
      event: { type: "team.changed", teamId },
    });
    return c.json(member, 201);
  });

  return r;
}
