import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Workflow App.Api.V1;

@tag("Workflows")
@route("/workflows")
interface Workflows {
  @doc("List all workflows with pagination")
  @get
  list(...PaginationParams): {
    @statusCode statusCode: 200;
    @body workflows: PaginatedResponse<Workflow>;
  } | {
    @statusCode statusCode: 400;
    @body error: ErrorResponse;
  };

  @doc("Create a new workflow")
  @post
  create(@body workflow: CreateWorkflowRequest): {
    @statusCode statusCode: 201;
    @body workflow: Workflow;
  } | {
    @statusCode statusCode: 400;
    @body error: ErrorResponse;
  };

  @doc("Get a single workflow by ID")
  @get
  @route("{workflowId}")
  get(@path workflowId: string): {
    @statusCode statusCode: 200;
    @body workflow: Workflow;
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  };

  @doc("Update a workflow")
  @put
  @route("{workflowId}")
  update(
    @path workflowId: string,
    @body workflow: UpdateWorkflowRequest
  ): {
    @statusCode statusCode: 200;
    @body workflow: Workflow;
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  } | {
    @statusCode statusCode: 400;
    @body error: ErrorResponse;
  };

  @doc("Delete a workflow (soft delete)")
  @delete
  @route("{workflowId}")
  delete(@path workflowId: string): {
    @statusCode statusCode: 204;
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  };

  @doc("Validate workflow configuration")
  @post
  @route("{workflowId}/validate")
  validate(@path workflowId: string): {
    @statusCode statusCode: 200;
    @body result: {
      valid: boolean;
      errors?: string[];
      warnings?: string[];
    };
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  };

  @doc("Duplicate an existing workflow")
  @post
  @route("{workflowId}/duplicate")
  duplicate(
    @path workflowId: string,
    @body request: {
      name: string;
      description?: string;
    }
  ): {
    @statusCode statusCode: 201;
    @body workflow: Workflow;
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  };
}