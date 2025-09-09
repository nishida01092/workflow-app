import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Workflow App.Api.V1;

@doc("Execution filter parameters")
model ExecutionFilterParams extends PaginationParams {
  @query workflowId?: string;
  @query status?: ExecutionStatus;
  @query startDate?: utcDateTime;
  @query endDate?: utcDateTime;
}

@tag("Executions")
@route("/executions")
interface Executions {
  @doc("List executions with filters")
  @get
  list(...ExecutionFilterParams): {
    @statusCode statusCode: 200;
    @body executions: PaginatedResponse<Execution>;
  } | {
    @statusCode statusCode: 400;
    @body error: ErrorResponse;
  };

  @doc("Get execution details")
  @get
  @route("{executionId}")
  get(@path executionId: string): {
    @statusCode statusCode: 200;
    @body execution: Execution;
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  };

  @doc("Cancel a running execution")
  @post
  @route("{executionId}/cancel")
  cancel(@path executionId: string): {
    @statusCode statusCode: 200;
    @body execution: Execution;
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  } | {
    @statusCode statusCode: 409;
    @body error: ErrorResponse;
  };

  @doc("Retry a failed execution")
  @post
  @route("{executionId}/retry")
  retry(@path executionId: string): {
    @statusCode statusCode: 201;
    @body execution: Execution;
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  } | {
    @statusCode statusCode: 409;
    @body error: ErrorResponse;
  };

  @doc("Get execution logs")
  @get
  @route("{executionId}/logs")
  getLogs(
    @path executionId: string,
    @query tail?: int32
  ): {
    @statusCode statusCode: 200;
    @body logs: {
      executionId: string;
      entries: LogEntry[];
    };
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  };
}

@doc("Log entry")
model LogEntry {
  timestamp: utcDateTime;
  level: "debug" | "info" | "warn" | "error";
  nodeId?: string;
  message: string;
  metadata?: Record<unknown>;
}