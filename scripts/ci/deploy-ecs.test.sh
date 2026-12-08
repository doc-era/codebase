#!/usr/bin/env bash
# Tests deploy-ecs.sh against a fake `aws`, so no AWS account is needed.
set -uo pipefail

SCRIPT="$(cd "$(dirname "$0")" && pwd)/deploy-ecs.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir "$WORK/bin"

cat > "$WORK/bin/aws" <<'FAKE'
#!/usr/bin/env bash
echo "$*" >> "$CALLS"
arg() { # value following the flag $1
  local flag="$1"; shift
  while [ $# -gt 0 ]; do [ "$1" = "$flag" ] && { echo "$2"; return; }; shift; done
}
case "$1 $2" in
  "ecs describe-task-definition")
    family="$(arg --task-definition "$@")"
    echo "{\"family\":\"$family\",\"taskDefinitionArn\":\"arn:old\",\"revision\":1,\"status\":\"ACTIVE\",\"requiresAttributes\":[],\"compatibilities\":[],\"registeredAt\":1,\"registeredBy\":\"x\",\"containerDefinitions\":[{\"name\":\"c\",\"image\":\"old\"}]}" ;;
  "ecs register-task-definition")
    json="$(arg --cli-input-json "$@")"
    family="$(echo "$json" | jq -r .family)"
    echo "$json" > "$REGISTERED/$family.json"
    echo "arn:new:$family" ;;
  "ecs describe-services")
    case "$*" in
      *networkConfiguration*) echo '{"awsvpcConfiguration":{"subnets":["s"]}}' ;;
      *) if [ -n "${FAKE_ROLLBACK:-}" ]; then echo "arn:old"; else echo "arn:new:docera-hml-api"; fi ;;
    esac ;;
  "ecs run-task") echo "arn:task:1" ;;
  "ecs describe-tasks") echo "${FAKE_EXIT_CODE:-0}" ;;
  "ecs update-service"|"ecs wait") : ;;
  *) echo "unexpected aws call: $*" >&2; exit 99 ;;
esac
FAKE
chmod +x "$WORK/bin/aws"

failures=0
check() { # description, command...
  local description="$1"; shift
  if "$@"; then echo "  ok   $description"; else echo "  FAIL $description"; failures=$((failures + 1)); fi
}

run() { # extra env assignments...
  rm -rf "$WORK/registered" "$WORK/calls"
  mkdir "$WORK/registered"
  : > "$WORK/calls"
  env PATH="$WORK/bin:$PATH" CALLS="$WORK/calls" REGISTERED="$WORK/registered" \
    CLUSTER=docera-hml-cluster SERVICE=docera-hml-api MIGRATIONS_FAMILY=docera-hml-migrations \
    API_IMAGE=repo/api:hml-abc MIGRATIONS_IMAGE=repo/migrations:hml-abc "$@" \
    bash "$SCRIPT" > "$WORK/output" 2>&1
  status=$?
}

called() { grep -q "^ecs $1" "$WORK/calls"; }
not_called() { ! called "$1"; }
order() { grep -oE '^ecs (register-task-definition|run-task|update-service)' "$WORK/calls" | awk '{print $2}' | tr '\n' ' '; }
image_of() { jq -r '.containerDefinitions[0].image' "$WORK/registered/$1.json"; }
no_read_only_fields() { jq -e '[has("taskDefinitionArn","revision","status","requiresAttributes","compatibilities","registeredAt","registeredBy")] | any | not' "$WORK/registered/$1.json" > /dev/null; }

echo "successful release"
run
check "exits 0" test "$status" -eq 0
check "migrates before updating the API" test "$(order)" = "register-task-definition run-task register-task-definition update-service "
check "migrations get the new image" test "$(image_of docera-hml-migrations)" = repo/migrations:hml-abc
check "API gets the new image" test "$(image_of docera-hml-api)" = repo/api:hml-abc
check "read-only fields are dropped" no_read_only_fields docera-hml-api

echo "failed migration"
run FAKE_EXIT_CODE=1
check "fails" test "$status" -ne 0
check "leaves the API alone" not_called update-service

echo "migration task that never started"
run FAKE_EXIT_CODE=None
check "fails" test "$status" -ne 0
check "leaves the API alone" not_called update-service

echo "rolled-back release"
run FAKE_ROLLBACK=1
check "fails" test "$status" -ne 0

echo "missing image"
run API_IMAGE=
check "fails" test "$status" -ne 0
check "calls nothing" test ! -s "$WORK/calls"

[ "$failures" -eq 0 ] && echo "all passed" || { echo "$failures failed"; exit 1; }
