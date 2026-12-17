# AWS CI/CD deployment

This Terraform configuration deploys the VocaTask frontend and FastAPI backend as separate ECS/Fargate services. CodePipeline watches the configured GitHub branch; CodeBuild runs the existing backend tests and frontend checks, builds both Docker images, pushes immutable commit-tagged images to ECR, and updates the ECS services. The public Application Load Balancer serves the frontend and routes `/api/*` and `/health` to the backend.

PostgreSQL remains external. Terraform adds a security-group rule allowing only the ECS task security group to reach the database port; it does not create, migrate, or delete database resources.

## Prerequisites

- Terraform 1.6+, AWS CLI credentials with permission to provision the resources in `infra/terraform`, and Docker-compatible CodeBuild access.
- An existing VPC containing the database, at least two public subnets for the load balancer, and at least two private subnets for ECS. Private subnets need NAT egress (or suitable VPC endpoints) so tasks can pull ECR images, write logs, and reach any external AI APIs.
- The database must accept connections from the VPC. The supplied database security group must belong to this VPC. If its existing rules already contain the ECS security-group ingress, set `manage_database_ingress = false`.
- Two Secrets Manager secrets in the selected region: one whose secret value is the database URL, and one whose value is a strong, randomly generated JWT signing key. Never put secret values in Terraform variables, Git, or buildspec. The execution role receives read access only to the configured secret ARNs.
- A GitHub CodeConnections connection in this region, authorized in the AWS Console and showing status `AVAILABLE`. Creating a connection alone leaves it `PENDING`; finish the GitHub App installation/authorization in **AWS Console → Developer Tools → Settings → Connections**.

The database URL must use the database's private hostname and port, e.g. `postgresql://USER:PASSWORD@DB_PRIVATE_HOST:5432/DB_NAME`. Do not use `localhost`, a local port-forward, or a developer machine's SSH tunnel. The database security group must allow the ECS task security group on the configured port.

## Configure and provision

1. In GitHub, create/authorize a CodeConnections connection for `Sarabjeet-singh-Grimreaper/VocaTask` and copy its `AVAILABLE` ARN.
2. Create the two Secrets Manager secrets described above. Keep each secret value out of the repository.
3. Copy the example variables file and replace every example value with IDs/ARNs from your AWS account:

   ```powershell
   Copy-Item .\infra\terraform\terraform.tfvars.example .\infra\terraform\terraform.tfvars
   Set-Location .\infra\terraform
   ```

4. Initialize, review the plan, and apply:

   ```powershell
   terraform init
   terraform validate
   terraform plan
   terraform apply
   ```

   Terraform creates the ECS services with desired count zero so it does not try to pull placeholder images. The first successful pipeline run creates and deploys the real images. ECS rolls back failed deployments; CodeBuild waits for each service to stabilize and fails the pipeline if a rollback occurred.

5. In **AWS Console → CodePipeline**, open the generated pipeline and choose **Release change** (or start an execution) once to deploy the current branch. Later pushes to `main` trigger it automatically.
6. Read the Terraform output `application_url`. If a custom domain and ACM certificate were configured, point that domain at the load balancer DNS name before testing HTTPS. Without a certificate, the output uses HTTP; add ACM/TLS before using the public service for production.

For ongoing team use, store Terraform state in a versioned, encrypted S3 bucket with state locking. Do not commit `terraform.tfstate` or `terraform.tfvars`.

## Push a change

From the repository root in PowerShell, commit and push to the configured branch:

```powershell
git add .
git commit -m "Describe the change"
git push origin main
```

GitHub Actions also runs the existing CI workflow on pushes and pull requests. CodePipeline deploys only after the CodeBuild test/build stage succeeds. Check **CodePipeline → execution → CodeBuild logs** if a run fails; the ECS service logs are in `/ecs/vocatask/backend` and `/ecs/vocatask/frontend`.
