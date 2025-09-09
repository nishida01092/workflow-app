import { beforeAll, afterAll, afterEach, vi } from 'vitest';

// Mock logger to prevent console spam during tests
vi.mock('../utils/logger', () => ({
  Logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}));

// Mock services logger
const mockLoggerInstance = {
  info: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
  debug: vi.fn(),
  child: vi.fn(() => ({
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  })),
};

vi.mock('../services/logger', () => ({
  logger: mockLoggerInstance,
  createLogger: vi.fn(() => mockLoggerInstance),
}));

vi.mock('@/services/logger', () => ({
  logger: mockLoggerInstance,
  createLogger: vi.fn(() => mockLoggerInstance),
}));

// Mock SQLite database
vi.mock('../repository', () => ({
  getSqliteDatabase: vi.fn(() => ({
    prepare: vi.fn(() => ({
      get: vi.fn().mockReturnValue({ 1: 1 }),
    })),
    close: vi.fn(),
  })),
}));

// Mock Queue Manager
vi.mock('../services/queue', () => ({
  QueueManager: {
    getInstance: vi.fn(() => ({
      closeAll: vi.fn().mockResolvedValue(undefined),
      getQueue: vi.fn(),
    })),
  },
}));

// Global test setup
beforeAll(async () => {
  // Setup test environment
  process.env['NODE_ENV'] = 'test';
  process.env['DATABASE_URL'] = ':memory:';
});

afterAll(async () => {
  // Cleanup is handled by mocks
});

afterEach(() => {
  // Clear all mocks after each test
  vi.clearAllMocks();
});
