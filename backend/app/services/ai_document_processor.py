"""
AI-powered document processing service for intelligent section extraction.
Uses OpenAI or Claude API to analyze document structure and extract meaningful sections.
"""
import os
import re
import json
import logging
from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime
import httpx
from io import BytesIO
import PyPDF2

logger = logging.getLogger(__name__)


class AIDocumentProcessor:
    """Service for AI-powered document analysis and section extraction."""
    
    def __init__(self):
        # Check for API keys
        self.openai_key = os.getenv("OPENAI_API_KEY")
        self.anthropic_key = os.getenv("ANTHROPIC_API_KEY")
        
        if not self.openai_key and not self.anthropic_key:
            logger.warning("No AI API keys configured. AI extraction will be disabled.")
            self.ai_available = False
        else:
            self.ai_available = True
            self.preferred_provider = "anthropic" if self.anthropic_key else "openai"
    
    async def extract_sections_with_ai(
        self, 
        content: str, 
        document_type: str = "general",
        max_sections: int = 20,
        create_templates: bool = True
    ) -> List[Dict[str, Any]]:
        """
        Use AI to intelligently extract sections from document content.
        
        Args:
            content: The document text content
            document_type: Type of document (e.g., 'statement_of_advice', 'retirement_plan')
            max_sections: Maximum number of sections to extract
            
        Returns:
            List of section dictionaries with structure and content
        """
        if not self.ai_available:
            return self._fallback_extraction(content)
        
        try:
            # Prepare the prompt
            prompt = self._create_extraction_prompt(content, document_type, max_sections, create_templates)
            
            # Call AI API
            if self.preferred_provider == "anthropic":
                sections = await self._call_anthropic_api(prompt)
            else:
                sections = await self._call_openai_api(prompt)
            
            # Validate and process sections
            return self._validate_sections(sections, content, create_templates)
            
        except Exception as e:
            logger.error(f"AI extraction failed: {e}")
            return self._fallback_extraction(content)
    
    def _create_extraction_prompt(self, content: str, document_type: str, max_sections: int, create_templates: bool = True) -> str:
        """Create a detailed prompt for AI section extraction and template creation."""
        
        # Truncate content if too long (keep first and last parts)
        max_content_length = 6000  # Leave more room for template instructions
        if len(content) > max_content_length:
            half = max_content_length // 2
            content = content[:half] + "\n\n[... content truncated ...]\n\n" + content[-half:]
        
        template_instructions = ""
        if create_templates:
            template_instructions = """
5. TEMPLATE CREATION: Convert client-specific content into reusable templates by:
   - Identifying specific client information (names, ages, amounts, dates, etc.)
   - Replacing with appropriate variable placeholders
   - Common variables to look for:
     * Names → {{client.name}}, {{client.spouse_name}}
     * Ages → {{client.age}}, {{client.spouse_age}}
     * Financial amounts → {{client.current_balance}}, {{client.retirement_goal}}
     * Dates → {{client.retirement_date}}, {{assessment_date}}
     * Risk levels → {{client.risk_profile}}
     * Employment → {{client.occupation}}, {{client.employer}}
   - Keep placeholder names descriptive and logical
   - Preserve the structure and tone of the original text"""
        
        response_format = """
[
  {
    "name": "Section Title",
    "content": "The templated content with {{variable.placeholders}}...",
    "original_content": "The original content with specific client data...",
    "level": 1,
    "confidence": 0.95,
    "variables_detected": ["client.name", "client.age", "client.retirement_goal"]
  },
  ...
]""" if create_templates else """
[
  {
    "name": "Section Title",
    "content": "The content of this section...",
    "level": 1,
    "confidence": 0.95
  },
  ...
]"""
        
        prompt = f"""You are an expert document analyst specializing in financial advice documents. 
Your task is to analyze the following document and extract its main sections{"" if not create_templates else ", converting them into reusable templates"}.

Document Type: {document_type}

IMPORTANT INSTRUCTIONS:
1. Identify ONLY the actual section headings/titles from the document
2. Do NOT create sections from regular paragraph text
3. Look for:
   - Numbered sections (e.g., "1. Introduction", "2.1 Investment Strategy")
   - Headings in all caps (e.g., "EXECUTIVE SUMMARY")
   - Headings that stand alone on a line
   - Common financial document sections like "Recommendations", "Risk Profile", "Disclaimers"
4. For each section, capture:
   - The exact heading text
   - The content that belongs to that section (until the next heading)
   - The hierarchical level (1 for main sections, 2 for subsections, etc.){template_instructions}

DOCUMENT CONTENT:
{content}

Return ONLY a valid JSON array in this format:
{response_format}

Extract up to {max_sections} sections. Include only sections with confidence > 0.7.
"""
        return prompt
    
    async def _call_anthropic_api(self, prompt: str) -> List[Dict[str, Any]]:
        """Call Anthropic Claude API for section extraction."""
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": self.anthropic_key,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json"
                },
                json={
                    "model": "claude-3-haiku-20240307",  # Fast and cost-effective
                    "max_tokens": 4000,
                    "messages": [
                        {
                            "role": "user",
                            "content": prompt
                        }
                    ],
                    "temperature": 0.1  # Low temperature for consistent extraction
                }
            )
            
            if response.status_code != 200:
                raise Exception(f"Anthropic API error: {response.status_code} - {response.text}")
            
            result = response.json()
            content = result["content"][0]["text"]
            
            # Extract JSON from the response
            json_match = re.search(r'\[.*\]', content, re.DOTALL)
            if json_match:
                return json.loads(json_match.group())
            else:
                raise Exception("No valid JSON found in AI response")
    
    async def _call_openai_api(self, prompt: str) -> List[Dict[str, Any]]:
        """Call OpenAI API for section extraction."""
        try:
            logger.info("Calling OpenAI API for document analysis")
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.openai_key}",
                        "Content-Type": "application/json"
                    },
                    json={
                        "model": "gpt-3.5-turbo",  # Fast and cost-effective
                        "messages": [
                            {
                                "role": "system",
                                "content": "You are an expert document analyst. Extract sections from documents and return only valid JSON."
                            },
                            {
                                "role": "user",
                                "content": prompt
                            }
                        ],
                        "temperature": 0.1,
                        "max_tokens": 4000
                    }
                )
                
                logger.info(f"OpenAI API response status: {response.status_code}")
                
                if response.status_code != 200:
                    error_text = response.text
                    logger.error(f"OpenAI API error: {response.status_code} - {error_text}")
                    raise Exception(f"OpenAI API error: {response.status_code} - {error_text}")
                
                result = response.json()
                content = result["choices"][0]["message"]["content"]
                logger.info(f"OpenAI response length: {len(content)} characters")
                
                # Extract JSON from the response
                json_match = re.search(r'\[.*\]', content, re.DOTALL)
                if json_match:
                    json_content = json_match.group()
                    logger.info(f"Found JSON in response: {json_content[:200]}...")
                    parsed_sections = json.loads(json_content)
                    logger.info(f"Successfully parsed {len(parsed_sections)} sections")
                    return parsed_sections
                else:
                    logger.error(f"No valid JSON found in AI response: {content}")
                    raise Exception("No valid JSON found in AI response")
                    
        except httpx.TimeoutException:
            logger.error("OpenAI API request timed out")
            raise Exception("OpenAI API request timed out")
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse JSON from OpenAI response: {e}")
            raise Exception(f"Failed to parse JSON from OpenAI response: {e}")
        except Exception as e:
            logger.error(f"OpenAI API call failed: {type(e).__name__}: {str(e)}")
            raise
    
    def _validate_sections(self, sections: List[Dict[str, Any]], original_content: str, create_templates: bool = False) -> List[Dict[str, Any]]:
        """Validate and clean up AI-extracted sections."""
        validated_sections = []
        
        for section in sections:
            # Ensure required fields
            if not section.get('name') or not section.get('content'):
                continue
            
            # Extract variables from the content
            content_to_analyze = section['content']
            extracted_variables = self._extract_variables(content_to_analyze)
            
            # If AI detected variables, use those; otherwise extract from content
            if create_templates and section.get('variables_detected'):
                detected_vars = section.get('variables_detected', [])
                # Combine AI-detected variables with extracted ones
                all_variables = list(set(extracted_variables + detected_vars))
            else:
                all_variables = extracted_variables
            
            # Clean up the section
            validated_section = {
                'name': section['name'].strip(),
                'content': section['content'].strip(),
                'level': section.get('level', 1),
                'format_metadata': {
                    'source': 'pdf',
                    'extraction_method': 'ai_powered_template' if create_templates else 'ai_powered',
                    'confidence': section.get('confidence', 0.8),
                    'has_templates': create_templates and len(all_variables) > 0
                },
                'variables_used': all_variables
            }
            
            # Store original content if available (for comparison/debugging)
            if create_templates and section.get('original_content'):
                validated_section['format_metadata']['original_content'] = section['original_content']
            
            # Convert content to HTML format
            validated_section['content'] = self._convert_to_html(validated_section['content'])
            
            validated_sections.append(validated_section)
        
        return validated_sections
    
    def _convert_to_html(self, content: str) -> str:
        """Convert plain text content to HTML format."""
        # Split into paragraphs
        paragraphs = content.split('\n\n')
        html_content = []
        
        for para in paragraphs:
            para = para.strip()
            if not para:
                continue
            
            # Check if it's a list item
            if re.match(r'^[\d•\-\*]\s', para):
                # Handle as list item
                if not html_content or not html_content[-1].startswith('<ul>'):
                    html_content.append('<ul>')
                html_content.append(f'<li>{para[2:].strip()}</li>')
                if len(paragraphs) > paragraphs.index(para) + 1:
                    next_para = paragraphs[paragraphs.index(para) + 1]
                    if not re.match(r'^[\d•\-\*]\s', next_para):
                        html_content.append('</ul>')
            else:
                # Regular paragraph
                html_content.append(f'<p>{para}</p>')
        
        # Close any open lists
        if html_content and html_content[-1].startswith('<li>'):
            html_content.append('</ul>')
        
        return '\n'.join(html_content)
    
    def _extract_variables(self, text: str) -> List[str]:
        """Extract variable placeholders from text."""
        # Match {{ variable_name }} pattern
        pattern = r'\{\{\s*([a-zA-Z_][a-zA-Z0-9_\.]*)\s*\}\}'
        matches = re.findall(pattern, text)
        return list(set(matches))
    
    def _fallback_extraction(self, content: str) -> List[Dict[str, Any]]:
        """Fallback to basic extraction if AI is not available."""
        sections = []
        lines = content.split('\n')
        current_section = None
        
        for line in lines:
            line = line.strip()
            if not line:
                continue
            
            # Basic heading detection
            if (len(line) < 100 and 
                (line.isupper() or 
                 re.match(r'^\d+\.?\s+[A-Z]', line) or
                 re.match(r'^[A-Z][^.!?]*$', line))):
                
                if current_section:
                    sections.append(current_section)
                
                current_section = {
                    'name': line,
                    'content': '',
                    'level': 1,
                    'format_metadata': {
                        'source': 'pdf',
                        'extraction_method': 'fallback_pattern'
                    },
                    'variables_used': []
                }
            elif current_section:
                current_section['content'] += f'<p>{line}</p>\n'
        
        if current_section:
            sections.append(current_section)
        
        return sections


# Create singleton instance
ai_document_processor = AIDocumentProcessor()