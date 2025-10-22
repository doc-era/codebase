output "instance_id" {
  description = "ID of the EC2 redirect instance"
  value       = aws_instance.redirect.id
}

output "elastic_ip" {
  description = "Elastic IP address (use this for GoDaddy @ record)"
  value       = aws_eip.redirect.public_ip
}

output "private_ip" {
  description = "Private IP address of the EC2 instance"
  value       = aws_instance.redirect.private_ip
}

output "security_group_id" {
  description = "Security group ID of the EC2 redirect instance"
  value       = aws_security_group.redirect.id
}

output "setup_instructions" {
  description = "Instructions for configuring DNS and monitoring certificate acquisition"
  value       = <<-EOT
    
    ========================================
    EC2 Redirect Instance Setup Instructions
    ========================================
    
    1. Configure GoDaddy DNS:
       - Go to your GoDaddy DNS settings
       - Add/Update an A record for @ (root domain)
       - Point it to: ${aws_eip.redirect.public_ip}
       - Wait 5-10 minutes for DNS propagation
    
    2. Monitor Certificate Acquisition:
       - SSH via AWS Systems Manager Session Manager:
         aws ssm start-session --target ${aws_instance.redirect.id}
       
       - Check acquisition logs:
         tail -f /var/log/certbot-acquire.log
       
       - Check nginx status:
         sudo systemctl status nginx
    
    3. Verify Redirect:
       Once certificate is obtained (usually within 5-10 minutes after DNS propagation):
       
       HTTP test:
         curl -I http://${var.source_domain}
         (Should redirect to https://${var.redirect_target_domain})
       
       HTTPS test:
         curl -I https://${var.source_domain}
         (Should redirect to https://${var.redirect_target_domain})
    
    4. Certificate Auto-Renewal:
       Certbot will automatically renew the certificate every 60 days.
       Renewal cron runs twice daily at 00:00 and 12:00 UTC.
    
    ========================================
    Instance Details:
    - Instance ID: ${aws_instance.redirect.id}
    - Public IP: ${aws_eip.redirect.public_ip}
    - Source Domain: ${var.source_domain}
    - Target Domain: ${var.redirect_target_domain}
    ========================================
  EOT
}

