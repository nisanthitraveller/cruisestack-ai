CREATE TABLE IF NOT EXISTS company_api_usage_daily (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  company_id INT NOT NULL,
  api_path VARCHAR(255) NOT NULL,
  http_method VARCHAR(10) NOT NULL,
  usage_date DATE NOT NULL,
  call_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  first_called_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_called_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uq_company_api_usage_daily (
    company_id,
    api_path,
    http_method,
    usage_date
  ),
  KEY idx_company_api_usage_company_date (company_id, usage_date),
  KEY idx_company_api_usage_path (api_path)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
