variable "name" {
  description = "Short name used to prefix AWS resources."
  type        = string
  default     = "vocatask"
}

variable "aws_region" {
  description = "AWS region containing the VPC, database, and deployment resources."
  type        = string
  default     = "ap-south-1"
}

variable "github_repository" {
  description = "GitHub repository in owner/name format."
  type        = string
  default     = "Sarabjeet-singh-Grimreaper/VocaTask"
}

variable "github_branch" {
  description = "Branch whose pushes run the deployment pipeline."
  type        = string
  default     = "main"
}

variable "github_connection_arn" {
  description = "ARN of an AVAILABLE AWS CodeConnections GitHub connection."
  type        = string
}

variable "vpc_id" {
  description = "Existing VPC ID shared with the PostgreSQL database."
  type        = string
}

variable "public_subnet_ids" {
  description = "At least two public subnet IDs for the internet-facing load balancer."
  type        = list(string)

  validation {
    condition     = length(var.public_subnet_ids) >= 2
    error_message = "Provide public subnets in at least two Availability Zones."
  }
}

variable "private_subnet_ids" {
  description = "At least two private subnet IDs with NAT or the required VPC endpoints."
  type        = list(string)

  validation {
    condition     = length(var.private_subnet_ids) >= 2
    error_message = "Provide private subnets in at least two Availability Zones."
  }
}

variable "database_security_group_id" {
  description = "Security group attached to the existing PostgreSQL server."
  type        = string
}

variable "database_port" {
  description = "PostgreSQL listener port."
  type        = number
  default     = 5432
}

variable "manage_database_ingress" {
  description = "Add an ingress rule allowing the ECS task security group to reach PostgreSQL."
  type        = bool
  default     = true
}

variable "backend_secret_arns" {
  description = "Secrets Manager ARNs keyed by container environment name; DATABASE_URL and JWT_SECRET_KEY are required."
  type        = map(string)

  validation {
    condition = (
      contains(keys(var.backend_secret_arns), "DATABASE_URL") &&
      contains(keys(var.backend_secret_arns), "JWT_SECRET_KEY")
    )
    error_message = "backend_secret_arns must contain DATABASE_URL and JWT_SECRET_KEY secret ARNs."
  }
}

variable "domain_name" {
  description = "Optional DNS name to serve when an ACM certificate is provided."
  type        = string
  default     = ""
}

variable "acm_certificate_arn" {
  description = "Optional ACM certificate ARN in the same region as the load balancer."
  type        = string
  default     = ""

  validation {
    condition     = var.acm_certificate_arn == "" || var.domain_name != ""
    error_message = "Set domain_name when configuring an ACM certificate."
  }
}

variable "enable_deletion_protection" {
  description = "Protect the application load balancer from accidental deletion."
  type        = bool
  default     = false
}
