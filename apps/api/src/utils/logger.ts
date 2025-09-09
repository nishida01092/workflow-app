import { env } from '../config/env';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  [key: string]: unknown;
}

class Logger {
  private levels: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
  };

  private currentLevel: number;

  constructor() {
    this.currentLevel = this.levels[env.LOG_LEVEL];
  }

  private log(
    level: LogLevel,
    message: string | Record<string, unknown>,
    extra?: Record<string, unknown>,
  ) {
    if (this.levels[level] < this.currentLevel) {
      return;
    }

    const entry: LogEntry = {
      level,
      timestamp: new Date().toISOString(),
      message: typeof message === 'string' ? message : JSON.stringify(message),
      ...(typeof message === 'object' ? message : {}),
      ...extra,
    };

    const output =
      env.NODE_ENV === 'production'
        ? JSON.stringify(entry)
        : `[${entry.timestamp}] ${level.toUpperCase()}: ${entry.message || JSON.stringify(message)}`;

    switch (level) {
      case 'error':
        console.error(output);
        break;
      case 'warn':
        console.warn(output);
        break;
      default:
        console.log(output);
    }
  }

  debug(message: string | Record<string, unknown>, extra?: Record<string, unknown>) {
    this.log('debug', message, extra);
  }

  info(message: string | Record<string, unknown>, extra?: Record<string, unknown>) {
    this.log('info', message, extra);
  }

  warn(message: string | Record<string, unknown>, extra?: Record<string, unknown>) {
    this.log('warn', message, extra);
  }

  error(message: string | Record<string, unknown>, extra?: Record<string, unknown>) {
    this.log('error', message, extra);
  }
}

export const logger = new Logger();
