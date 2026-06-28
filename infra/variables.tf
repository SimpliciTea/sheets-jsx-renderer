variable "project_id" {
  type = string
  description = "Shared GCP project used for Sheets/App Script automation"
}

variable "region" {
  type = string
  description = "Default region for any future regional resources"
  default = "us-west-1"
}