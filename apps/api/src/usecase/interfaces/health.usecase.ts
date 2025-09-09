export interface ServiceHealth {
  status: 'up' | 'down';
  latency?: number;
  error?: string;
}

export interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  version: string;
  timestamp: string;
  services: Record<string, ServiceHealth>;
}

export interface VersionInfo {
  version: string;
  commit: string;
  buildTime: string;
  environment: string;
}

export interface IHealthUseCase {
  checkHealth(): Promise<HealthCheckResult>;
  getVersion(): VersionInfo;
}
