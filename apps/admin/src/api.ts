import { useQuery } from "@tanstack/react-query";
import { createApi } from "@halo/shared/client";
import type { Team, User } from "@halo/shared";

export const api = createApi("halo-admin.token");

export const useTeams = () => useQuery({ queryKey: ["teams"], queryFn: () => api.get<Team[]>("/teams") });
export const useUsers = () => useQuery({ queryKey: ["users"], queryFn: () => api.get<User[]>("/users") });
