// Tiny browser API client shared by both apps. Each app keeps its own token (localStorage key),
// so Admin and Halo can be signed in as different users side by side for the demo.
import type { HaloEvent } from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function createApi(storageKey: string) {
  const getToken = () => localStorage.getItem(storageKey);
  const setToken = (t: string | null) => (t ? localStorage.setItem(storageKey, t) : localStorage.removeItem(storageKey));

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = getToken();
    const res = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? res.statusText);
    return data as T;
  }

  /** Subscribe to server events. EventSource reconnects on its own. */
  function subscribe(onEvent: (e: HaloEvent) => void, onStatus?: (live: boolean) => void) {
    const token = getToken();
    if (!token) return () => {};
    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    es.addEventListener("ready", () => onStatus?.(true));
    es.addEventListener("halo", (m) => onEvent(JSON.parse((m as MessageEvent).data)));
    es.onerror = () => onStatus?.(false);
    return () => es.close();
  }

  return {
    getToken, setToken, subscribe,
    get: <T,>(p: string) => request<T>("GET", p),
    post: <T,>(p: string, b: unknown) => request<T>("POST", p, b),
    put: <T,>(p: string, b: unknown) => request<T>("PUT", p, b),
    patch: <T,>(p: string, b: unknown) => request<T>("PATCH", p, b),
  };
}
export type Api = ReturnType<typeof createApi>;

/**
 * Maps a server event to the query keys that are now stale.
 * Both apps use TanStack Query with these key prefixes.
 */
export function staleKeys(e: HaloEvent): string[][] {
  switch (e.type) {
    case "config.changed":
      return [["config"], ["moments"], ["myMoments"], ["notes"], ["stats"]];
    case "team.changed":
      return [["me"], ["teams"], ["team"], ["members"], ["users"]];
    case "moment.changed":
      return [["moments", e.gameId], ["myMoments"], ["stats"], ["summary", e.gameId]];
    case "note.changed":
      return [["notes", e.momentId]];
    case "game.changed":
      return [["games"]];
  }
}

export const fmtTime = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

export const MOMENT_LABEL: Record<string, string> = { made_shot: "Made shot", assist: "Assist", rebound: "Rebound" };
