import "server-only";
import { getProfile } from "./auth";
import { HttpError } from "./http";

export async function requireApiProfile() {
  const p = await getProfile();
  if (!p) throw new HttpError(401, "Faça login para continuar.", "unauthorized");
  return p;
}
