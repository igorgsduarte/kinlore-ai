"""The kinlore-ai command."""

import argparse

import uvicorn

from kinlore_ai.settings import get_settings


def main() -> None:
    parser = argparse.ArgumentParser(prog="kinlore-ai")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("serve", help="Start the HTTP server (REST, chat and MCP).")
    sub.add_parser("worker", help="Start the job worker.")
    sub.add_parser("seed", help="Load the demo workspace.")
    args = parser.parse_args()

    settings = get_settings()
    match args.command:
        case "serve":
            uvicorn.run(
                "kinlore_ai.api.app:create_app",
                factory=True,
                host=settings.host,
                port=settings.port,
            )
        case "worker" | "seed":
            parser.exit(1, f"'{args.command}' is not implemented yet (M-1 backlog).\n")
        case _:
            parser.error("unknown command")
