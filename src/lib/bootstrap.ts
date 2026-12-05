import "server-only";
import { db } from "./db";
import { seedCore } from "./seed-core";

let done: Promise<unknown> | null = null;
/** Memastikan data inti (agent & admin bootstrap) ada. Dipanggil sekali per instance. */
export function ensureBootstrap() {
  done ??= seedCore(db as never).catch((e) => {
    done = null;
    console.error("[bootstrap]", e);
  });
  return done;
}
