import { Hono } from 'hono';

export function createTestApp() {
  const app = new Hono();
  return app;
}

export function createMockRequest(path: string, init?: RequestInit): Request {
  return new Request(`http://localhost${path}`, init);
}
