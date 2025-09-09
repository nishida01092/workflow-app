import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Workflow App.Api.V1;

@tag("Webhooks")
@route("/webhooks")
interface Webhooks {
  @doc("Trigger workflow execution via webhook")
  @post
  @route("{workflowId}")
  trigger(
    @path workflowId: string,
    @header("X-Webhook-Secret") secret?: string,
    @body payload: WebhookTriggerPayload
  ): {
    @statusCode statusCode: 202;
    @body response: {
      executionId: string;
      message: string;
    };
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  } | {
    @statusCode statusCode: 401;
    @body error: ErrorResponse;
  } | {
    @statusCode statusCode: 400;
    @body error: ErrorResponse;
  } | {
    @statusCode statusCode: 429;
    @header("Retry-After") retryAfter: int32;
    @body error: ErrorResponse;
  };

  @doc("Get webhook URL for a workflow")
  @get
  @route("{workflowId}/url")
  getWebhookUrl(@path workflowId: string): {
    @statusCode statusCode: 200;
    @body response: {
      url: string;
      secret?: string;
      examplePayload: WebhookTriggerPayload;
    };
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  };

  @doc("Regenerate webhook secret")
  @post
  @route("{workflowId}/regenerate-secret")
  regenerateSecret(@path workflowId: string): {
    @statusCode statusCode: 200;
    @body response: {
      secret: string;
    };
  } | {
    @statusCode statusCode: 404;
    @body error: ErrorResponse;
  };
}