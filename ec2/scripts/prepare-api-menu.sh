#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cp "$ROOT/ec2/seed/menu.json" "$ROOT/ec2/api/menu.json"
echo "Copied ec2/seed/menu.json → ec2/api/menu.json"
