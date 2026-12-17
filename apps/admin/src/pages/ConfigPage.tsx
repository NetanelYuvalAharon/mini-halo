import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_CONFIG, MOMENT_TYPES, mergeConfig, type HaloConfigData, type HaloFeatures, type MomentType } from "@halo/shared";
import { MOMENT_LABEL } from "@halo/shared/client";
import { api, useTeams } from "../api";

const FEATURES: { key: keyof HaloFeatures; label: string }[] = [
  { key: "playerStats", label: "Player stats page" },
  { key: "notesToPlayers", label: "Coach notes visible to players" },
  { key: "clipDownload", label: "Clip download" },
];

/**
 * Global defaults plus per-team overrides. On a team, every field can "inherit" from global.
 * Branding (name, colour, logo) lives on the team: see Teams & people.
 */
export function ConfigPage() {
  const qc = useQueryClient();
  const teams = useTeams();
  const rows = useQuery({ queryKey: ["config", "rows"], queryFn: () => api.get<{ scope: string; data: HaloConfigData }[]>("/config") });
  const [scope, setScope] = useState("global");
  const stored = rows.data?.find((r) => r.scope === scope)?.data ?? {};
  const global = rows.data?.find((r) => r.scope === "global")?.data ?? {};
  const [draft, setDraft] = useState<HaloConfigData>(stored);
  useEffect(() => setDraft(stored), [scope, rows.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: () => api.put<HaloConfigData>(`/config/${scope}`, draft),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["config"] }),
  });

  const isTeam = scope !== "global";
  const inherited = isTeam ? mergeConfig(global, null) : DEFAULT_CONFIG;
  const effective = isTeam ? mergeConfig(global, draft) : mergeConfig(draft, null);
  const types = draft.playerMomentTypes;

  const toggleType = (t: MomentType) => {
    const cur = types ?? inherited.playerMomentTypes;
    setDraft({ ...draft, playerMomentTypes: cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t] });
  };
  const setFeature = (k: keyof HaloFeatures, v: "inherit" | "on" | "off") => {
    const features = { ...draft.features };
    if (v === "inherit") delete features[k];
    else features[k] = v === "on";
    setDraft({ ...draft, features });
  };

  return (
    <div className="card stack" style={{ maxWidth: 720 }}>
      <div className="row">
        <h2 style={{ margin: 0, flex: 1 }}>Halo configuration</h2>
        <select value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Scope">
          <option value="global">Global (all teams)</option>
          {teams.data?.map((t) => <option key={t.id} value={t.id}>Team: {t.name}</option>)}
        </select>
      </div>

      <fieldset className="stack" style={{ border: 0, padding: 0 }}>
        <legend><strong>Moment types players may see</strong></legend>
        {isTeam && (
          <label className="small">
            <input type="checkbox" checked={types === undefined}
              onChange={(e) => setDraft({ ...draft, playerMomentTypes: e.target.checked ? undefined : [...inherited.playerMomentTypes] })} />{" "}
            Inherit from global ({inherited.playerMomentTypes.map((t) => MOMENT_LABEL[t]).join(", ") || "none"})
          </label>
        )}
        <div className="row">
          {MOMENT_TYPES.map((t) => (
            <label key={t}>
              <input type="checkbox" disabled={isTeam && types === undefined}
                checked={effective.playerMomentTypes.includes(t)} onChange={() => toggleType(t)} />{" "}
              {MOMENT_LABEL[t]}
            </label>
          ))}
        </div>
        <span className="muted small">Coaches and admins always see every type.</span>
      </fieldset>

      <fieldset className="stack" style={{ border: 0, padding: 0 }}>
        <legend><strong>Features</strong></legend>
        {FEATURES.map(({ key, label }) => {
          const v = draft.features?.[key];
          const value = v === undefined ? (isTeam ? "inherit" : DEFAULT_CONFIG.features[key] ? "on" : "off") : v ? "on" : "off";
          return (
            <label key={key} className="row">
              <span style={{ width: 260 }}>{label}</span>
              <select value={value} onChange={(e) => setFeature(key, e.target.value as "inherit" | "on" | "off")} aria-label={label}>
                {isTeam && <option value="inherit">Inherit ({inherited.features[key] ? "on" : "off"})</option>}
                <option value="on">On</option>
                <option value="off">Off</option>
              </select>
            </label>
          );
        })}
      </fieldset>

      <div className="row">
        <button className="btn primary" onClick={() => save.mutate()} disabled={save.isPending}>Save</button>
        {save.isSuccess && <span className="muted small">Saved. Open Halo apps update live.</span>}
        {save.error && <span className="error">{(save.error as Error).message}</span>}
      </div>
    </div>
  );
}
