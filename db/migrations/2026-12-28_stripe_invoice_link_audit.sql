CREATE TABLE IF NOT EXISTS stripe_invoice_link_audit (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_email VARCHAR(255) NOT NULL,
  company_id INT NOT NULL,
  stripe_invoice_id VARCHAR(255) NOT NULL,
  action VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_stripe_invoice_link_audit_company (company_id),
  KEY idx_stripe_invoice_link_audit_invoice (stripe_invoice_id),
  KEY idx_stripe_invoice_link_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
