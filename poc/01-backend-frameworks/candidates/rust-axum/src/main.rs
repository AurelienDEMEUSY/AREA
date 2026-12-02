use std::{collections::HashMap, sync::Arc};

use axum::{extract::State, http::StatusCode, response::IntoResponse, Json};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use utoipa::{OpenApi, ToSchema};
use utoipa_axum::{router::OpenApiRouter, routes};
use validator::Validate;

#[derive(Deserialize, Serialize, ToSchema, Validate)]
struct WorkflowNode {
    #[validate(length(min = 1))]
    #[schema(min_length = 1)]
    id: String,
    #[serde(rename = "type")]
    #[validate(custom(function = "node_type"))]
    #[schema(pattern = "^(trigger|reaction|condition)$")]
    kind: String,
    params: HashMap<String, Value>,
}

// Validation and schema constraints are declared twice (validator + utoipa attributes).
#[derive(Deserialize, Serialize, ToSchema, Validate)]
struct CreateWorkflow {
    #[validate(length(min = 1, max = 100))]
    #[schema(min_length = 1, max_length = 100)]
    name: String,
    #[validate(length(min = 1, max = 20), nested)]
    #[schema(min_items = 1, max_items = 20)]
    nodes: Vec<WorkflowNode>,
}

#[derive(Serialize, ToSchema)]
struct Workflow {
    id: String,
    #[serde(flatten)]
    body: CreateWorkflow,
}

fn node_type(t: &str) -> Result<(), validator::ValidationError> {
    match t {
        "trigger" | "reaction" | "condition" => Ok(()),
        _ => Err(validator::ValidationError::new("enum")),
    }
}

#[utoipa::path(get, path = "/about.json", responses((status = 200, description = "Catalogue")))]
async fn about(State(about): State<Arc<Value>>) -> Json<Value> {
    Json((*about).clone())
}

#[utoipa::path(post, path = "/workflows", request_body = CreateWorkflow, responses((status = 201, body = Workflow)))]
async fn create(Json(body): Json<CreateWorkflow>) -> impl IntoResponse {
    if let Err(e) = body.validate() {
        let issues = serde_json::to_value(&e).unwrap();
        return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "validation_error", "issues": issues })));
    }
    let wf = Workflow { id: uuid::Uuid::new_v4().to_string(), body };
    (StatusCode::CREATED, Json(serde_json::to_value(wf).unwrap()))
}

#[derive(OpenApi)]
#[openapi(info(title = "AREA PoC", version = "1.0"))]
struct ApiDoc;

#[tokio::main]
async fn main() {
    let catalogue: Value = serde_json::from_str(&std::fs::read_to_string("about.json").unwrap()).unwrap();
    let (router, api) = OpenApiRouter::with_openapi(ApiDoc::openapi())
        .routes(routes!(about))
        .routes(routes!(create))
        .with_state(Arc::new(catalogue))
        .split_for_parts();
    let app = router.route("/openapi.json", axum::routing::get(move || async move { Json(api) }));
    let listener = tokio::net::TcpListener::bind("0.0.0.0:8080").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
