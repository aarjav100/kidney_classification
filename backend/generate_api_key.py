"""
generate_api_key.py
-------------------
Generates a new cryptographically secure API key and writes it directly to:
  1. backend/.env (MODEL_API_KEY)
  2. .env (frontend VITE_API_KEY)

Preserves all existing variables in both files.

Usage:
    python backend/generate_api_key.py          # Generates and syncs key automatically
    python backend/generate_api_key.py --verify # Checks if key is set and valid
    python backend/generate_api_key.py --show   # Displays the current key
"""

from __future__ import annotations

import secrets
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
ROOT_DIR = BACKEND_DIR.parent
BACKEND_ENV_PATH = BACKEND_DIR / ".env"
FRONTEND_ENV_PATH = ROOT_DIR / ".env"


def load_env(path: Path) -> dict[str, str]:
    """Parse a .env file into a dict, ignoring blank lines and comments."""
    pairs: dict[str, str] = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, _, v = line.partition("=")
            pairs[k.strip()] = v.strip()
    return pairs


def save_env(path: Path, pairs: dict[str, str]) -> None:
    lines = [f"{k}={v}" for k, v in pairs.items()]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    args = sys.argv[1:]

    backend_env = load_env(BACKEND_ENV_PATH)

    if "--verify" in args:
        key = backend_env.get("MODEL_API_KEY", "")
        if len(key) >= 32:
            print(
                f"[OK] MODEL_API_KEY is active.\n"
                f"     File: {BACKEND_ENV_PATH}\n"
                f"     Prefix: {key[:4]}***{key[-2:]} (length: {len(key)})"
            )
        else:
            print("[MISSING] MODEL_API_KEY is not set or too short. Run without flags to generate.")
            sys.exit(1)
        return

    if "--show" in args:
        key = backend_env.get("MODEL_API_KEY", "")
        if key:
            print(f"Current MODEL_API_KEY: {key}")
        else:
            print("No MODEL_API_KEY found.")
        return

    # Generate new 256-bit secure key
    new_key = secrets.token_hex(32)

    # 1. Update backend/.env
    backend_env["MODEL_API_KEY"] = new_key
    save_env(BACKEND_ENV_PATH, backend_env)

    # 2. Automatically update frontend .env
    frontend_env = load_env(FRONTEND_ENV_PATH)
    frontend_env["VITE_API_KEY"] = new_key
    save_env(FRONTEND_ENV_PATH, frontend_env)

    print(
        f"[OK] New secure API key generated!\n"
        f"     -> Saved to backend/.env (MODEL_API_KEY)\n"
        f"     -> Auto-synced to .env (VITE_API_KEY)\n"
        f"     Prefix: {new_key[:4]}***{new_key[-2:]} | Length: {len(new_key)} characters\n"
        f"     (To view raw key: python backend/generate_api_key.py --show)"
    )


if __name__ == "__main__":
    main()
