#!/usr/bin/env bash
# Start the VTuber explainer preview server (Range-capable, needed for seeking).
set -e
cd "$(dirname "$0")"
exec python3 serve.py "${1:-8010}"
