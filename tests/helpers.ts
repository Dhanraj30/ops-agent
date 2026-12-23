import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";

/** Builds an app bound to the test database/Redis set up by tests/global-setup.ts. */
export async function testApp(): Promise<FastifyInstance> {
  const config = loadConfig({ ...process.env, NODE_ENV: "test" });
  const app = await buildApp(config);
  await app.ready();
  return app;
}
