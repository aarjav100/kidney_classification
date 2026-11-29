"""
RenalScan – Production Server Entrypoint
Launches the FastAPI application located in app.main.

Usage:
    python server.py
    # or:
    uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
"""

import os
import sys
from pathlib import Path
import uvicorn

# Ensure backend root is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app
from app.config import settings

if __name__ == "__main__":
    port = int(os.environ.get("PORT", settings.PORT))
    print(f"Starting {settings.APP_NAME} on http://0.0.0.0:{port}")
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=port,
        reload=settings.DEBUG,
        log_level="info",
    )
