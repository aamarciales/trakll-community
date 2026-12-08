import type {
  ProjectCreate,
  ProjectUpdate,
  ProjectWithClient,
} from "@timeflow/shared";
import type { Api } from "../../lib/api-client";

export function listProjects(api: Api) {
  return api.get<ProjectWithClient[]>("/projects");
}

export function createProject(api: Api, body: ProjectCreate) {
  return api.post<ProjectWithClient>("/projects", body);
}

export function updateProject(api: Api, id: string, body: ProjectUpdate) {
  return api.patch<ProjectWithClient>(`/projects/${id}`, body);
}

export function archiveProject(api: Api, id: string) {
  return api.del<void>(`/projects/${id}`);
}
