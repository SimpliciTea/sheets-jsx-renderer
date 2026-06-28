terraform {
  required_version = ">= 1.15.7"

  required_providers {
    google = {
      source = "hashicorp/google"
      version = "~>6.8"
    }
  }
}

provider "google" {
  project = var.project_id
  region = var.region
}

locals {
  required_services = toset([
    "script.googleapis.com",
    "sheets.googleapis.com",
    "drive.googleapis.com",
    "serviceusage.googleapis.com",
    "cloudresourcemanager.googleapis.com",
  ])
}

resource "google_project_service" "required" {
  for_each = local.required_services

  project = var.project_id
  service = each.value

  disable_on_destroy = false
}