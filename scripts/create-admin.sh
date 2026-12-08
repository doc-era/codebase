#!/usr/bin/env bash
# Creates an admin (Super Admin) in an environment's database.
#
# Usage: ./scripts/create-admin.sh hml|prd
#
# The database is only reachable from inside AWS, so this runs a one-off ECS task with the
# image and settings the API is running. The password is hashed on this machine; only the
# hash is sent.
# Needs AWS credentials, jq, and the repository's dependencies installed (pnpm install).
set -euo pipefail

ENVIRONMENT="${1:-}"
case "$ENVIRONMENT" in
  hml | prd) ;;
  *) echo "Usage: $0 hml|prd" >&2; exit 1 ;;
esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export AWS_REGION="${AWS_REGION:-us-east-1}"
CLUSTER="docera-$ENVIRONMENT-cluster"
SERVICE="docera-$ENVIRONMENT-api"

die() { echo "$*" >&2; exit 1; }

read -rp "Admin email: " email
read -rp "First name: " first_name
read -rp "Last name: " last_name
read -rsp "Password (12+ characters): " password; echo
read -rsp "Repeat the password: " repeated; echo

[[ "$email" == *@*.* ]] || die "That is not an email address"
[ "${#first_name}" -ge 2 ] && [ "${#last_name}" -ge 2 ] || die "Names need at least 2 characters"
[ "$password" = "$repeated" ] || die "The passwords do not match"
[ "${#password}" -ge 12 ] || die "The password needs at least 12 characters"

# Through stdin, so the password never shows up in the process list
hash="$(printf '%s' "$password" | (cd "$ROOT/apps/api" && node -e '
  const bcrypt = require("bcrypt");
  process.stdout.write(bcrypt.hashSync(require("fs").readFileSync(0, "utf8"), 10));
'))"
unset password repeated

service="$(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0]' --output json)"
definition="$(jq -r .taskDefinition <<<"$service")"
network="$(jq -c .networkConfiguration <<<"$service")"

# The API image's entrypoint ignores commands and always starts the server, and a task
# cannot override an entrypoint when it is run. So register a copy that replaces it.
admin_definition="$(aws ecs describe-task-definition --task-definition "$definition" \
  --query taskDefinition --output json |
  jq -c --arg family "docera-$ENVIRONMENT-create-admin" '
    .family = $family
    | .containerDefinitions[0].entryPoint = ["sh", "-c", "cd /app/apps/api && exec node -e \"$0\""]
    | del(.containerDefinitions[0].portMappings, .containerDefinitions[0].healthCheck)
    | del(.taskDefinitionArn, .revision, .status, .requiresAttributes,
          .compatibilities, .registeredAt, .registeredBy)')"
log_group="$(jq -r '.containerDefinitions[0].logConfiguration.options."awslogs-group"' <<<"$admin_definition")"
admin_task_definition="$(aws ecs register-task-definition --cli-input-json "$admin_definition" \
  --query taskDefinition.taskDefinitionArn --output text)"

overrides="$(jq -cn --rawfile js "$ROOT/scripts/create-admin.task.js" \
  --arg email "$email" --arg first "$first_name" --arg last "$last_name" --arg hash "$hash" '
  {containerOverrides: [{
    name: "api",
    command: [$js],
    environment: [
      {name: "ADMIN_EMAIL", value: $email},
      {name: "ADMIN_FIRST_NAME", value: $first},
      {name: "ADMIN_LAST_NAME", value: $last},
      {name: "ADMIN_PASSWORD_HASH", value: $hash}
    ]
  }]}')"

echo "Running the task in $CLUSTER..."
task="$(aws ecs run-task --cluster "$CLUSTER" --task-definition "$admin_task_definition" \
  --launch-type FARGATE --network-configuration "$network" --overrides "$overrides" \
  --query 'tasks[0].taskArn' --output text)"
[ -n "$task" ] && [ "$task" != "None" ] || die "The task did not start"

aws ecs wait tasks-stopped --cluster "$CLUSTER" --tasks "$task"
code="$(aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$task" \
  --query 'tasks[0].containers[0].exitCode' --output text)"

aws logs get-log-events --log-group-name "$log_group" --log-stream-name "api/api/${task##*/}" \
  --query 'events[].message' --output text || echo "(could not read the task's log in $log_group)"

[ "$code" = "0" ] || die "Failed (exit code: $code)"
echo "Done."
