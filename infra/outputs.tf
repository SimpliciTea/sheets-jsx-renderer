output "project_id" {
  value = var.project_id
}

output "enabled_services" {
  value = sort([for service in google_project_service.required : service.service])
}