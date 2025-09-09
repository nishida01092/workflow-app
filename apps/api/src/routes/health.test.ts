import { describe, expect, it, vi } from 'vitest';
import { healthRoutes } from './health';

// Mock logger
vi.mock('../utils/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}));

// Mock container
vi.mock('../config/container', () => ({
  Container: {
    getInstance: vi.fn(() => ({
      getHealthUseCase: vi.fn(() => ({
        checkHealth: vi.fn().mockResolvedValue({
          status: 'healthy',
          version: '1.0.0',
          timestamp: new Date().toISOString(),
          services: {
            database: {
              status: 'up',
              latency: 1,
            },
          },
        }),
        getVersion: vi.fn(() => ({
          version: '1.0.0',
          commit: 'abc123',
          buildTime: new Date().toISOString(),
          environment: 'test',
        })),
      })),
    })),
  },
}));

describe('Health Routes', () => {
  describe('GET /health', () => {
    it('should return healthy status when all services are up', async () => {
      const req = new Request('http://localhost/health');
      const res = await healthRoutes.request(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data).toMatchObject({
        status: 'healthy',
        version: '1.0.0',
        timestamp: expect.any(String),
        services: {
          database: {
            status: 'up',
            latency: expect.any(Number),
          },
        },
      });
    });
  });

  describe('GET /version', () => {
    it('should return version information', async () => {
      const req = new Request('http://localhost/version');
      const res = await healthRoutes.request(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data).toMatchObject({
        version: '1.0.0',
        commit: expect.any(String),
        buildTime: expect.any(String),
        environment: expect.any(String),
      });
    });
  });
});
