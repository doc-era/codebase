#!/usr/bin/env bash

set -euo pipefail

stripe listen \
  --forward-to https://localhost:3030/stripe/webhook \
  --events customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,customer.subscription.trial_will_end,invoice.payment_succeeded,invoice.payment_failed
