import type { FastifyInstance } from "fastify";
import { z } from "zod";

/**
 * Minimal producer-side API for the heartbeat queue:
 *   POST /jobs/ping      → enqueue, return the job id (202 Accepted: the work happens elsewhere)
 *   GET  /jobs/:id       → job state as BullMQ sees it (waiting | active | completed | failed | delayed)
 * This is the pattern every asynchronous operation in the agent will follow: accept, return an id, poll/observe.
 */
export async function jobRoutes(app: FastifyInstance): Promise<void> {
  app.post("/ping", async (_req, reply) => {
    const job = await app.heartbeatQueue.add("ping", { sentAt: new Date().toISOString() });
    return reply.code(202).send({ id: job.id, queue: job.queueName, state: await job.getState() });
  });

  const Params = z.object({ id: z.string().min(1) });
  app.get("/:id", async (req) => {
    const { id } = Params.parse(req.params);
    const job = await app.heartbeatQueue.getJob(id);
    if (!job) throw app.httpErrors.notFound(`job ${id} not found`);
    const state = await job.getState();
    return {
      id: job.id,
      state,
      attemptsMade: job.attemptsMade,
      data: job.data,
      result: job.returnvalue ?? null,
      failedReason: job.failedReason || null,
      timestamps: { created: job.timestamp, processed: job.processedOn ?? null, finished: job.finishedOn ?? null },
    };
  });
}
