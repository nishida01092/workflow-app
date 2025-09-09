import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Workflow App.Api.V1;

@doc("Workflow status")
enum WorkflowStatus {
  draft: "draft",
  active: "active",
  inactive: "inactive",
}

@doc("Node type in workflow")
enum NodeType {
  webhookTrigger: "webhook-trigger",
  resize: "resize",
  formatConvert: "format-convert",
  compress: "compress",
  webhookOutput: "webhook-output",
}

@doc("Execution status")
enum ExecutionStatus {
  queued: "queued",
  processing: "processing",
  completed: "completed",
  failed: "failed",
  cancelled: "cancelled",
}

@doc("Image format types")
enum ImageFormat {
  jpeg: "jpeg",
  png: "png",
  webp: "webp",
}

@doc("Position in workflow canvas")
model Position {
  x: float32;
  y: float32;
}

@doc("Node validation result")
model NodeValidation {
  valid: boolean;
  errors?: string[];
}

@doc("Workflow node definition")
model WorkflowNode {
  id: string;
  type: NodeType;
  position: Position;
  config: Record<unknown>;
  validation?: NodeValidation;
}

@doc("Workflow edge connecting nodes")
model WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

@doc("Workflow configuration")
model WorkflowConfig {
  maxExecutionTime?: int32 = 30000;
  retryAttempts?: int32 = 3;
  webhookSecret?: string;
}

@doc("Workflow definition")
model Workflow {
  id: string;
  name: string;
  description?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  config: WorkflowConfig;
  status: WorkflowStatus;
  createdAt: utcDateTime;
  updatedAt: utcDateTime;
}

@doc("Create workflow request")
model CreateWorkflowRequest {
  name: string;
  description?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  config?: WorkflowConfig;
  status?: WorkflowStatus;
}

@doc("Update workflow request")
model UpdateWorkflowRequest {
  name?: string;
  description?: string;
  nodes?: WorkflowNode[];
  edges?: WorkflowEdge[];
  config?: WorkflowConfig;
  status?: WorkflowStatus;
}

@doc("Trigger data for execution")
model TriggerData {
  type: string;
  payload: Record<unknown>;
  headers?: Record<string>;
}

@doc("Execution step details")
model ExecutionStep {
  nodeId: string;
  status: ExecutionStatus;
  input: unknown;
  output?: unknown;
  error?: string;
  startedAt: utcDateTime;
  completedAt?: utcDateTime;
}

@doc("Execution error details")
model ExecutionError {
  code: string;
  message: string;
  details?: Record<unknown>;
}

@doc("Workflow execution record")
model Execution {
  id: string;
  workflowId: string;
  status: ExecutionStatus;
  trigger: TriggerData;
  steps: ExecutionStep[];
  startedAt: utcDateTime;
  completedAt?: utcDateTime;
  error?: ExecutionError;
}

@doc("Webhook trigger payload")
model WebhookTriggerPayload {
  imageUrl: string;
  metadata?: Record<unknown>;
}

@doc("Resize node configuration")
model ResizeNodeConfig {
  width?: int32;
  height?: int32;
  fit?: "cover" | "contain" | "fill" | "inside" | "outside";
  position?: "center" | "top" | "bottom" | "left" | "right";
  withoutEnlargement?: boolean = true;
}

@doc("Format conversion node configuration")
model FormatConvertNodeConfig {
  format: ImageFormat;
  quality?: int32 = 80;
  progressive?: boolean = false;
}

@doc("Compression node configuration")
model CompressNodeConfig {
  quality?: int32 = 80;
  effort?: int32 = 4;
  lossless?: boolean = false;
}

@doc("Webhook output node configuration")
model WebhookOutputConfig {
  url: string;
  method?: "POST" | "PUT" = "POST";
  headers?: Record<string>;
  includeMetadata?: boolean = true;
}

@doc("Health check response")
model HealthResponse {
  status: "healthy" | "degraded" | "unhealthy";
  version: string;
  timestamp: utcDateTime;
  services: Record<ServiceHealth>;
}

@doc("Service health details")
model ServiceHealth {
  status: "up" | "down";
  latency?: int32;
  error?: string;
}

@doc("Error response")
@error
model ErrorResponse {
  code: string;
  message: string;
  details?: Record<unknown>;
  timestamp: utcDateTime;
}

@doc("Pagination parameters")
model PaginationParams {
  @query page?: int32 = 1;
  @query limit?: int32 = 20;
  @query sortBy?: string;
  @query sortOrder?: "asc" | "desc" = "asc";
}

@doc("Paginated response")
model PaginatedResponse<T> {
  data: T[];
  page: int32;
  limit: int32;
  total: int32;
  totalPages: int32;
}