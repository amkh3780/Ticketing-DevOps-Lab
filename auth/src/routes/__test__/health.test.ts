import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../../app';
import { lifecycle } from '../../health';

afterEach(() => jest.restoreAllMocks());

it('reports dependency loss and recovery without failing liveness', async () => {
  await request(app).get('/api/users/readyz').expect(200, { status: 'ready' });
  const connection = mongoose.connection;
  const uri = `mongodb://${connection.host}:${connection.port}/${connection.name}`;
  try {
    await mongoose.disconnect();
    await request(app).get('/api/users/readyz').expect(503, { status: 'not_ready' });
    await request(app).get('/api/users/healthz').expect(200, { status: 'ok' });
    for (const route of ['signin', 'signup']) {
      await request(app).post('/api/users/' + route)
        .send({ email: 'outage@example.invalid', password: 'synthetic-only' })
        .expect(503, { errors: [{ message: 'Service temporarily unavailable' }] });
    }
  } finally {
    await mongoose.connect(uri);
  }
  await request(app).get('/api/users/readyz').expect(200, { status: 'ready' });
});

it('reports not ready while draining even with a connected database', async () => {
  jest.spyOn(lifecycle, 'isDraining').mockReturnValue(true);
  expect(mongoose.connection.readyState).toBe(1);
  await request(app).get('/api/users/readyz').expect(503, { status: 'not_ready' });
  await request(app).get('/api/users/healthz').expect(200);
});

it('does not throttle probes or allocate a session above the business request limit', async () => {
  for (let i = 0; i < 105; i++) {
    const live = await request(app).get('/api/users/healthz').expect(200);
    const ready = await request(app).get('/api/users/readyz').expect(200);
    expect(live.headers['set-cookie']).toBeUndefined();
    expect(ready.headers['set-cookie']).toBeUndefined();
    expect(live.headers['ratelimit-limit']).toBeUndefined();
  }
});
