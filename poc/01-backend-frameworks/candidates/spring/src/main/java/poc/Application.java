package poc;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.io.File;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootApplication
public class Application {
  public static void main(String[] args) {
    SpringApplication.run(Application.class, args);
  }

  public record WorkflowNode(
      @NotNull @Size(min = 1) String id,
      @NotNull @Pattern(regexp = "trigger|reaction|condition") String type,
      @NotNull Map<String, Object> params) {}

  public record CreateWorkflow(
      @NotNull @Size(min = 1, max = 100) String name,
      @NotNull @Size(min = 1, max = 20) List<@Valid @NotNull WorkflowNode> nodes) {}

  public record Workflow(String id, String name, List<WorkflowNode> nodes) {}

  public record FieldIssue(String path, String message) {}

  @RestController
  public static class AppController {
    private final JsonNode about = JsonMapper.builder().build().readTree(new File("about.json"));

    @GetMapping("/about.json")
    public JsonNode about() {
      return about;
    }

    @PostMapping("/workflows")
    @ResponseStatus(HttpStatus.CREATED)
    public Workflow create(@Valid @RequestBody CreateWorkflow body) {
      return new Workflow(UUID.randomUUID().toString(), body.name(), body.nodes());
    }
  }

  @RestControllerAdvice
  public static class Errors {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, Object> invalid(MethodArgumentNotValidException e) {
      var issues = e.getFieldErrors().stream().map(f -> new FieldIssue(f.getField(), f.getDefaultMessage())).toList();
      return Map.of("error", "validation_error", "issues", issues);
    }
  }
}
