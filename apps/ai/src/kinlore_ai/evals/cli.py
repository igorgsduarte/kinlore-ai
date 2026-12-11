"""The kinlore-eval command. See the kinlore-eval skill and docs/RAG_SPEC.md section 6."""

import argparse


def main() -> None:
    parser = argparse.ArgumentParser(prog="kinlore-eval")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("reindex", help="Index the evaluation corpus.")
    retrieval = sub.add_parser("retrieval", help="Run the retrieval evaluation.")
    retrieval.add_argument("--variants", default="vector,hybrid,hybrid_rerank")
    sub.add_parser("redteam", help="Run the prompt-injection evaluation.")
    args = parser.parse_args()
    parser.exit(1, f"'{args.command}' is not implemented yet (M-1 backlog).\n")
