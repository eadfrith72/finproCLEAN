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
    
    # AWS SES Configuration
    AWS_ACCESS_KEY_ID: Optional[str] = os.getenv("AWS_ACCESS_KEY_ID")
    AWS_SECRET_ACCESS_KEY: Optional[str] = os.getenv("AWS_SECRET_ACCESS_KEY")
    AWS_REGION: str = os.getenv("AWS_REGION", "us-east-1")
    AWS_SES_SENDER_EMAIL: str = os.getenv("AWS_SES_SENDER_EMAIL", "noreply@finpro.com")
    AWS_SES_CONFIGURATION_SET: Optional[str] = os.getenv("AWS_SES_CONFIGURATION_SET")
    
    # AWS S3 Configuration for Document Storage
    AWS_S3_BUCKET_NAME: str = os.getenv("AWS_S3_BUCKET_NAME", "finpro-documents")
    AWS_S3_ENDPOINT_URL: Optional[str] = os.getenv("AWS_S3_ENDPOINT_URL")  # For local testing with MinIO
    AWS_S3_REGION: str = os.getenv("AWS_S3_REGION", "us-east-1")
    AWS_S3_USE_SSL: bool = os.getenv("AWS_S3_USE_SSL", "true").lower() == "true"
    AWS_S3_PUBLIC_URL: Optional[str] = os.getenv("AWS_S3_PUBLIC_URL")  # CDN URL if using CloudFront
    
    # Document Storage Settings
    DOCUMENT_STORAGE_PATH: str = os.getenv("DOCUMENT_STORAGE_PATH", "documents")
    TEMPLATE_STORAGE_PATH: str = os.getenv("TEMPLATE_STORAGE_PATH", "templates")
    MAX_DOCUMENT_SIZE_MB: int = int(os.getenv("MAX_DOCUMENT_SIZE_MB", "50"))
    ALLOWED_DOCUMENT_EXTENSIONS: List[str] = [".docx", ".pdf", ".html"]
    DOCUMENT_URL_EXPIRY_HOURS: int = int(os.getenv("DOCUMENT_URL_EXPIRY_HOURS", "24"))
    
    # Email Configuration
    EMAIL_SENDER_NAME: str = os.getenv("EMAIL_SENDER_NAME", "FinPro Modern")
    SUPPORT_EMAIL: str = os.getenv("SUPPORT_EMAIL", "support@finpro.com")
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:3002")
    EMAIL_VERIFICATION_EXPIRE_HOURS: int = 48
    PASSWORD_RESET_EXPIRE_HOURS: int = 1
    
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