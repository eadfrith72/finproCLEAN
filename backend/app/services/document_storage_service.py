"""
Document storage service for managing files in AWS S3.
"""
import logging
import mimetypes
import hashlib
import json
from typing import Optional, Dict, Any, BinaryIO, Tuple, List
from datetime import datetime, timedelta
from pathlib import Path
import uuid

import boto3
from botocore.exceptions import ClientError, NoCredentialsError
from botocore.client import Config

from app.core.config import settings

logger = logging.getLogger(__name__)


class DocumentStorageService:
    """Service for storing and retrieving documents from AWS S3."""
    
    def __init__(self):
        """Initialize the S3 client."""
        self.bucket_name = settings.AWS_S3_BUCKET_NAME
        self.s3_client = None
        self.mock_mode = False
        
        try:
            if settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY:
                # Configure S3 client
                s3_config = Config(
                    region_name=settings.AWS_S3_REGION,
                    signature_version='s3v4',
                    retries={
                        'max_attempts': 3,
                        'mode': 'standard'
                    }
                )
                
                self.s3_client = boto3.client(
                    's3',
                    aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                    aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
                    region_name=settings.AWS_S3_REGION,
                    endpoint_url=settings.AWS_S3_ENDPOINT_URL,  # For MinIO/local testing
                    use_ssl=settings.AWS_S3_USE_SSL,
                    config=s3_config
                )
                
                # Ensure bucket exists
                self._ensure_bucket_exists()
            else:
                logger.warning("AWS credentials not configured. Document storage in mock mode.")
                self.mock_mode = True
                
        except NoCredentialsError:
            logger.error("AWS credentials not found. Document storage disabled.")
            self.mock_mode = True
    
    def _ensure_bucket_exists(self):
        """Ensure the S3 bucket exists, create if not."""
        try:
            self.s3_client.head_bucket(Bucket=self.bucket_name)
            logger.info(f"S3 bucket '{self.bucket_name}' verified.")
        except ClientError as e:
            error_code = e.response['Error']['Code']
            if error_code == '404':
                # Bucket doesn't exist, create it
                try:
                    if settings.AWS_S3_REGION == 'us-east-1':
                        self.s3_client.create_bucket(Bucket=self.bucket_name)
                    else:
                        self.s3_client.create_bucket(
                            Bucket=self.bucket_name,
                            CreateBucketConfiguration={'LocationConstraint': settings.AWS_S3_REGION}
                        )
                    logger.info(f"Created S3 bucket '{self.bucket_name}'")
                    
                    # Set bucket policy for secure access
                    self._set_bucket_policy()
                except ClientError as create_error:
                    logger.error(f"Failed to create bucket: {create_error}")
                    raise
            else:
                logger.error(f"Error checking bucket: {e}")
                raise
    
    def _set_bucket_policy(self):
        """Set secure bucket policy."""
        # This is a basic policy - adjust based on your security requirements
        bucket_policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Sid": "DenyInsecureConnections",
                    "Effect": "Deny",
                    "Principal": "*",
                    "Action": "s3:*",
                    "Resource": [
                        f"arn:aws:s3:::{self.bucket_name}/*",
                        f"arn:aws:s3:::{self.bucket_name}"
                    ],
                    "Condition": {
                        "Bool": {
                            "aws:SecureTransport": "false"
                        }
                    }
                }
            ]
        }
        
        try:
            self.s3_client.put_bucket_policy(
                Bucket=self.bucket_name,
                Policy=json.dumps(bucket_policy)
            )
            logger.info("Bucket policy set successfully")
        except ClientError as e:
            logger.warning(f"Could not set bucket policy: {e}")
    
    def _generate_s3_key(self, firm_id: int, file_type: str, filename: str) -> str:
        """
        Generate S3 key with proper folder structure.
        
        Structure: {firm_id}/{file_type}/{year}/{month}/{uuid}_{filename}
        """
        now = datetime.utcnow()
        file_uuid = str(uuid.uuid4())
        
        # Sanitize filename
        safe_filename = "".join(c for c in filename if c.isalnum() or c in '.-_')
        
        return f"{firm_id}/{file_type}/{now.year}/{now.month:02d}/{file_uuid}_{safe_filename}"
    
    def _calculate_file_hash(self, file_content: bytes) -> str:
        """Calculate SHA-256 hash of file content."""
        return hashlib.sha256(file_content).hexdigest()
    
    def upload_document(
        self,
        file_content: bytes,
        filename: str,
        firm_id: int,
        file_type: str = "documents",
        metadata: Optional[Dict[str, str]] = None
    ) -> Tuple[str, str, int]:
        """
        Upload a document to S3.
        
        Args:
            file_content: The file content as bytes
            filename: Original filename
            firm_id: ID of the firm
            file_type: Type of file (documents, templates, etc.)
            metadata: Optional metadata to store with the file
            
        Returns:
            Tuple of (s3_key, file_hash, file_size)
        """
        if self.mock_mode:
            # Mock mode - simulate upload
            file_hash = self._calculate_file_hash(file_content)
            file_size = len(file_content)
            s3_key = self._generate_s3_key(firm_id, file_type, filename)
            
            logger.info(f"MOCK: Would upload {filename} to S3 key: {s3_key}")
            logger.info(f"File size: {file_size} bytes, Hash: {file_hash}")
            
            return s3_key, file_hash, file_size
        
        try:
            # Generate S3 key
            s3_key = self._generate_s3_key(firm_id, file_type, filename)
            
            # Calculate file hash
            file_hash = self._calculate_file_hash(file_content)
            file_size = len(file_content)
            
            # Prepare metadata
            s3_metadata = {
                'firm_id': str(firm_id),
                'original_filename': filename,
                'file_hash': file_hash,
                'upload_timestamp': datetime.utcnow().isoformat()
            }
            if metadata:
                s3_metadata.update(metadata)
            
            # Detect content type
            content_type, _ = mimetypes.guess_type(filename)
            if not content_type:
                content_type = 'application/octet-stream'
            
            # Upload to S3
            self.s3_client.put_object(
                Bucket=self.bucket_name,
                Key=s3_key,
                Body=file_content,
                ContentType=content_type,
                Metadata=s3_metadata,
                ServerSideEncryption='AES256'  # Enable server-side encryption
            )
            
            logger.info(f"Successfully uploaded {filename} to S3: {s3_key}")
            return s3_key, file_hash, file_size
            
        except ClientError as e:
            logger.error(f"Failed to upload document: {e}")
            raise
    
    def download_document(self, s3_key: str) -> Tuple[bytes, Dict[str, str]]:
        """
        Download a document from S3.
        
        Args:
            s3_key: The S3 key of the document
            
        Returns:
            Tuple of (file_content, metadata)
        """
        if self.mock_mode:
            logger.info(f"MOCK: Would download document from S3 key: {s3_key}")
            return b"Mock document content", {"mock": "true"}
        
        try:
            response = self.s3_client.get_object(
                Bucket=self.bucket_name,
                Key=s3_key
            )
            
            file_content = response['Body'].read()
            metadata = response.get('Metadata', {})
            
            logger.info(f"Successfully downloaded document from S3: {s3_key}")
            return file_content, metadata
            
        except ClientError as e:
            error_code = e.response['Error']['Code']
            if error_code == 'NoSuchKey':
                logger.error(f"Document not found: {s3_key}")
                raise FileNotFoundError(f"Document not found: {s3_key}")
            else:
                logger.error(f"Failed to download document: {e}")
                raise
    
    def generate_presigned_url(
        self,
        s3_key: str,
        expiration: int = None,
        download_filename: Optional[str] = None
    ) -> str:
        """
        Generate a presigned URL for secure document access.
        
        Args:
            s3_key: The S3 key of the document
            expiration: URL expiration time in seconds
            download_filename: Optional filename for download
            
        Returns:
            Presigned URL
        """
        if self.mock_mode:
            mock_url = f"https://mock-s3.example.com/{self.bucket_name}/{s3_key}?mock=true"
            logger.info(f"MOCK: Generated presigned URL: {mock_url}")
            return mock_url
        
        if expiration is None:
            expiration = settings.DOCUMENT_URL_EXPIRY_HOURS * 3600
        
        try:
            params = {
                'Bucket': self.bucket_name,
                'Key': s3_key
            }
            
            # Add download filename if specified
            if download_filename:
                params['ResponseContentDisposition'] = f'attachment; filename="{download_filename}"'
            
            url = self.s3_client.generate_presigned_url(
                'get_object',
                Params=params,
                ExpiresIn=expiration
            )
            
            # Use CDN URL if configured
            if settings.AWS_S3_PUBLIC_URL:
                # Replace S3 URL with CDN URL
                s3_domain = f"{self.bucket_name}.s3.{settings.AWS_S3_REGION}.amazonaws.com"
                url = url.replace(s3_domain, settings.AWS_S3_PUBLIC_URL)
            
            logger.info(f"Generated presigned URL for {s3_key}")
            return url
            
        except ClientError as e:
            logger.error(f"Failed to generate presigned URL: {e}")
            raise
    
    def delete_document(self, s3_key: str) -> bool:
        """
        Delete a document from S3.
        
        Args:
            s3_key: The S3 key of the document
            
        Returns:
            True if successful
        """
        if self.mock_mode:
            logger.info(f"MOCK: Would delete document from S3 key: {s3_key}")
            return True
        
        try:
            self.s3_client.delete_object(
                Bucket=self.bucket_name,
                Key=s3_key
            )
            logger.info(f"Successfully deleted document from S3: {s3_key}")
            return True
            
        except ClientError as e:
            logger.error(f"Failed to delete document: {e}")
            raise
    
    def copy_document(self, source_key: str, destination_key: str) -> bool:
        """
        Copy a document within S3.
        
        Args:
            source_key: Source S3 key
            destination_key: Destination S3 key
            
        Returns:
            True if successful
        """
        if self.mock_mode:
            logger.info(f"MOCK: Would copy {source_key} to {destination_key}")
            return True
        
        try:
            copy_source = {'Bucket': self.bucket_name, 'Key': source_key}
            
            self.s3_client.copy_object(
                CopySource=copy_source,
                Bucket=self.bucket_name,
                Key=destination_key,
                ServerSideEncryption='AES256'
            )
            
            logger.info(f"Successfully copied {source_key} to {destination_key}")
            return True
            
        except ClientError as e:
            logger.error(f"Failed to copy document: {e}")
            raise
    
    def list_documents(
        self,
        prefix: str,
        max_items: int = 100
    ) -> List[Dict[str, Any]]:
        """
        List documents with a given prefix.
        
        Args:
            prefix: S3 key prefix (e.g., "firm_id/documents/")
            max_items: Maximum number of items to return
            
        Returns:
            List of document info dictionaries
        """
        if self.mock_mode:
            logger.info(f"MOCK: Would list documents with prefix: {prefix}")
            return []
        
        try:
            paginator = self.s3_client.get_paginator('list_objects_v2')
            page_iterator = paginator.paginate(
                Bucket=self.bucket_name,
                Prefix=prefix,
                PaginationConfig={'MaxItems': max_items}
            )
            
            documents = []
            for page in page_iterator:
                if 'Contents' in page:
                    for obj in page['Contents']:
                        documents.append({
                            'key': obj['Key'],
                            'size': obj['Size'],
                            'last_modified': obj['LastModified'],
                            'etag': obj['ETag'].strip('"')
                        })
            
            return documents
            
        except ClientError as e:
            logger.error(f"Failed to list documents: {e}")
            raise
    
    def get_document_info(self, s3_key: str) -> Dict[str, Any]:
        """
        Get metadata about a document without downloading it.
        
        Args:
            s3_key: The S3 key of the document
            
        Returns:
            Dictionary with document information
        """
        if self.mock_mode:
            logger.info(f"MOCK: Would get info for document: {s3_key}")
            return {"mock": True, "key": s3_key}
        
        try:
            response = self.s3_client.head_object(
                Bucket=self.bucket_name,
                Key=s3_key
            )
            
            return {
                'size': response['ContentLength'],
                'content_type': response.get('ContentType'),
                'last_modified': response['LastModified'],
                'etag': response['ETag'].strip('"'),
                'metadata': response.get('Metadata', {}),
                'server_side_encryption': response.get('ServerSideEncryption')
            }
            
        except ClientError as e:
            error_code = e.response['Error']['Code']
            if error_code == '404':
                raise FileNotFoundError(f"Document not found: {s3_key}")
            else:
                logger.error(f"Failed to get document info: {e}")
                raise


# Create singleton instance
document_storage_service = DocumentStorageService()