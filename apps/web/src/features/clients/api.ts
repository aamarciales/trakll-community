import type { Client, ClientCreate, ClientUpdate } from "@timeflow/shared";
import type { Api } from "../../lib/api-client";

export function listClients(api: Api) {
  return api.get<Client[]>("/clients");
}

export function createClient(api: Api, body: ClientCreate) {
  return api.post<Client>("/clients", body);
}

export function updateClient(api: Api, id: string, body: ClientUpdate) {
  return api.patch<Client>(`/clients/${id}`, body);
}

export function archiveClient(api: Api, id: string) {
  return api.del<void>(`/clients/${id}`);
}
