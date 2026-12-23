import { buildApp } from "./app.js";
import { loadConfig, loadDotEnv } from "./config.js";

/**
 * API process entry point. The worker is a separate process (src/worker.ts) so the HTTP layer and job
 * execution scale and fail independently: a stuck tool call cannot block health checks.
 */
loadDotEnv();
const config = loadConfig();
const app = await buildApp(config);

const shutdown = async (signal: string) => {
  app.log.info({ signal }, "shutting down");
  try {
    await app.close(); // stops accepting connections, waits for in-flight requests, runs onClose hooks
    process.exit(0);
  } catch (err) {
    app.log.error(err, "error during shutdown");
    process.exit(1);
  }
};
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

await app.listen({ port: config.PORT, host: "0.0.0.0" });
