#!/usr/bin/env bash
# Releases new images to ECS: runs the migrations, then rolls the API service.
# Exits 0 only when the migrations succeeded and the service runs the new revision.
set -euo pipefail

: "${CLUSTER:?}" "${SERVICE:?}" "${MIGRATIONS_FAMILY:?}" "${API_IMAGE:?}" "${MIGRATIONS_IMAGE:?}"

# Registers a copy of the family's latest definition with a new image and prints its ARN,
# so settings changed through Terraform are carried into the release.
register() {
  local family="$1" image="$2" definition
  definition="$(aws ecs describe-task-definition --task-definition "$family" \
    --query taskDefinition --output json |
    jq -c --arg image "$image" '
      .containerDefinitions[0].image = $image
      | del(.taskDefinitionArn, .revision, .status, .requiresAttributes,
            .compatibilities, .registeredAt, .registeredBy)')"
  aws ecs register-task-definition --cli-input-json "$definition" \
    --query taskDefinition.taskDefinitionArn --output text
}

echo "Running migrations with $MIGRATIONS_IMAGE"
migrations="$(register "$MIGRATIONS_FAMILY" "$MIGRATIONS_IMAGE")"
network="$(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].networkConfiguration' --output json)"
task="$(aws ecs run-task --cluster "$CLUSTER" --task-definition "$migrations" \
  --launch-type FARGATE --network-configuration "$network" \
  --query 'tasks[0].taskArn' --output text)"
if [ -z "$task" ] || [ "$task" = "None" ]; then
  echo "The migration task did not start" >&2
  exit 1
fi
aws ecs wait tasks-stopped --cluster "$CLUSTER" --tasks "$task"
code="$(aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$task" \
  --query 'tasks[0].containers[0].exitCode' --output text)"
if [ "$code" != "0" ]; then
  echo "Migrations failed (exit code: $code). Task: $task" >&2
  exit 1
fi

echo "Releasing $API_IMAGE"
api="$(register "$SERVICE" "$API_IMAGE")"
aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" \
  --task-definition "$api" > /dev/null
aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"

# A rolled-back service is also "stable", on the previous revision.
running="$(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].taskDefinition' --output text)"
if [ "$running" != "$api" ]; then
  echo "Release rolled back: the service runs $running instead of $api" >&2
  exit 1
fi
echo "API is running $api"
