output "application_url" {
  description = "Public URL for the frontend and API."
  value       = local.app_url
}

output "codepipeline_name" {
  description = "Pipeline to monitor in the AWS CodePipeline console."
  value       = aws_codepipeline.app.name
}

output "ecs_cluster_name" {
  description = "ECS cluster containing the frontend and backend services."
  value       = aws_ecs_cluster.app.name
}

output "frontend_ecr_repository" {
  description = "Frontend ECR repository URI."
  value       = aws_ecr_repository.frontend.repository_url
}

output "backend_ecr_repository" {
  description = "Backend ECR repository URI."
  value       = aws_ecr_repository.backend.repository_url
}
