from pydantic_settings import BaseSettings
from typing import Optional, List
import os
import secrets


class Settings(BaseSettings):
    # Database
    database_url: str = os.getenv("DATABASE_URL", "postgresql://finpro:finpro_dev@finpro-db:5432/finpro_modern")
    
    # Security
    secret_key: str = os.getenv("SECRET_KEY", secrets.token_urlsafe(32))
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440  # 24 hours
    refresh_token_expire_days: int = 30
    
    # CORS
    allowed_origins: List[str] = [
        "http://localhost:3000",
        "http://localhost:3001", 
        "http://localhost:3002"
    ]
    
    # Rate Limiting
    rate_limit_requests_per_minute: int = 100
    
    # Email (for invitations and notifications)
    smtp_host: Optional[str] = os.getenv("SMTP_HOST")
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_username: Optional[str] = os.getenv("SMTP_USERNAME")
    smtp_password: Optional[str] = os.getenv("SMTP_PASSWORD")
    smtp_from_email: str = os.getenv("SMTP_FROM_EMAIL", "noreply@finpro.com")
    
    # Application
    app_name: str = "FinPro Modern"
    app_version: str = "2.0.0"
    environment: str = os.getenv("ENVIRONMENT", "development")
    debug: bool = os.getenv("DEBUG", "true").lower() == "true"
    
    # File Upload
    max_upload_size: int = 10 * 1024 * 1024  # 10MB
    upload_directory: str = os.getenv("UPLOAD_DIR", "/tmp/uploads")
    
    # Session Management
    session_timeout_hours: int = 24
    max_sessions_per_user: int = 5
    
    # Security Settings
    password_min_length: int = 8
    password_require_uppercase: bool = True
    password_require_lowercase: bool = True
    password_require_numbers: bool = True
    password_require_special: bool = False
    
    # Firm Limits (can be overridden per firm)
    default_max_clients: int = 50
    default_max_advisers: int = 3
    default_max_storage_mb: int = 1000
    
    # Audit & Compliance
    audit_log_retention_days: int = 2555  # 7 years
    enable_audit_logging: bool = True
    
    class Config:
        env_file = ".env"
        case_sensitive = False


settings = Settings()