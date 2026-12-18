import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { DEFAULT_CONFIG, MOMENT_TYPES, mergeConfig, type HaloConfigData, type HaloFeatures, type MomentType } from "@halo/shared";
import { MOMENT_LABEL } from "@halo/shared/client";
import { Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, Checkbox, ErrorText, Label, Muted, NativeSelect } from "@halo/ui";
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
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle as="h1" className="text-lg">Halo configuration</CardTitle>
        <NativeSelect value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Scope">
          <option value="global">Global (all teams)</option>
          {teams.data?.map((t) => <option key={t.id} value={t.id}>Team: {t.name}</option>)}
        </NativeSelect>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm font-semibold">Moment types players may see</legend>
          {isTeam && (
            <Label className="font-normal text-muted-foreground">
              <Checkbox checked={types === undefined}
                onChange={(e) => setDraft({ ...draft, playerMomentTypes: e.target.checked ? undefined : [...inherited.playerMomentTypes] })} />
              Inherit from global ({inherited.playerMomentTypes.map((t) => MOMENT_LABEL[t]).join(", ") || "none"})
            </Label>
          )}
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {MOMENT_TYPES.map((t) => (
              <Label key={t}>
                <Checkbox disabled={isTeam && types === undefined}
                  checked={effective.playerMomentTypes.includes(t)} onChange={() => toggleType(t)} />
                {MOMENT_LABEL[t]}
              </Label>
            ))}
          </div>
          <CardDescription>Coaches and admins always see every type.</CardDescription>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-3 text-sm font-semibold">Features</legend>
          {FEATURES.map(({ key, label }) => {
            const v = draft.features?.[key];
            const value = v === undefined ? (isTeam ? "inherit" : DEFAULT_CONFIG.features[key] ? "on" : "off") : v ? "on" : "off";
            return (
              <label key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span>{label}</span>
                <NativeSelect value={value} onChange={(e) => setFeature(key, e.target.value as "inherit" | "on" | "off")} aria-label={label} className="h-8">
                  {isTeam && <option value="inherit">Inherit ({inherited.features[key] ? "on" : "off"})</option>}
                  <option value="on">On</option>
                  <option value="off">Off</option>
                </NativeSelect>
              </label>
            );
          })}
        </fieldset>
      </CardContent>

      <CardFooter className="border-t pt-5">
        <Button onClick={() => save.mutate()} disabled={save.isPending}>Save</Button>
        {save.isSuccess && <Muted role="status" className="inline-flex items-center gap-1"><Check className="size-4 text-emerald-600" />Saved. Open Halo apps update live.</Muted>}
        {save.error && <ErrorText>{(save.error as Error).message}</ErrorText>}
      </CardFooter>
    </Card>
  );
}
