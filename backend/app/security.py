"""Browser protections and safe handling of unexpected errors."""

import logging

from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

logger = logging.getLogger("uvicorn.error")

# Add your server's name here if you open the app from another computer.
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]

# Only this app's own files may run. Injected or foreign scripts are blocked.
CONTENT_SECURITY_POLICY = (
    "default-src 'self'; img-src 'self' data:; object-src 'none';"
    " base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
)
# FastAPI's interactive API page loads its files from a CDN.
DOCS_PATHS = {"/docs", "/redoc"}


def add_security(app):
    # No CORS headers are added, so browsers do not let other sites use the API.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)

    # Added last, so it wraps everything, including rejected hosts.
    @app.middleware("http")
    async def protect(request, call_next):
        try:
            response = await call_next(request)
        except Exception:
            # The details go to the server log, never to the client.
            logger.exception("Unexpected error in %s %s", request.method, request.url.path)
            response = JSONResponse(
                status_code=500,
                content={"detail": "Something went wrong on the server. Please try again."},
            )
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        if request.url.path not in DOCS_PATHS:
            response.headers["Content-Security-Policy"] = CONTENT_SECURITY_POLICY
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response
