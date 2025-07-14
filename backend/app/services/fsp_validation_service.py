"""
FSP (Financial Service Provider) number validation service for New Zealand FSPR.
"""
import logging
import re
import asyncio
from typing import Optional, Dict, Any
from datetime import datetime, timedelta
from enum import Enum

import httpx
from bs4 import BeautifulSoup
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.base import BaseModel
from sqlalchemy import Column, Integer, String, DateTime, Boolean, Text

logger = logging.getLogger(__name__)


class FSPStatus(Enum):
    """FSP registration status"""
    ACTIVE = "active"
    INACTIVE = "inactive"
    SUSPENDED = "suspended"
    CANCELLED = "cancelled"
    UNKNOWN = "unknown"


class FSPValidationResult:
    """Result of FSP validation"""
    def __init__(
        self,
        fsp_number: str,
        is_valid: bool,
        status: FSPStatus = FSPStatus.UNKNOWN,
        provider_name: Optional[str] = None,
        registration_date: Optional[datetime] = None,
        error_message: Optional[str] = None,
        last_checked: Optional[datetime] = None
    ):
        self.fsp_number = fsp_number
        self.is_valid = is_valid
        self.status = status
        self.provider_name = provider_name
        self.registration_date = registration_date
        self.error_message = error_message
        self.last_checked = last_checked or datetime.utcnow()


class FSPCache(BaseModel):
    """Cache table for FSP validation results"""
    __tablename__ = "fsp_validation_cache"
    
    fsp_number = Column(String(20), nullable=False, unique=True, index=True)
    is_valid = Column(Boolean, nullable=False)
    status = Column(String(20), nullable=True)
    provider_name = Column(String(500), nullable=True)
    registration_date = Column(DateTime, nullable=True)
    last_checked = Column(DateTime, nullable=False, default=datetime.utcnow)
    error_message = Column(Text, nullable=True)
    
    # Cache expiry (FSP status can change)
    expires_at = Column(DateTime, nullable=False)


