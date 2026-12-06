import { readFileSync } from 'fs';
import mongoose from 'mongoose';
import { app } from './app';
import { telemetry } from './observability/runtime';
import { gracefulShutdown } from './observability/shutdown';
import { lifecycle } from './health';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

function assertEnv(names: string[]) {
  const missing = names.filter((n) => !process.env[n]);
  if (missing.length) throw new Error(`Missing env vars: ${missing.join(', ')}`);
}

async function connectMongo(uri: string) {
  const max = 20;
  const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));
  for (let i = 1; i <= max; i++) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 20000,
      } as any);
      console.log('Connected to MongoDB');
      return;
    } catch (err) {
      console.error(`Mongo connect failed (attempt ${i}/${max}):`, (err as Error).message);
      await delay(Math.min(5000, i * 500));
    }
  }
  throw new Error('Mongo connection failed after retries');
}

async function start() {
  process.on('unhandledRejection', (err) => {
    console.error('UNHANDLED REJECTION:', err);
    process.exit(1);
  });
  process.on('uncaughtException', (err) => {
    console.error('UNCAUGHT EXCEPTION:', err);
    process.exit(1);
  });

  if (process.env.JWT_KEY_FILE) {
    if (process.env.JWT_KEY) throw new Error('Choose JWT_KEY or JWT_KEY_FILE, not both');
    const key = readFileSync(process.env.JWT_KEY_FILE, 'utf8').trim();
    if (key.length < 32 || key.length > 4096) throw new Error('JWT key file must contain 32 to 4096 characters');
    process.env.JWT_KEY = key;
  }
  assertEnv(['JWT_KEY', 'MONGO_URI']);

  await connectMongo(process.env.MONGO_URI!);

  const server = app.listen(PORT, () => {
    console.log(`Auth service listening on port ${PORT} !!!`);
  });
  const drain = gracefulShutdown(server, [() => mongoose.disconnect(), () => telemetry?.shutdown()]);
  const shutdown = () => {
    lifecycle.beginDrain();
    drain();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

start().catch((e) => {
  console.error('Fatal startup error:', e);
  process.exit(1);
});
