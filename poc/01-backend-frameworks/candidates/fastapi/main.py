import json
import uuid
from typing import Annotated, Any, Literal

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

with open("about.json") as f:
    ABOUT = json.load(f)


class WorkflowNode(BaseModel):
    id: Annotated[str, Field(min_length=1)]
    type: Literal["trigger", "reaction", "condition"]
    params: dict[str, Any]


class CreateWorkflow(BaseModel):
    name: Annotated[str, Field(min_length=1, max_length=100)]
    nodes: Annotated[list[WorkflowNode], Field(min_length=1, max_length=20)]


class Workflow(CreateWorkflow):
    id: str


app = FastAPI(title="AREA PoC", version="1.0")


# FastAPI answers 422 by default; the AREA contract wants 400
@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError):
    return JSONResponse({"error": "validation_error", "issues": exc.errors()}, status_code=400)


@app.get("/about.json")
async def about():
    return ABOUT


@app.post("/workflows", status_code=201, response_model=Workflow)
async def create_workflow(body: CreateWorkflow):
    return Workflow(id=str(uuid.uuid4()), **body.model_dump())
