from datetime import datetime, timezone
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from drift import DRIFT, drift


class CreateWorkflow(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    enabled: bool


class Workflow(CreateWorkflow):
    id: str
    createdAt: datetime


class Me(BaseModel):
    userId: str


class Error(BaseModel):
    detail: str


app = FastAPI(title="AREA PoC", version="1.0.0")
bearer = HTTPBearer(auto_error=False)
store: dict[str, dict] = {"wf_1": {"id": "wf_1", "name": "Daily digest", "enabled": True, "createdAt": "2026-01-01T00:00:00Z"}}


@app.exception_handler(RequestValidationError)
async def bad_request(_: Request, exc: RequestValidationError):
    return JSONResponse({"detail": str(exc.errors())}, status_code=400)


@app.get("/workflows/{id}", operation_id="getWorkflow", response_model=Workflow, responses={404: {"model": Error}})
def get_workflow(id: str):
    if id not in store:
        raise HTTPException(404, f"Workflow {id} not found")
    return drift(store[id])


@app.post("/workflows", operation_id="createWorkflow", status_code=201, response_model=Workflow, responses={400: {"model": Error}})
def create_workflow(body: CreateWorkflow):
    if DRIFT == "status409":
        raise HTTPException(409, "Workflow already exists")
    w = {"id": f"wf_{len(store) + 1}", **body.model_dump(), "createdAt": datetime.now(timezone.utc).isoformat()}
    store[w["id"]] = w
    return drift(w)


@app.get("/me", operation_id="getMe", response_model=Me, responses={401: {"model": Error}})
def get_me(creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    if creds is None or creds.credentials != "secret-token":
        raise HTTPException(401, "Unauthorized")
    return {"userId": "user_1"}

