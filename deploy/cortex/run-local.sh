#!/usr/bin/env bash
# Run Forge's model servers as local processes, with the exact vLLM args production renders
# from catalogue.yaml, on 127.0.0.1 and port + 10000. For smoke tests and benchmarks before k3s.
#
#   deploy/cortex/run-local.sh start [server ...]   # default: every server in the catalogue
#   deploy/cortex/run-local.sh stop
#   eval "$(deploy/cortex/run-local.sh env)"         # export UTINIX_CORTEX_URL_* for the client
#   make forge-smoke
#
# Needs: a vLLM venv (VLLM_VENV, default ~/llm-prod/serving/.venv) and the pinned weights in
# HF_HOME. Never runs on a box that would drop below the memory floor: it checks first.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CATALOGUE="$ROOT/deploy/cortex/catalogue.yaml"
VLLM_VENV="${VLLM_VENV:-$HOME/llm-prod/serving/.venv}"
STATE="${XDG_RUNTIME_DIR:-/tmp}/utinix-forge"
OFFSET=10000
FLOOR_GIB=30

render() { uv --directory "$ROOT/backend" run --quiet python -m utinix.cortex.manifests "$CATALOGUE" "$@"; }
servers() { uv --directory "$ROOT/backend" run --quiet python -c \
  "import sys;from utinix.cortex.catalogue import load_catalogue as l;c=l(sys.argv[1]);[print(n,s.port,s.memory_limit_gib) for n,s in c.servers.items()]" "$CATALOGUE"; }

avail_gib() { awk '/MemAvailable/ {printf "%d", $2/1048576}' /proc/meminfo; }

start() {
  mkdir -p "$STATE"
  local want=("$@") name port limit
  while read -r name port limit; do
    if ((${#want[@]})) && [[ ! " ${want[*]} " =~ " $name " ]]; then continue; fi
    if [[ -f "$STATE/$name.pid" ]] && kill -0 "$(cat "$STATE/$name.pid")" 2>/dev/null; then
      echo "$name already running"; continue
    fi
    local need=$(( ${limit%.*} + 1 + FLOOR_GIB ))
    if (( $(avail_gib) < need )); then
      echo "refusing to start $name: $(avail_gib) GiB available, needs ${limit} + floor ${FLOOR_GIB}" >&2
      exit 1
    fi
    local args; args="$(render --args "$name")"
    echo "starting $name on 127.0.0.1:$((port + OFFSET))"
    # shellcheck disable=SC2086 # args is a shlex-quoted line from the renderer
    eval "set -- $args"
    HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 VLLM_NO_USAGE_STATS=1 DO_NOT_TRACK=1 \
    VLLM_USE_FLASHINFER_SAMPLER=0 \
      nohup "$VLLM_VENV/bin/vllm" "$@" --host 127.0.0.1 --port "$((port + OFFSET))" \
      >"$STATE/$name.log" 2>&1 &
    echo $! >"$STATE/$name.pid"
    # Start one at a time: vLLM profiles free memory at load, and two loads at once race.
    until curl -sf "http://127.0.0.1:$((port + OFFSET))/health" >/dev/null; do
      if ! kill -0 "$(cat "$STATE/$name.pid")" 2>/dev/null; then
        echo "$name exited; last log lines:" >&2; tail -20 "$STATE/$name.log" >&2; exit 1
      fi
      sleep 5
    done
    echo "$name ready"
  done < <(servers)
}

stop() {
  local f
  for f in "$STATE"/*.pid; do
    [[ -e "$f" ]] || continue
    kill "$(cat "$f")" 2>/dev/null && echo "stopped $(basename "$f" .pid)" || true
    rm -f "$f"
  done
}

env_lines() {
  local name port limit
  while read -r name port limit; do
    echo "export UTINIX_CORTEX_URL_${name^^}=http://127.0.0.1:$((port + OFFSET))"
  done < <(servers)
}

case "${1:-}" in
  start) shift; start "$@" ;;
  stop) stop ;;
  env) env_lines ;;
  *) sed -n '2,10p' "$0"; exit 2 ;;
esac
