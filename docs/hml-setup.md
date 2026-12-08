# hml setup: owner steps

Web: `https://hml.docera.kairala.com.br` (Vercel, project `kairala/codebase`, environment `hml`, deploys `dev`).
API: `https://api.hml.docera.kairala.com.br/api` (AWS).

Do these in order.

1. **Certificate.** In ACM, region `us-east-1`, request a certificate for `api.hml.docera.kairala.com.br`.
   Add its validation CNAME in GoDaddy (`kairala.com.br`), wait for "Issued", and put the ARN in
   `acm_certificate_arn` in `terraform/environments/hml/terraform.tfvars`.
2. **Terraform.** The state bucket `docera.terraform.bucket` must exist. In `terraform/environments/hml`,
   run `terraform init`, review `terraform plan`, then `terraform apply`.
3. **API DNS.** CNAME `api.hml.docera` to the `alb_dns_name` output.
4. **RabbitMQ.** Terraform does not create one. Provide a server reachable from the API.
5. **API secret.** In Secrets Manager, fill every key below. The database password Terraform generated is in the
   `docera-hml-db-password` secret. The API task will not start if one is missing,
   and Terraform's placeholder lacks several. Set `FRONTEND_URL=https://hml.docera.kairala.com.br`.

   - `DATABASE_HOST`
   - `DATABASE_PORT`
   - `DATABASE_USERNAME`
   - `DATABASE_PASSWORD`
   - `DATABASE_NAME`
   - `JWT_PRIVATE_KEY`
   - `AWS_S3_BUCKET_NAME`
   - `AWS_REGION`
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - `STRIPE_PUBLISHABLE_KEY`
   - `FROM_EMAIL`
   - `FRONTEND_URL`
   - `ENCRYPTION_KEY`
   - `RABBITMQ_URI`
   - `PDF_SIGNATURE_CERTIFICATE_BASE64`
   - `PDF_SIGNATURE_CERTIFICATE_PASSWORD`
   - `PLATFORM_NAME`
   - `PLATFORM_CONTACT_EMAIL`
   - `ENABLE_REVOCATION_CHECK`
   - `ENABLE_OCSP_CHECK`
   - `ENABLE_CRL_CHECK`
   - `OCSP_TIMEOUT_MS`
   - `CRL_TIMEOUT_MS`
   - `REVOCATION_CHECK_MAX_RETRIES`
   - `CRL_CACHE_ENABLED`
   - `BLOCK_ON_REVOCATION_CHECK_FAILURE`
   - `ENABLE_PADES_LTV`
   - `DOWNLOAD_ROOT_CERTIFICATES`
   - `ICP_BRASIL_ROOT_CERT_URL`
   - `ROOT_CERT_DOWNLOAD_TIMEOUT_MS`
   - `CRON_SECRET_KEY`

6. **Releases.** Run `terraform apply` so the GitHub role may deploy. Add the GitHub secrets
   `AWS_OIDC_ROLE_ARN` (Terraform output `github_actions_role_arn`) and `VERCEL_TOKEN` (create it at
   vercel.com, Account Settings, Tokens, scoped to the `kairala` team). Then push to `dev`, or run the
   "CI and Deploy" workflow by hand on `dev`. It publishes the images, runs the migrations, releases the
   API and then deploys the web.
7. **Stripe (test mode).** Add a webhook to `https://api.hml.docera.kairala.com.br/api/stripe/webhook` for
   `customer.subscription.created`, `.updated`, `.deleted`, `.trial_will_end`,
   `invoice.payment_succeeded` and `invoice.payment_failed`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
8. **Web DNS.** The domain is already attached to the `hml` environment. In GoDaddy add
   `A  hml.docera  76.76.21.21`. The site updates with each release.

**First admin.** Once the API is running, `./scripts/create-admin.sh hml` creates one with the
Super Admin permission set. Create the others from the admin area.

Check: the site loads, you can log in, and a file upload works.
