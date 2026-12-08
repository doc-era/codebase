#!/usr/bin/env bash
# Tests create-admin.sh against a fake `aws`, so no AWS account is needed.
set -uo pipefail

SCRIPT="$(cd "$(dirname "$0")" && pwd)/create-admin.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir "$WORK/bin"

cat > "$WORK/bin/aws" <<'FAKE'
#!/usr/bin/env bash
echo "$*" >> "$CALLS"
arg() { local flag="$1"; shift; while [ $# -gt 0 ]; do [ "$1" = "$flag" ] && { echo "$2"; return; }; shift; done; }
case "$1 $2" in
  "ecs describe-services") echo '{"taskDefinition":"arn:td:7","networkConfiguration":{"awsvpcConfiguration":{"subnets":["s"]}}}' ;;
  "ecs run-task") arg --overrides "$@" > "$OVERRIDES"; echo "arn:aws:ecs:r:1:task/c/abc123" ;;
  "ecs describe-tasks") echo "${FAKE_EXIT_CODE:-0}" ;;
  "ecs describe-task-definition") echo '{"family":"docera-hml-api","taskDefinitionArn":"arn:td:7","revision":7,"status":"ACTIVE","containerDefinitions":[{"name":"api","image":"repo/api:hml-abc","portMappings":[{"containerPort":3000}],"logConfiguration":{"options":{"awslogs-group":"/ecs/docera-hml/api"}}}]}' ;;
  "ecs register-task-definition") arg --cli-input-json "$@" > "$REGISTERED"; echo "arn:td:admin:1" ;;
  "logs get-log-events") echo "task output" ;;
  "ecs wait") : ;;
  *) echo "unexpected aws call: $*" >&2; exit 99 ;;
esac
FAKE
chmod +x "$WORK/bin/aws"

failures=0
check() { local description="$1"; shift; if "$@"; then echo "  ok   $description"; else echo "  FAIL $description"; failures=$((failures + 1)); fi; }

PASSWORD='s3cret pass-"word"'
run() { # answers (one per line), then env assignments
  local answers="$1"; shift
  : > "$WORK/calls"; : > "$WORK/overrides"; : > "$WORK/registered"
  printf '%s' "$answers" | env PATH="$WORK/bin:$PATH" CALLS="$WORK/calls" OVERRIDES="$WORK/overrides" REGISTERED="$WORK/registered" "$@" \
    bash "$SCRIPT" hml > "$WORK/output" 2>&1
  status=$?
}
answers() { printf 'ana@example.com\nAna\nSouza\n%s\n%s\n' "$1" "${2:-$1}"; }
env_of() { jq -r --arg n "$1" '.containerOverrides[0].environment[] | select(.name == $n) | .value' "$WORK/overrides"; }
not() { ! "$@"; }
hash_matches() {
  (cd "$(dirname "$SCRIPT")/../apps/api" &&
    P="$PASSWORD" H="$(env_of ADMIN_PASSWORD_HASH)" node -e 'process.exit(require("bcrypt").compareSync(process.env.P, process.env.H) ? 0 : 1)')
}

echo "successful run"
run "$(answers "$PASSWORD")"$'\n'
check "exits 0" test "$status" -eq 0
check "passes the email" test "$(env_of ADMIN_EMAIL)" = ana@example.com
check "sends a hash that matches the password" hash_matches
check "never sends the password itself" not grep -qF 's3cret' "$WORK/calls" "$WORK/overrides" "$WORK/registered"
check "never prints the password" not grep -qF 's3cret' "$WORK/output"
check "copies the definition the API is running" grep -q -- 'describe-task-definition --task-definition arn:td:7' "$WORK/calls"
check "replaces the image's entrypoint, which ignores commands" jq -e '.containerDefinitions[0].entryPoint[0:2] == ["sh","-c"]' "$WORK/registered"
check "does not register over the API's family" jq -e '.family == "docera-hml-create-admin" and (has("revision") | not)' "$WORK/registered"
check "runs that definition" grep -q -- 'run-task .*--task-definition arn:td:admin:1' "$WORK/calls"
check "shows the task's output" grep -q 'task output' "$WORK/output"

echo "task fails"
run "$(answers "$PASSWORD")"$'\n' FAKE_EXIT_CODE=1
check "fails" test "$status" -ne 0
check "still shows the task's output" grep -q 'task output' "$WORK/output"

echo "passwords differ"
run "$(answers "$PASSWORD" other-password)"$'\n'
check "fails" test "$status" -ne 0
check "calls nothing" test ! -s "$WORK/calls"

echo "short password"
run "$(answers short)"$'\n'
check "fails" test "$status" -ne 0
check "calls nothing" test ! -s "$WORK/calls"

[ "$failures" -eq 0 ] && echo "all passed" || { echo "$failures failed"; exit 1; }
