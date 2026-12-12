"""
Gemini AI Service

Core AI engine for accessibility feedback analysis.

Provides context-aware categorization by integrating event requirements
and cross-referencing with verification results.

Features:
1. Context-aware prompting using event-specific requirements
2. Few-shot learning with accessibility examples
3. Confidence scoring for predictions
4. Requirement mapping for actionable insights
5. Cross-validation with verification data
"""

import os
import json
import re
from typing import List, Dict, Optional, Tuple
from datetime import datetime

# Fix Python 3.14 protobuf compatibility issue
os.environ['PROTOCOL_BUFFERS_PYTHON_IMPLEMENTATION'] = 'python'

try:
    import google.generativeai as genai
except (ImportError, TypeError):
    genai = None

from app.config import settings
from app.models.feedback import FeedbackResponse
from app.models.analytics import (
    FeedbackCategorization,
    PillarInsight,
    InsightsResponse,
)
from app.models.requirement import REQUIREMENT_TYPES
from app.utils.enums import FeedbackCategory, FeedbackSentiment


if genai is not None and settings.GEMINI_API_KEY:
    genai.configure(api_key=settings.GEMINI_API_KEY)


class GeminiService:
    """
    Gemini AI service for accessibility feedback analysis.
    
    Processes feedback in batches using event context for categorization.
    Returns fallback results on errors to maintain system reliability.
    """
    
    # Model configuration
    MODEL_NAME = settings.GEMINI_MODEL
    BATCH_SIZE = 10
    MIN_CONFIDENCE_THRESHOLD = 0.7
    
    @staticmethod
    async def categorize_feedback_batch(
        feedback_list: List[FeedbackResponse],
        event_requirements: Dict[str, List[str]],
        min_confidence: float = 0.7,
    ) -> List[FeedbackCategorization]:
        """
        Categorize feedback batch using Gemini AI with event context.
        
        Args:
            feedback_list: Feedback items to categorize
            event_requirements: Event-specific requirements by pillar
            min_confidence: Minimum confidence for auto-categorization
        
        Returns:
            List of categorization results with confidence scores
        """
        try:
            # Build context-aware prompt
            prompt = GeminiService._build_categorization_prompt(
                feedback_list,
                event_requirements
            )
            
            # Call Gemini API
            model = genai.GenerativeModel(GeminiService.MODEL_NAME)
            response = model.generate_content(prompt)
            
            # Parse JSON response
            categorizations = GeminiService._parse_categorization_response(
                response.text,
                feedback_list,
                min_confidence
            )
            
            # Extract themes for each categorization
            for cat in categorizations:
                feedback = next(f for f in feedback_list if f.id == cat.feedback_id)
                cat.key_themes = GeminiService._extract_themes(
                    feedback.comment,
                    cat.category
                )
                cat.related_requirement_types = GeminiService._map_to_requirements(
                    feedback.comment,
                    event_requirements
                )
            
            return categorizations
        
        except Exception as e:
            print(f"Gemini API error: {str(e)}")
            # Fallback: Return UNCATEGORIZED for all
            return [
                FeedbackCategorization(
                    feedback_id=f.id,
                    category=FeedbackCategory.UNCATEGORIZED,
                    sentiment=FeedbackSentiment.NEUTRAL,
                    confidence=0.0,
                    needs_manual_review=True,
                )
                for f in feedback_list
            ]
    
    @staticmethod
    def _build_categorization_prompt(
        feedback_list: List[FeedbackResponse],
        event_requirements: Dict[str, List[str]],
    ) -> str:
        """
        Build context-aware prompt for Gemini with few-shot examples,
        including the event's specific requirements.
        """
        # Format event requirements context
        req_context = "\n".join([
            f"- {pillar}: {', '.join(types)}"
            for pillar, types in event_requirements.items()
        ])
        
        # Format feedback for analysis
        feedback_items = "\n".join([
            f"{i+1}. [Rating: {f.rating}/5] {f.comment}"
            for i, f in enumerate(feedback_list)
        ])
        
        prompt = f"""You are an accessibility expert analyzing event feedback for EventAble, 
a platform that ensures venues meet accessibility standards.

**EVENT CONTEXT - Accessibility Features at This Venue:**
{req_context}

**YOUR TASK:**
Categorize each feedback comment into ONE category and determine sentiment.

**CATEGORIES:**
- VENUE: Physical accessibility (ramps, elevators, parking, entrances, pathways, doors)
- COMMUNICATION: Information access (signage, announcements, interpreters, materials, visual aids)
- SEATING: Seating arrangements (wheelchair spaces, companion seating, aisle width, sightlines)
- FACILITIES: Amenities (restrooms, water fountains, changing areas, concessions, sensory rooms)
- UNCATEGORIZED: Not related to accessibility (food quality, entertainment, staff friendliness)

**SENTIMENT:**
- POSITIVE: Praises, appreciates, or highlights good accessibility
- NEGATIVE: Criticizes, reports problems, or expresses frustration
- NEUTRAL: Factual observation, mixed feelings, or suggestions

**CONFIDENCE SCORE (0.0-1.0):**
- 0.9-1.0: Very clear category and sentiment
- 0.7-0.89: Reasonably clear
- 0.5-0.69: Ambiguous (flag for review)
- <0.5: Unclear (flag for review)

**FEW-SHOT EXAMPLES:**

1. "The wheelchair ramp at the main entrance was very helpful and well-maintained"
   → Category: VENUE, Sentiment: POSITIVE, Confidence: 0.95

2. "I couldn't find accessible parking spaces near the entrance"
   → Category: VENUE, Sentiment: NEGATIVE, Confidence: 0.92

3. "Sign language interpreter was excellent throughout the event"
   → Category: COMMUNICATION, Sentiment: POSITIVE, Confidence: 0.98

4. "Braille signage was missing in the hallways, hard to navigate"
   → Category: COMMUNICATION, Sentiment: NEGATIVE, Confidence: 0.90

5. "Wheelchair seating area had a poor view of the stage"
   → Category: SEATING, Sentiment: NEGATIVE, Confidence: 0.88

6. "Accessible restroom was clean, spacious, and had all needed equipment"
   → Category: FACILITIES, Sentiment: POSITIVE, Confidence: 0.96

7. "The food was delicious but a bit expensive"
   → Category: UNCATEGORIZED, Sentiment: NEUTRAL, Confidence: 0.92

8. "Overall great experience, some minor issues with signage"
   → Category: COMMUNICATION, Sentiment: NEUTRAL, Confidence: 0.75

**NOW ANALYZE THESE COMMENTS:**
{feedback_items}

**RESPOND IN VALID JSON ARRAY:**
[
  {{"index": 1, "category": "VENUE", "sentiment": "POSITIVE", "confidence": 0.95}},
  {{"index": 2, "category": "COMMUNICATION", "sentiment": "NEGATIVE", "confidence": 0.88}}
]

**IMPORTANT:**
- Use ONLY the exact category names listed above
- Confidence must be between 0.0 and 1.0
- Consider the event's specific features when categorizing
- If genuinely unclear, use lower confidence (< 0.7) to flag for human review
"""
        
        return prompt
    
    @staticmethod
    def _parse_categorization_response(
        response_text: str,
        feedback_list: List[FeedbackResponse],
        min_confidence: float,
    ) -> List[FeedbackCategorization]:
        """
        Parse Gemini's JSON response and validate results.
        
        Handles malformed JSON and validates against our enums.
        """
        try:
            # Extract JSON array from response (handle markdown code blocks)
            json_match = re.search(r'```json\s*(\[.*?\])\s*```', response_text, re.DOTALL)
            if json_match:
                json_str = json_match.group(1)
            else:
                # Try to find JSON array directly
                json_match = re.search(r'\[.*?\]', response_text, re.DOTALL)
                if json_match:
                    json_str = json_match.group(0)
                else:
                    raise ValueError("No JSON array found in response")
            
            # Parse JSON
            results = json.loads(json_str)
            
            # Validate and convert to FeedbackCategorization objects
            categorizations = []
            for result in results:
                index = result.get("index", 0) - 1  # Convert to 0-indexed
                
                if index < 0 or index >= len(feedback_list):
                    continue  # Skip invalid indices
                
                feedback = feedback_list[index]
                
                # Validate category
                try:
                    category = FeedbackCategory(result.get("category", "UNCATEGORIZED"))
                except ValueError:
                    category = FeedbackCategory.UNCATEGORIZED
                
                # Validate sentiment
                try:
                    sentiment = FeedbackSentiment(result.get("sentiment", "NEUTRAL"))
                except ValueError:
                    sentiment = FeedbackSentiment.NEUTRAL
                
                # Validate confidence
                confidence = float(result.get("confidence", 0.0))
                confidence = max(0.0, min(1.0, confidence))  # Clamp to [0, 1]
                
                # Flag for review if below threshold
                needs_review = confidence < min_confidence
                
                categorizations.append(
                    FeedbackCategorization(
                        feedback_id=feedback.id,
                        category=category,
                        sentiment=sentiment,
                        confidence=confidence,
                        needs_manual_review=needs_review,
                    )
                )
            
            return categorizations
        
        except Exception as e:
            print(f"JSON parsing error: {str(e)}")
            print(f"Response text: {response_text[:500]}")
            
            # Fallback: Return UNCATEGORIZED for all
            return [
                FeedbackCategorization(
                    feedback_id=f.id,
                    category=FeedbackCategory.UNCATEGORIZED,
                    sentiment=FeedbackSentiment.NEUTRAL,
                    confidence=0.0,
                    needs_manual_review=True,
                )
                for f in feedback_list
            ]
    
    @staticmethod
    def _extract_themes(comment: str, category: FeedbackCategory) -> List[str]:
        """
        Extract key accessibility themes from a comment.
        
        Uses keyword matching based on category to identify specific topics.
        """
        comment_lower = comment.lower()
        themes = []
        
        # Category-specific keywords
        theme_keywords = {
            FeedbackCategory.VENUE: {
                "ramp": "Ramps",
                "elevator": "Elevators",
                "parking": "Parking",
                "entrance": "Entrance Access",
                "pathway": "Pathways",
                "door": "Doors",
            },
            FeedbackCategory.COMMUNICATION: {
                "sign": "Signage",
                "braille": "Braille",
                "interpreter": "Sign Language",
                "announcement": "Announcements",
                "audio": "Audio",
                "visual": "Visual Aids",
            },
            FeedbackCategory.SEATING: {
                "wheelchair": "Wheelchair Seating",
                "companion": "Companion Seating",
                "aisle": "Aisle Width",
                "view": "Sightlines",
                "transfer": "Transfer Seating",
            },
            FeedbackCategory.FACILITIES: {
                "restroom": "Restrooms",
                "bathroom": "Restrooms",
                "fountain": "Water Fountains",
                "concession": "Concessions",
                "changing": "Changing Places",
                "sensory": "Sensory Room",
            },
        }
        
        keywords = theme_keywords.get(category, {})
        for keyword, theme in keywords.items():
            if keyword in comment_lower:
                themes.append(theme)
        
        return themes[:3]  # Return top 3 themes
    
    @staticmethod
    def _map_to_requirements(
        comment: str,
        event_requirements: Dict[str, List[str]],
    ) -> List[str]:
        """Map feedback comment to specific requirement types."""
        comment_lower = comment.lower()
        related_types = []
        
        # Keyword to requirement type mapping
        keyword_mapping = {
            "ramp": "wheelchair_ramp",
            "elevator": "elevator_available",
            "parking": "accessible_parking_spaces",
            "entrance": "accessible_entrance",
            "pathway": "accessible_pathways",
            "braille": "braille_signage",
            "interpreter": "sign_language_interpreter",
            "announcement": "audio_announcements",
            "signage": "braille_signage",
            "wheelchair seat": "wheelchair_spaces",
            "companion seat": "companion_seating",
            "aisle": "aisle_width",
            "restroom": "accessible_restroom",
            "bathroom": "accessible_restroom",
            "fountain": "wheelchair_accessible_fountain",
            "concession": "accessible_concessions",
        }
        
        for keyword, req_type in keyword_mapping.items():
            if keyword in comment_lower:
                # Check if this requirement exists in event
                for pillar_types in event_requirements.values():
                    if req_type in pillar_types:
                        related_types.append(req_type)
                        break
        
        return list(set(related_types))  # Remove duplicates
    
    @staticmethod
    async def generate_insights(
        event_id: str,
        event_title: str,
        categorized_feedback: List[FeedbackResponse],
        verification_summary: Dict[str, any],
        requirement_summary: Dict[str, any],
    ) -> InsightsResponse:
        """
        Generate comprehensive accessibility insights using Gemini,
        cross-referencing feedback with verification results.
        
        Args:
            event_id: Event UUID
            event_title: Event name
            categorized_feedback: Feedback with AI categorizations
            verification_summary: Results from requirement verifications
            requirement_summary: Summary of accessibility requirements
        
        Returns:
            Comprehensive insights with recommendations
        """
        try:
            # Build insights prompt
            prompt = GeminiService._build_insights_prompt(
                event_title,
                categorized_feedback,
                verification_summary,
                requirement_summary,
            )
            
            # Call Gemini
            model = genai.GenerativeModel(GeminiService.MODEL_NAME)
            response = model.generate_content(prompt)
            
            # Parse insights
            insights = GeminiService._parse_insights_response(
                response.text,
                event_id,
                event_title,
                categorized_feedback,
            )
            
            return insights
        
        except Exception as e:
            print(f"Insights generation error: {str(e)}")
            
            # Fallback: Generate basic insights
            return GeminiService._generate_fallback_insights(
                event_id,
                event_title,
                categorized_feedback,
            )
    
    @staticmethod
    def _build_insights_prompt(
        event_title: str,
        categorized_feedback: List[FeedbackResponse],
        verification_summary: Dict,
        requirement_summary: Dict,
    ) -> str:
        """
        Build prompt for comprehensive insights generation.
        
        Includes verification data for cross-validation.
        """
        # Calculate statistics
        total = len(categorized_feedback)
        positive = sum(1 for f in categorized_feedback if f.ai_sentiment == "POSITIVE")
        negative = sum(1 for f in categorized_feedback if f.ai_sentiment == "NEGATIVE")
        neutral = sum(1 for f in categorized_feedback if f.ai_sentiment == "NEUTRAL")
        
        avg_rating = sum(f.rating for f in categorized_feedback) / total if total > 0 else 0
        
        # Category breakdown
        category_counts = {}
        for f in categorized_feedback:
            cat = f.ai_category or "UNCATEGORIZED"
            category_counts[cat] = category_counts.get(cat, 0) + 1
        
        # Top positive comments
        positive_comments = [f.comment for f in categorized_feedback if f.ai_sentiment == "POSITIVE"][:5]
        
        # Top negative comments
        negative_comments = [f.comment for f in categorized_feedback if f.ai_sentiment == "NEGATIVE"][:5]
        
        prompt = f"""You are an accessibility consultant reviewing feedback for "{event_title}".

**FEEDBACK ANALYSIS:**
- Total feedback: {total}
- Average rating: {avg_rating:.2f}/5
- Sentiment: {positive} positive, {neutral} neutral, {negative} negative
- Category breakdown: {json.dumps(category_counts, indent=2)}

**VERIFICATION RESULTS:**
{json.dumps(verification_summary, indent=2)}

**REQUIREMENTS:**
{json.dumps(requirement_summary, indent=2)}

**TOP POSITIVE COMMENTS:**
{chr(10).join(f"{i+1}. {c}" for i, c in enumerate(positive_comments))}

**TOP NEGATIVE COMMENTS:**
{chr(10).join(f"{i+1}. {c}" for i, c in enumerate(negative_comments))}

**GENERATE COMPREHENSIVE INSIGHTS:**

Provide a JSON response with:
1. **summary**: 2-3 sentence overview of accessibility performance
2. **strengths**: 3-5 bullet points of what's working well
3. **improvements**: 3-5 bullet points of what needs attention
4. **recommendations**: 3-5 specific, actionable steps to improve
5. **urgent_issues**: Issues requiring immediate action
6. **high_priority**: Issues to address before next event
7. **medium_priority**: Improvement opportunities

**IMPORTANT:**
- Be specific (mention exact accessibility features)
- Base recommendations on actual feedback patterns
- Cross-reference feedback with verification results
- Prioritize based on volume and severity of negative feedback

**RESPOND IN JSON:**
{{
  "summary": "...",
  "strengths": ["...", "..."],
  "improvements": ["...", "..."],
  "recommendations": ["...", "..."],
  "urgent_issues": ["..."],
  "high_priority": ["..."],
  "medium_priority": ["..."]
}}
"""
        
        return prompt
    
    @staticmethod
    def _parse_insights_response(
        response_text: str,
        event_id: str,
        event_title: str,
        categorized_feedback: List[FeedbackResponse],
    ) -> InsightsResponse:
        """Parse Gemini's insights JSON response."""
        try:
            # Extract JSON
            json_match = re.search(r'```json\s*(\{.*?\})\s*```', response_text, re.DOTALL)
            if json_match:
                json_str = json_match.group(1)
            else:
                json_match = re.search(r'\{.*?\}', response_text, re.DOTALL)
                if json_match:
                    json_str = json_match.group(0)
                else:
                    raise ValueError("No JSON found")
            
            insights_data = json.loads(json_str)
            
            # Calculate sentiment score
            total = len(categorized_feedback)
            positive = sum(1 for f in categorized_feedback if f.ai_sentiment == "POSITIVE")
            negative = sum(1 for f in categorized_feedback if f.ai_sentiment == "NEGATIVE")
            sentiment_score = (positive - negative) / total if total > 0 else 0.0
            
            # Calculate average confidence
            avg_confidence = sum(f.ai_confidence or 0 for f in categorized_feedback) / total if total > 0 else 0.0
            
            return InsightsResponse(
                event_id=event_id,
                event_title=event_title,
                total_feedback_analyzed=total,
                analysis_timestamp=datetime.utcnow(),
                average_confidence=round(avg_confidence, 3),
                summary=insights_data.get("summary", ""),
                overall_sentiment_score=round(sentiment_score, 3),
                strengths=insights_data.get("strengths", []),
                improvements_needed=insights_data.get("improvements", []),
                recommendations=insights_data.get("recommendations", []),
                urgent_issues=insights_data.get("urgent_issues", []),
                high_priority_issues=insights_data.get("high_priority", []),
                medium_priority_issues=insights_data.get("medium_priority", []),
            )
        
        except Exception as e:
            print(f"Insights parsing error: {str(e)}")
            return GeminiService._generate_fallback_insights(
                event_id,
                event_title,
                categorized_feedback,
            )
    
    @staticmethod
    def _generate_fallback_insights(
        event_id: str,
        event_title: str,
        categorized_feedback: List[FeedbackResponse],
    ) -> InsightsResponse:
        """Generate basic insights when AI fails."""
        total = len(categorized_feedback)
        positive = sum(1 for f in categorized_feedback if f.ai_sentiment == "POSITIVE")
        negative = sum(1 for f in categorized_feedback if f.ai_sentiment == "NEGATIVE")
        sentiment_score = (positive - negative) / total if total > 0 else 0.0
        avg_rating = sum(f.rating for f in categorized_feedback) / total if total > 0 else 0
        
        return InsightsResponse(
            event_id=event_id,
            event_title=event_title,
            total_feedback_analyzed=total,
            analysis_timestamp=datetime.utcnow(),
            average_confidence=0.0,
            summary=f"Analyzed {total} feedback submissions with {avg_rating:.1f}/5 average rating.",
            overall_sentiment_score=round(sentiment_score, 3),
            strengths=["Analysis in progress - check back later"],
            improvements_needed=["Detailed analysis pending"],
            recommendations=["AI analysis temporarily unavailable"],
            urgent_issues=[],
            high_priority_issues=[],
            medium_priority_issues=[],
        )
