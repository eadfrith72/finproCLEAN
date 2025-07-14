"""
Email service using AWS SES for sending transactional emails.
"""
import logging
from typing import Optional, Dict, Any, List
from pathlib import Path
import os
from datetime import datetime, timedelta

import boto3
from botocore.exceptions import ClientError, NoCredentialsError
from jinja2 import Environment, FileSystemLoader, Template
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from app.core.config import settings
from app.models.user import User
from app.models.firm import Firm, FirmInvitation

logger = logging.getLogger(__name__)


class EmailService:
    """Service for sending emails via AWS SES."""
    
    def __init__(self):
        """Initialize the email service with AWS SES client."""
        try:
            # Check if AWS credentials are configured
            if settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY:
                self.ses_client = boto3.client(
                    'ses',
                    region_name=settings.AWS_REGION,
                    aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                    aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY
                )
            else:
                logger.warning("AWS credentials not configured. Email service in mock mode.")
                self.ses_client = None
            
            # Set up Jinja2 template environment
            template_dir = Path(__file__).parent.parent / "templates" / "emails"
            self.template_env = Environment(
                loader=FileSystemLoader(str(template_dir)),
                autoescape=True
            )
            
            self.sender_email = settings.AWS_SES_SENDER_EMAIL
            self.sender_name = settings.EMAIL_SENDER_NAME or "FinPro Modern"
            
        except NoCredentialsError:
            logger.error("AWS credentials not found. Email service disabled.")
            self.ses_client = None
    
    def _render_template(self, template_name: str, context: Dict[str, Any]) -> tuple[str, str]:
        """
        Render both HTML and text versions of an email template.
        
        Args:
            template_name: Base name of the template (without extension)
            context: Template context variables
            
        Returns:
            Tuple of (html_content, text_content)
        """
        try:
            html_template = self.template_env.get_template(f"{template_name}.html")
            text_template = self.template_env.get_template(f"{template_name}.txt")
            
            html_content = html_template.render(**context)
            text_content = text_template.render(**context)
            
            return html_content, text_content
        except Exception as e:
            logger.error(f"Error rendering template {template_name}: {e}")
            raise
    
    def _send_email(
        self,
        to_email: str,
        subject: str,
        html_content: str,
        text_content: str,
        reply_to: Optional[str] = None
    ) -> bool:
        """
        Send an email using AWS SES.
        
        Args:
            to_email: Recipient email address
            subject: Email subject
            html_content: HTML version of the email
            text_content: Plain text version of the email
            reply_to: Optional reply-to email address
            
        Returns:
            True if email was sent successfully, False otherwise
        """
        if not self.ses_client:
            # Mock mode - log email to console
            logger.info("=" * 60)
            logger.info("📧 MOCK EMAIL (AWS SES not configured)")
            logger.info("=" * 60)
            logger.info(f"TO: {to_email}")
            logger.info(f"SUBJECT: {subject}")
            logger.info(f"REPLY-TO: {reply_to or 'N/A'}")
            logger.info("-" * 60)
            logger.info("HTML PREVIEW:")
            logger.info(html_content[:500] + "..." if len(html_content) > 500 else html_content)
            logger.info("-" * 60)
            logger.info("TEXT VERSION:")
            logger.info(text_content[:500] + "..." if len(text_content) > 500 else text_content)
            logger.info("=" * 60)
            return True  # Simulate successful send
        
        try:
            # Create message
            message = MIMEMultipart('alternative')
            message['Subject'] = subject
            message['From'] = f"{self.sender_name} <{self.sender_email}>"
            message['To'] = to_email
            
            if reply_to:
                message['Reply-To'] = reply_to
            
            # Add parts
            text_part = MIMEText(text_content, 'plain')
            html_part = MIMEText(html_content, 'html')
            
            message.attach(text_part)
            message.attach(html_part)
            
            # Send email
            response = self.ses_client.send_raw_email(
                Source=message['From'],
                Destinations=[to_email],
                RawMessage={'Data': message.as_string()}
            )
            
            logger.info(f"Email sent successfully to {to_email}. MessageId: {response['MessageId']}")
            return True
            
        except ClientError as e:
            error_code = e.response['Error']['Code']
            error_message = e.response['Error']['Message']
            
            if error_code == 'MessageRejected':
                logger.error(f"Email rejected by AWS SES: {error_message}")
            elif error_code == 'MailFromDomainNotVerified':
                logger.error(f"Sender email domain not verified in AWS SES: {self.sender_email}")
            else:
                logger.error(f"AWS SES error: {error_code} - {error_message}")
            
            return False
        except Exception as e:
            logger.error(f"Unexpected error sending email: {e}")
            return False
    
    def send_verification_email(self, user: User, firm: Firm) -> bool:
        """
        Send email verification link to a new user.
        
        Args:
            user: User object with email and verification token
            firm: Firm object for branding
            
        Returns:
            True if email was sent successfully
        """
        if not user.email_verification_token:
            logger.error(f"No verification token for user {user.email}")
            return False
        
        verification_url = f"{settings.FRONTEND_URL}/verify-email?token={user.email_verification_token}"
        
        context = {
            "user_name": user.full_name or user.email,
            "firm_name": firm.name,
            "verification_url": verification_url,
            "expires_in_hours": 48,
            "support_email": settings.SUPPORT_EMAIL or "support@finpro.com"
        }
        
        try:
            html_content, text_content = self._render_template("verification", context)
            
            return self._send_email(
                to_email=user.email,
                subject=f"Verify your email for {firm.name}",
                html_content=html_content,
                text_content=text_content
            )
        except Exception as e:
            logger.error(f"Error sending verification email: {e}")
            return False
    
    def send_invitation_email(self, invitation: FirmInvitation, firm: Firm) -> bool:
        """
        Send invitation email to join a firm.
        
        Args:
            invitation: FirmInvitation object with token and details
            firm: Firm object for branding
            
        Returns:
            True if email was sent successfully
        """
        # Calculate expiry
        expires_at = invitation.created_at + timedelta(days=7)
        days_until_expiry = (expires_at - datetime.utcnow()).days
        
        invitation_url = f"{settings.FRONTEND_URL}/accept-invitation?token={invitation.token}"
        
        context = {
            "invitee_name": invitation.first_name,
            "inviter_name": invitation.invited_by_user.full_name if invitation.invited_by_user else "Admin",
            "firm_name": firm.name,
            "role": invitation.role.value,
            "invitation_url": invitation_url,
            "expires_in_days": max(days_until_expiry, 1),
            "support_email": settings.SUPPORT_EMAIL or "support@finpro.com"
        }
        
        try:
            html_content, text_content = self._render_template("invitation", context)
            
            return self._send_email(
                to_email=invitation.email,
                subject=f"You're invited to join {firm.name} on FinPro",
                html_content=html_content,
                text_content=text_content
            )
        except Exception as e:
            logger.error(f"Error sending invitation email: {e}")
            return False
    
    def send_password_reset_email(self, user: User, reset_token: str) -> bool:
        """
        Send password reset email.
        
        Args:
            user: User requesting password reset
            reset_token: Password reset token
            
        Returns:
            True if email was sent successfully
        """
        reset_url = f"{settings.FRONTEND_URL}/reset-password?token={reset_token}"
        
        context = {
            "user_name": user.full_name or user.email,
            "reset_url": reset_url,
            "expires_in_hours": 1,
            "support_email": settings.SUPPORT_EMAIL or "support@finpro.com"
        }
        
        try:
            html_content, text_content = self._render_template("password_reset", context)
            
            return self._send_email(
                to_email=user.email,
                subject="Reset your FinPro password",
                html_content=html_content,
                text_content=text_content
            )
        except Exception as e:
            logger.error(f"Error sending password reset email: {e}")
            return False
    
    def send_welcome_email(self, user: User, firm: Firm) -> bool:
        """
        Send welcome email after successful verification.
        
        Args:
            user: Verified user
            firm: User's firm
            
        Returns:
            True if email was sent successfully
        """
        context = {
            "user_name": user.full_name or user.email,
            "firm_name": firm.name,
            "login_url": f"{settings.FRONTEND_URL}/login",
            "support_email": settings.SUPPORT_EMAIL or "support@finpro.com"
        }
        
        try:
            html_content, text_content = self._render_template("welcome", context)
            
            return self._send_email(
                to_email=user.email,
                subject=f"Welcome to {firm.name} on FinPro",
                html_content=html_content,
                text_content=text_content
            )
        except Exception as e:
            logger.error(f"Error sending welcome email: {e}")
            return False


# Create a singleton instance
email_service = EmailService()