import { createServiceRoleClient, type TypedSupabaseClient } from "@check-yod/db";

let cachedClient: TypedSupabaseClient | null = null;

export function getAdminDb(): TypedSupabaseClient {
  if (!cachedClient) {
    cachedClient = createServiceRoleClient();
  }
  return cachedClient;
}
