import { WorkflowRepository } from '../repository/workflow.repository';
import { ExecutionRepository } from '../repository/execution.repository';
import { LogRepository } from '../repository/log.repository';
import { JobRepository } from '../repository/job.repository';
import { CredentialRepository } from '../repository/credential.repository';
import { WorkflowUseCase } from '../usecase/workflow.usecase';
import { ExecutionUseCase } from '../usecase/execution.usecase';
import { HealthUseCase } from '../usecase/health.usecase';
import { WorkflowExecutionUseCase } from '../usecase/workflow-execution.usecase';
import { PubSubService } from '../services/pubsub.service';
import { CredentialService, type ICredentialService } from '../services/credential.service';
import type { IWorkflowRepository } from '../repository/interfaces/workflow.repository';
import type { IExecutionRepository } from '../repository/interfaces/execution.repository';
import type { ILogRepository } from '../repository/interfaces/log.repository';
import type { IJobRepository } from '../repository/interfaces/job.repository';
import type { ICredentialRepository } from '../repository/interfaces/credential.repository';
import type { IWorkflowUseCase } from '../usecase/interfaces/workflow.usecase';
import type { IExecutionUseCase } from '../usecase/interfaces/execution.usecase';
import type { IHealthUseCase } from '../usecase/interfaces/health.usecase';
import type { IWorkflowExecutionUseCase } from '../usecase/interfaces/workflow-execution.usecase';
import type { IPubSubService } from '../services/interfaces/pubsub.service';

export class Container {
  private static instance: Container;

  // Infrastructure service instances
  private pubsubService: IPubSubService;
  private credentialService: ICredentialService;

  // Repository instances
  private workflowRepository: IWorkflowRepository;
  private executionRepository: IExecutionRepository;
  private logRepository: ILogRepository;
  private jobRepository: IJobRepository;
  private credentialRepository: ICredentialRepository;

  // Use case instances
  private workflowUseCase: IWorkflowUseCase;
  private executionUseCase: IExecutionUseCase;
  private healthUseCase: IHealthUseCase;
  private workflowExecutionUseCase: IWorkflowExecutionUseCase;

  private constructor() {
    // Initialize repositories
    this.workflowRepository = new WorkflowRepository();
    this.executionRepository = new ExecutionRepository();
    this.logRepository = new LogRepository();
    this.jobRepository = new JobRepository();
    this.credentialRepository = new CredentialRepository();

    // Initialize infrastructure services - Always use Pub/Sub
    this.pubsubService = new PubSubService(this.jobRepository);
    this.credentialService = new CredentialService(this.credentialRepository);

    // Initialize use cases
    this.workflowUseCase = new WorkflowUseCase(
      this.workflowRepository,
      this.executionRepository,
      this.pubsubService,
    );
    this.executionUseCase = new ExecutionUseCase(
      this.executionRepository,
      this.logRepository,
      this.workflowRepository,
      this.pubsubService,
    );
    this.healthUseCase = new HealthUseCase();
    this.workflowExecutionUseCase = new WorkflowExecutionUseCase(
      this.executionRepository,
      this.workflowRepository,
      this.logRepository,
      this.pubsubService,
    );
  }

  static getInstance(): Container {
    if (!this.instance) {
      this.instance = new Container();
    }
    return this.instance;
  }

  // Repository getters
  getWorkflowRepository(): IWorkflowRepository {
    return this.workflowRepository;
  }

  getExecutionRepository(): IExecutionRepository {
    return this.executionRepository;
  }

  getLogRepository(): ILogRepository {
    return this.logRepository;
  }

  getJobRepository(): IJobRepository {
    return this.jobRepository;
  }

  getCredentialRepository(): ICredentialRepository {
    return this.credentialRepository;
  }

  // Use case getters
  getWorkflowUseCase(): IWorkflowUseCase {
    return this.workflowUseCase;
  }

  getExecutionUseCase(): IExecutionUseCase {
    return this.executionUseCase;
  }

  getHealthUseCase(): IHealthUseCase {
    return this.healthUseCase;
  }

  getWorkflowExecutionUseCase(): IWorkflowExecutionUseCase {
    return this.workflowExecutionUseCase;
  }

  // Infrastructure service getters
  getPubSubService(): IPubSubService {
    return this.pubsubService;
  }

  getCredentialService(): ICredentialService {
    return this.credentialService;
  }
}