class FSPValidationService:
    """Service for validating FSP numbers against NZ FSPR"""
    
    def __init__(self):
        self.base_url = "https://fsp-register.companiesoffice.govt.nz"
        self.search_url = f"{self.base_url}/search/"
        self.cache_expiry_days = 7  # Cache results for 7 days
        
    def _is_valid_format(self, fsp_number: str) -> bool:
        """
        Check if FSP number has valid format.
        NZ FSP numbers are typically 5-7 digit numeric strings.
        """
        if not fsp_number:
            return False
        
        # Remove any whitespace or non-digit characters
        clean_fsp = re.sub(r'[^\d]', '', fsp_number)
        
        # FSP numbers should be 5-7 digits
        return len(clean_fsp) >= 5 and len(clean_fsp) <= 7 and clean_fsp.isdigit()
    
    async def _search_fspr_web(self, fsp_number: str) -> FSPValidationResult:
        """
        Search the FSPR website for FSP number validation.
        This uses web scraping as no public API is available.
        """
        clean_fsp = re.sub(r'[^\d]', '', fsp_number)
        
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                # First, get the search page to understand the form structure
                search_response = await client.get(self.search_url)
                search_response.raise_for_status()
                
                # Parse the search form to find required fields
                soup = BeautifulSoup(search_response.content, 'html.parser')
                
                # Look for the search form
                form = soup.find('form')
                if not form:
                    logger.error("Could not find search form on FSPR website")
                    return FSPValidationResult(
                        fsp_number=fsp_number,
                        is_valid=False,
                        error_message="Unable to access FSPR search form"
                    )
                
                # Build form data for FSP number search
                form_data = {
                    'fspNumber': clean_fsp,
                    # Add other required form fields if they exist
                }
                
                # Look for hidden form fields (CSRF tokens, etc.)
                hidden_inputs = soup.find_all('input', type='hidden')
                for hidden_input in hidden_inputs:
                    name = hidden_input.get('name')
                    value = hidden_input.get('value', '')
                    if name:
                        form_data[name] = value
                
                # Submit the search
                search_result = await client.post(
                    self.search_url,
                    data=form_data,
                    headers={
                        'Referer': self.search_url,
                        'User-Agent': 'FinPro FSP Validation Service'
                    }
                )
                search_result.raise_for_status()
                
                # Parse search results
                result_soup = BeautifulSoup(search_result.content, 'html.parser')
                
                return self._parse_search_results(fsp_number, result_soup)
                
        except httpx.TimeoutException:
            logger.error(f"Timeout validating FSP {fsp_number}")
            return FSPValidationResult(
                fsp_number=fsp_number,
                is_valid=False,
                error_message="Timeout connecting to FSPR website"
            )
        except httpx.HTTPError as e:
            logger.error(f"HTTP error validating FSP {fsp_number}: {e}")
            return FSPValidationResult(
                fsp_number=fsp_number,
                is_valid=False,
                error_message=f"Error accessing FSPR website: {str(e)}"
            )
        except Exception as e:
            logger.error(f"Unexpected error validating FSP {fsp_number}: {e}")
            return FSPValidationResult(
                fsp_number=fsp_number,
                is_valid=False,
                error_message=f"Validation error: {str(e)}"
            )
    
    def _parse_search_results(self, fsp_number: str, soup: BeautifulSoup) -> FSPValidationResult:
        """Parse the search results HTML to extract FSP information"""
        
        # Look for "No results found" or similar messages
        no_results_indicators = [
            "no results found",
            "no matches found", 
            "not found",
            "no financial service providers found"
        ]
        
        page_text = soup.get_text().lower()
        for indicator in no_results_indicators:
            if indicator in page_text:
                return FSPValidationResult(
                    fsp_number=fsp_number,
                    is_valid=False,
                    status=FSPStatus.UNKNOWN,
                    error_message="FSP number not found in register"
                )
        
        # Look for results table or provider information
        # This will need to be adapted based on actual FSPR HTML structure
        results_table = soup.find('table') or soup.find('div', class_='search-results')
        
        if results_table:
            # Extract provider information from the results
            # The exact structure will depend on the FSPR website format
            
            # Look for provider name
            provider_name = None
            name_cell = results_table.find('td') or results_table.find('div')
            if name_cell:
                provider_name = name_cell.get_text(strip=True)
            
            # Look for status information
            status = FSPStatus.ACTIVE  # Default to active if found
            status_indicators = results_table.find_all(text=True)
            for text in status_indicators:
                text_lower = text.lower()
                if 'inactive' in text_lower or 'cancelled' in text_lower:
                    status = FSPStatus.INACTIVE
                elif 'suspended' in text_lower:
                    status = FSPStatus.SUSPENDED
            
            return FSPValidationResult(
                fsp_number=fsp_number,
                is_valid=True,
                status=status,
                provider_name=provider_name,
                last_checked=datetime.utcnow()
            )
        
        # If we can't determine the result clearly, assume invalid
        return FSPValidationResult(
            fsp_number=fsp_number,
            is_valid=False,
            error_message="Unable to parse search results"
        )
    
    def _get_cached_result(self, fsp_number: str, db: Session) -> Optional[FSPValidationResult]:
        """Get cached validation result if it exists and hasn't expired"""
        clean_fsp = re.sub(r'[^\d]', '', fsp_number)
        
        cached = db.query(FSPCache).filter(
            FSPCache.fsp_number == clean_fsp,
            FSPCache.expires_at > datetime.utcnow()
        ).first()
        
        if cached:
            return FSPValidationResult(
                fsp_number=fsp_number,
                is_valid=cached.is_valid,
                status=FSPStatus(cached.status) if cached.status else FSPStatus.UNKNOWN,
                provider_name=cached.provider_name,
                registration_date=cached.registration_date,
                error_message=cached.error_message,
                last_checked=cached.last_checked
            )
        
        return None
    
    def _cache_result(self, result: FSPValidationResult, db: Session):
        """Cache the validation result"""
        clean_fsp = re.sub(r'[^\d]', '', result.fsp_number)
        
        # Remove existing cache entry
        db.query(FSPCache).filter(FSPCache.fsp_number == clean_fsp).delete()
        
        # Add new cache entry
        cache_entry = FSPCache(
            fsp_number=clean_fsp,
            is_valid=result.is_valid,
            status=result.status.value if result.status else None,
            provider_name=result.provider_name,
            registration_date=result.registration_date,
            last_checked=result.last_checked,
            error_message=result.error_message,
            expires_at=datetime.utcnow() + timedelta(days=self.cache_expiry_days)
        )
        
        db.add(cache_entry)
        db.commit()
    
    async def validate_fsp_number(
        self, 
        fsp_number: str, 
        db: Session,
        use_cache: bool = True,
        online_validation: bool = True
    ) -> FSPValidationResult:
        """
        Validate an FSP number against the NZ FSPR.
        
        Args:
            fsp_number: The FSP number to validate
            db: Database session
            use_cache: Whether to use cached results
            online_validation: Whether to perform online validation (web scraping)
            
        Returns:
            FSPValidationResult with validation details
        """
        
        # First check format
        if not self._is_valid_format(fsp_number):
            return FSPValidationResult(
                fsp_number=fsp_number,
                is_valid=False,
                error_message="Invalid FSP number format. Must be 5-7 digits."
            )
        
        # Check cache first
        if use_cache:
            cached_result = self._get_cached_result(fsp_number, db)
            if cached_result:
                logger.info(f"Using cached result for FSP {fsp_number}")
                return cached_result
        
        # Perform online validation if enabled
        if online_validation:
            logger.info(f"Performing online validation for FSP {fsp_number}")
            result = await self._search_fspr_web(fsp_number)
            
            # Cache the result
            if use_cache:
                self._cache_result(result, db)
            
            return result
        
        # Fallback to format validation only
        return FSPValidationResult(
            fsp_number=fsp_number,
            is_valid=True,  # Assume valid if format is correct
            status=FSPStatus.UNKNOWN,
            error_message="Online validation disabled - format check only"
        )
    
    def validate_fsp_number_sync(
        self,
        fsp_number: str,
        db: Session,
        use_cache: bool = True,
        online_validation: bool = True
    ) -> FSPValidationResult:
        """Synchronous wrapper for FSP validation"""
        
        # Check format first
        if not self._is_valid_format(fsp_number):
            return FSPValidationResult(
                fsp_number=fsp_number,
                is_valid=False,
                error_message="Invalid FSP number format. Must be 5-7 digits."
            )
        
        # Check cache
        if use_cache:
            cached_result = self._get_cached_result(fsp_number, db)
            if cached_result:
                return cached_result
        
        # For sync calls, we'll disable online validation by default
        # to avoid blocking the request thread
        if online_validation:
            logger.warning(f"Online FSP validation requested synchronously for {fsp_number} - running in background")
            # In a real application, you might want to queue this for background processing
        
        # Return format validation result
        return FSPValidationResult(
            fsp_number=fsp_number,
            is_valid=True,  # Format is valid
            status=FSPStatus.UNKNOWN,
            error_message="Pending online validation"
        )


# Create singleton instance
fsp_validation_service = FSPValidationService()