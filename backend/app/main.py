import asyncio
import logging
import os
import re
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api.routes import auth, contacts, conversations, groups, users
from app.core.config import APP_NAME, ORIGIN
from app.db.session import SessionLocal, initialize
from app.services.expiry import expire_due, sweep
from app.websocket import endpoint


class RedactQuery(logging.Filter):
    def filter(self, record):
        if "token=" in record.getMessage():
            record.msg = re.sub(
                r"token=[^&\s]+", "token=[redacted]", record.getMessage()
            )
            record.args = ()
        return True


@asynccontextmanager
async def lifespan(app):
    for name in ("uvicorn.error", "uvicorn.access", "uvicorn.asgi"):
        logging.getLogger(name).addFilter(RedactQuery())
    initialize()
    expire_due()
    task = asyncio.create_task(sweep())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(title=APP_NAME, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[ORIGIN],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
for routes in (auth, users, contacts, conversations, groups):
    app.include_router(routes.router, prefix="/api")
app.include_router(endpoint.router)


@app.exception_handler(RequestValidationError)
async def invalid(request: Request, error):
    # Never echo the submitted OTP, tokens, or message body.
    return JSONResponse({"detail": error.errors()[0]["msg"]}, status_code=422)


@app.exception_handler(SQLAlchemyError)
async def unavailable(request: Request, error):
    logging.getLogger("uvicorn.error").error(
        "Database operation failed (%s)", type(error).__name__
    )
    return JSONResponse(
        {"detail": "Database unavailable. Please retry."}, status_code=503
    )


@app.get("/health")
def health(response: Response):
    response.headers["Cache-Control"] = "no-store"
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    result = {"status": "ok"}
    # The deployment check compares this public commit ID with the web release.
    revision = os.getenv("RAILWAY_GIT_COMMIT_SHA", "")
    if re.fullmatch(r"[0-9a-f]{40}", revision):
        result["revision"] = revision
    return result
