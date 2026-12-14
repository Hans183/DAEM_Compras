// PocketBase local desechable. Variables: POCKETBASE_BIN (ejecutable) y PB_SCHEMA (archivo de importación).
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const URL_LOCAL = "http://127.0.0.1:8099";
export const SUPERUSER = { identity: "test@local.test", password: "prueba-local-12345" };

export async function api(method, path, body, token) {
  const response = await fetch(URL_LOCAL + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${JSON.stringify(data)}`);
  return data;
}

export async function startLocalPb({ dir = mkdtempSync(join(tmpdir(), "pb-")) } = {}) {
  const bin = process.env.POCKETBASE_BIN;
  const schema = process.env.PB_SCHEMA;
  if (!bin || !schema) throw new Error("Faltan POCKETBASE_BIN y PB_SCHEMA");

  execFileSync(bin, ["superuser", "upsert", SUPERUSER.identity, SUPERUSER.password, "--dir", dir], { stdio: "ignore" });
  const child = spawn(bin, ["serve", "--http", "127.0.0.1:8099", "--dir", dir], { stdio: "ignore" });
  const stop = () => child.kill();

  try {
    for (let attempt = 0; ; attempt++) {
      try {
        await api("GET", "/api/health");
        break;
      } catch (error) {
        if (attempt > 50) throw error;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    const superToken = (await api("POST", "/api/collections/_superusers/auth-with-password", SUPERUSER)).token;
    const collections = JSON.parse(readFileSync(schema, "utf8"));
    await api("PUT", "/api/collections/import", { collections, deleteMissing: false }, superToken);
    const count = async (collection, filter) => {
      const query = `?perPage=1&filter=${encodeURIComponent(filter)}`;
      return (await api("GET", `/api/collections/${collection}/records${query}`, null, superToken)).totalItems;
    };
    return { dir, url: URL_LOCAL, superToken, count, stop };
  } catch (error) {
    stop();
    throw error;
  }
}
