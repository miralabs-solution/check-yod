import { createServiceRoleClient, type TypedSupabaseClient } from "@nab-toh/db";

let cachedClient: TypedSupabaseClient | null = null;

export function getAdminDb(): TypedSupabaseClient {
  if (!cachedClient) {
    cachedClient = createServiceRoleClient();
  }
  return cachedClient;
}
