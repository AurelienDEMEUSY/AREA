using System.ComponentModel.DataAnnotations;
using System.Text.Json.Nodes;

var builder = WebApplication.CreateSlimBuilder(args);
builder.Logging.SetMinimumLevel(LogLevel.Warning);
builder.Services.AddOpenApi();
builder.Services.AddValidation();

var app = builder.Build();
var about = JsonNode.Parse(File.ReadAllText("about.json"))!;

app.MapOpenApi("/openapi.json");
app.MapGet("/about.json", () => about);
app.MapPost("/workflows", (CreateWorkflow body) =>
    TypedResults.Created($"/workflows/{Guid.NewGuid()}", new Workflow(Guid.NewGuid().ToString(), body.Name, body.Nodes)));

app.Run("http://0.0.0.0:8080");

public record WorkflowNode(
    [property: Required, MinLength(1)] string Id,
    [property: Required, AllowedValues("trigger", "reaction", "condition")] string Type,
    [property: Required] Dictionary<string, JsonNode?> Params);

public record CreateWorkflow(
    [property: Required, StringLength(100, MinimumLength = 1)] string Name,
    [property: Required, Length(1, 20)] List<WorkflowNode> Nodes);

public record Workflow(string Id, string Name, List<WorkflowNode> Nodes);
