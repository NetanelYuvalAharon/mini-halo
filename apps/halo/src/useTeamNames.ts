import { useQuery } from "@tanstack/react-query";
import { api } from "./session";

export function useTeamNames() {
  const q = useQuery({
    queryKey: ["teams", "names"],
    queryFn: () => api.get<{ id: string; name: string }[]>("/auth/teams"),
    staleTime: Infinity,
  });
  return (id: string) => q.data?.find((t) => t.id === id)?.name ?? id;
}

export function usePeople(teamId: string) {
  return useQuery({
    queryKey: ["members", teamId],
    queryFn: () => api.get<import("@halo/shared").User[]>(`/teams/${teamId}/members`),
  });
}
