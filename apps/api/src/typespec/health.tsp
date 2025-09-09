import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Workflow App.Api.V1;

@tag("Health & Monitoring")
interface Health {
  @doc("Health check endpoint")
  @get
  @route("/health")
  check(): {
    @statusCode statusCode: 200;
    @body health: HealthResponse;
  } | {
    @statusCode statusCode: 503;
    @body health: HealthResponse;
  };

  @doc("Get Prometheus metrics")
  @get
  @route("/metrics")
  metrics(): {
    @statusCode statusCode: 200;
    @header("Content-Type") contentType: "text/plain; version=0.0.4";
    @body metrics: string;
  };

  @doc("Get service version information")
  @get
  @route("/version")
  version(): {
    @statusCode statusCode: 200;
    @body version: {
      version: string;
      commit: string;
      buildTime: utcDateTime;
      environment: string;
    };
  };
}