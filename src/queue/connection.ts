import { Redis } from "ioredis";

/**
 * BullMQ uses blocking Redis commands (BRPOPLPUSH-style waits) to pick up jobs. ioredis by default gives up on
 * a command after 20 retries and throws; BullMQ requires `maxRetriesPerRequest: null` so a worker blocked on an
 * empty queue keeps waiting instead of crashing. Each Worker/Queue gets its own connection (a blocked connection
 * cannot serve other commands), hence a factory rather than a singleton.
 */
export function createRedis(url: string): Redis {
  return new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: false,
  });
}
