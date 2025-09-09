import "@typespec/http";
import "@typespec/rest";
import "@typespec/openapi3";
import "./models.tsp";
import "./workflows.tsp";
import "./executions.tsp";
import "./webhooks.tsp";
import "./health.tsp";

using TypeSpec.Http;
using TypeSpec.Rest;
using TypeSpec.OpenAPI;

@service({
  title: "workflow-app API",
})
@server("http://localhost:3000", "Local development server")
@server("https://api.workflow-app.com", "Production server")
namespace Workflow App.Api;

@route("/api/v1")
namespace V1 {
  
}