import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";

const getRedisUrl = () =>
  process.env.REDIS_URL;

const redisOptions = {
  maxRetriesPerRequest: null,
  connectTimeout: 10000,
  keepAlive: 30000,
  enableReadyCheck: true,
  retryStrategy(times: number) {
    if (times > 20) {
      console.error("❌ Redis retry limit reached, stopping retries");
      return null;
    }
    return Math.min(times * 100, 3000);
  },
};

export class JobQueue {
  private queue: Queue;
  private queueConnection: IORedis;
  private workerConnection?: IORedis;

  constructor(name: string, redisUrl?: string) {
    const url = redisUrl || getRedisUrl();

    this.queueConnection = new IORedis(url!, redisOptions);

    this.queueConnection.on("ready", () =>
      console.log(`✅ Queue Redis ready (${name})`)
    );

    this.queue = new Queue(name, {
      connection: this.queueConnection,
    });
  }

  async add(name: string, data: any) {
    await this.queue.add(name, data);
  }

  process(name: string, handler: (job: any) => Promise<void>) {
    // ✅ SEPARATE connection for Worker
    this.workerConnection = new IORedis(getRedisUrl()!, redisOptions);

    this.workerConnection.on("ready", () =>
      console.log(`✅ Worker Redis ready (${this.queue.name})`)
    );

    new Worker(
      this.queue.name,
      async (job) => {
        if (job.name === name) {
          await handler(job.data);
        }
      },
      {
        connection: this.workerConnection,
      }
    );
  }
}
