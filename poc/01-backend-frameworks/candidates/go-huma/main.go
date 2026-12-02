package main

import (
	"context"
	"encoding/json"
	"net/http"
	"os"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humago"
	"github.com/google/uuid"
)

type WorkflowNode struct {
	ID     string         `json:"id" minLength:"1"`
	Type   string         `json:"type" enum:"trigger,reaction,condition"`
	Params map[string]any `json:"params"`
}

type CreateWorkflow struct {
	Name  string         `json:"name" minLength:"1" maxLength:"100"`
	Nodes []WorkflowNode `json:"nodes" minItems:"1" maxItems:"20"`
}

type Workflow struct {
	ID string `json:"id"`
	CreateWorkflow
}

type AboutOutput struct{ Body map[string]any }
type CreateInput struct{ Body CreateWorkflow }
type CreateOutput struct{ Body Workflow }

func main() {
	raw, err := os.ReadFile("about.json")
	if err != nil {
		panic(err)
	}
	var about map[string]any
	if err := json.Unmarshal(raw, &about); err != nil {
		panic(err)
	}

	// Huma answers 422 on validation errors; the AREA contract wants 400.
	defaultNewError := huma.NewError
	huma.NewError = func(status int, msg string, errs ...error) huma.StatusError {
		if status == http.StatusUnprocessableEntity {
			status = http.StatusBadRequest
		}
		return defaultNewError(status, msg, errs...)
	}

	mux := http.NewServeMux()
	config := huma.DefaultConfig("AREA PoC", "1.0")
	config.OpenAPIPath = "/openapi" // served as /openapi.json and /openapi.yaml
	config.DocsPath = ""
	api := humago.New(mux, config)

	huma.Get(api, "/about.json", func(ctx context.Context, _ *struct{}) (*AboutOutput, error) {
		return &AboutOutput{Body: about}, nil
	})
	huma.Register(api, huma.Operation{Method: http.MethodPost, Path: "/workflows", DefaultStatus: http.StatusCreated},
		func(ctx context.Context, in *CreateInput) (*CreateOutput, error) {
			return &CreateOutput{Body: Workflow{ID: uuid.NewString(), CreateWorkflow: in.Body}}, nil
		})

	if err := http.ListenAndServe(":8080", mux); err != nil {
		panic(err)
	}
}
