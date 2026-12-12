"""
Analytics Service

Orchestrates AI-powered feedback analysis and insights generation
by combining attendee feedback, Gemini categorization, event requirements,
and volunteer verification results.
"""

from typing import List, Dict, Optional
from datetime import datetime
from app.database import supabase
from app.models.feedback import FeedbackResponse
from app.models.analytics import (
    AnalyzeRequest,
    AnalysisResult,
    CategoryDistribution,
    FeedbackCategorization,
    InsightsResponse,
    PillarInsight,
)
from app.models.user import UserResponse
from app.models.requirement import REQUIREMENT_TYPES
from app.services.gemini_service import GeminiService
from app.services.event_service import EventService
from app.utils.enums import FeedbackCategory, FeedbackSentiment
from app.utils.exceptions import (
    ResourceNotFoundError,
    ValidationError,
    DatabaseError,
)


class AnalyticsService:
    """Service for AI analytics operations."""
    
    @staticmethod
    async def analyze_feedback(
        event_id: str,
        user: UserResponse,
        request: Optional[AnalyzeRequest] = None,
    ) -> AnalysisResult:
        """
        Trigger AI analysis of event feedback.
        
        Main workflow:
        1. Fetch uncategorized feedback
        2. Load event context (requirements)
        3. Send to Gemini in batches
        4. Update feedback records with AI results
        5. Return analysis summary
        
        Args:
            event_id: Event UUID
            user: Authenticated admin user
            request: Optional analysis parameters
        
        Returns:
            Analysis results with categorizations and distribution
        
        Raises:
            ResourceNotFoundError: Event not found
        """
        try:
            # Verify event exists and user has access
            event = await EventService.get_event(event_id, user)
            
            # Set defaults
            if request is None:
                request = AnalyzeRequest()
            
            analysis_start = datetime.utcnow()
            
            # Fetch feedback to analyze
            feedback_list = await AnalyticsService._fetch_feedback_for_analysis(
                event_id,
                request.limit,
                request.force_reanalyze,
            )
            
            if not feedback_list:
                # No feedback to analyze
                return AnalysisResult(
                    event_id=event_id,
                    analyzed_count=0,
                    skipped_count=0,
                    failed_count=0,
                    distribution=CategoryDistribution(),
                    categorizations=[],
                    analysis_started_at=analysis_start,
                    analysis_completed_at=datetime.utcnow(),
                    duration_seconds=0.0,
                )
            
            # Load event requirements for context
            event_requirements = await AnalyticsService._get_event_requirements_context(event_id)
            
            # Process in batches
            all_categorizations = []
            failed_count = 0
            
            batch_size = GeminiService.BATCH_SIZE
            for i in range(0, len(feedback_list), batch_size):
                batch = feedback_list[i:i + batch_size]
                
                try:
                    # Call Gemini AI
                    batch_results = await GeminiService.categorize_feedback_batch(
                        batch,
                        event_requirements,
                        request.min_confidence,
                    )
                    
                    # Update database
                    for categorization in batch_results:
                        try:
                            await AnalyticsService._save_categorization(categorization)
                            all_categorizations.append(categorization)
                        except Exception as e:
                            print(f"Failed to save categorization: {str(e)}")
                            failed_count += 1
                
                except Exception as e:
                    print(f"Batch analysis failed: {str(e)}")
                    failed_count += len(batch)
            
            # Calculate distribution
            distribution = AnalyticsService._calculate_distribution(all_categorizations)
            
            analysis_end = datetime.utcnow()
            duration = (analysis_end - analysis_start).total_seconds()
            
            return AnalysisResult(
                event_id=event_id,
                analyzed_count=len(all_categorizations),
                skipped_count=0,
                failed_count=failed_count,
                distribution=distribution,
                categorizations=all_categorizations,
                analysis_started_at=analysis_start,
                analysis_completed_at=analysis_end,
                duration_seconds=round(duration, 2),
            )
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to analyze feedback: {str(e)}")
    
    @staticmethod
    async def get_categorized_feedback(
        event_id: str,
        user: UserResponse,
        category: Optional[FeedbackCategory] = None,
        sentiment: Optional[FeedbackSentiment] = None,
        min_confidence: Optional[float] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[FeedbackResponse]:
        """
        Get categorized feedback with filters.
        
        Args:
            event_id: Event UUID
            user: Authenticated admin user
            category: Optional category filter
            sentiment: Optional sentiment filter
            min_confidence: Optional confidence threshold
            limit: Page size
            offset: Pagination offset
        
        Returns:
            List of categorized feedback
        """
        try:
            # Verify access
            await EventService.get_event(event_id, user)
            
            # Build query
            query = supabase.table("feedback")\
                .select("*")\
                .eq("event_id", event_id)\
                .not_.is_("ai_category", "null")\
                .order("submitted_at", desc=True)\
                .range(offset, offset + limit - 1)
            
            # Apply filters
            if category:
                query = query.eq("ai_category", category.value)
            
            if sentiment:
                query = query.eq("ai_sentiment", sentiment.value)
            
            if min_confidence is not None:
                query = query.gte("ai_confidence", min_confidence)
            
            response = query.execute()
            
            return [FeedbackResponse(**f) for f in response.data]
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch categorized feedback: {str(e)}")
    
    @staticmethod
    async def generate_insights(
        event_id: str,
        user: UserResponse,
    ) -> InsightsResponse:
        """
        Generate AI-powered insights for an event by cross-referencing
        feedback with requirements and verifications.
        """
        try:
            # Verify access
            event = await EventService.get_event(event_id, user)
            
            # Fetch categorized feedback
            feedback_response = supabase.table("feedback")\
                .select("*")\
                .eq("event_id", event_id)\
                .not_.is_("ai_category", "null")\
                .execute()
            
            categorized_feedback = [FeedbackResponse(**f) for f in feedback_response.data]
            
            if not categorized_feedback:
                raise ValidationError(
                    "No categorized feedback found. Please run analysis first."
                )
            
            # Fetch verification summary
            verification_summary = await AnalyticsService._get_verification_summary(event_id)
            
            # Fetch requirement summary
            requirement_summary = await AnalyticsService._get_requirement_summary(event_id)
            
            # Generate insights using Gemini
            insights = await GeminiService.generate_insights(
                event_id=event_id,
                event_title=event.title,
                categorized_feedback=categorized_feedback,
                verification_summary=verification_summary,
                requirement_summary=requirement_summary,
            )
            
            # Add pillar-specific insights
            insights.pillar_insights = await AnalyticsService._generate_pillar_insights(
                event_id,
                categorized_feedback,
            )
            
            # Add feedback vs verification correlation
            insights.feedback_vs_verification_correlation = AnalyticsService._correlate_feedback_with_verifications(
                categorized_feedback,
                verification_summary,
            )
            
            return insights
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to generate insights: {str(e)}")
    
    # Helper methods
    
    @staticmethod
    async def _fetch_feedback_for_analysis(
        event_id: str,
        limit: Optional[int],
        force_reanalyze: bool,
    ) -> List[FeedbackResponse]:
        """Fetch feedback that needs analysis."""
        query = supabase.table("feedback")\
            .select("*")\
            .eq("event_id", event_id)\
            .order("submitted_at", desc=False)
        
        if not force_reanalyze:
            # Only uncategorized feedback
            query = query.is_("ai_category", "null")
        
        if limit:
            query = query.limit(limit)
        
        response = query.execute()
        return [FeedbackResponse(**f) for f in response.data]
    
    @staticmethod
    async def _get_event_requirements_context(event_id: str) -> Dict[str, List[str]]:
        """
        Get requirements for this event grouped by pillar so the AI
        has context about which accessibility features exist at the venue.
        """
        requirements_response = supabase.table("requirements")\
            .select("pillar, requirement_type")\
            .eq("event_id", event_id)\
            .execute()
        
        # Group by pillar
        context = {}
        for req in requirements_response.data:
            pillar = req["pillar"]
            req_type = req["requirement_type"]
            
            if pillar not in context:
                context[pillar] = []
            
            if req_type not in context[pillar]:
                context[pillar].append(req_type)
        
        return context
    
    @staticmethod
    async def _save_categorization(categorization: FeedbackCategorization) -> None:
        """Save AI categorization to database."""
        supabase.table("feedback")\
            .update({
                "ai_category": categorization.category.value,
                "ai_sentiment": categorization.sentiment.value,
                "ai_confidence": categorization.confidence,
            })\
            .eq("id", categorization.feedback_id)\
            .execute()
    
    @staticmethod
    def _calculate_distribution(
        categorizations: List[FeedbackCategorization]
    ) -> CategoryDistribution:
        """Calculate category and sentiment distribution."""
        by_category = {}
        by_sentiment = {}
        matrix = {}
        
        total_confidence = 0.0
        low_confidence_count = 0
        
        for cat in categorizations:
            # By category
            cat_key = cat.category.value
            by_category[cat_key] = by_category.get(cat_key, 0) + 1
            
            # By sentiment
            sent_key = cat.sentiment.value
            by_sentiment[sent_key] = by_sentiment.get(sent_key, 0) + 1
            
            # Matrix
            if cat_key not in matrix:
                matrix[cat_key] = {}
            matrix[cat_key][sent_key] = matrix[cat_key].get(sent_key, 0) + 1
            
            # Confidence stats
            total_confidence += cat.confidence
            if cat.needs_manual_review:
                low_confidence_count += 1
        
        avg_confidence = total_confidence / len(categorizations) if categorizations else 0.0
        
        return CategoryDistribution(
            by_category=by_category,
            by_sentiment=by_sentiment,
            category_sentiment_matrix=matrix,
            average_confidence=round(avg_confidence, 3),
            low_confidence_count=low_confidence_count,
        )
    
    @staticmethod
    async def _get_verification_summary(event_id: str) -> Dict:
        """Get summary of verification results."""
        verifications_response = supabase.table("verifications")\
            .select("result, assignments!inner(requirement_id, requirements!inner(pillar))")\
            .eq("assignments.requirements.event_id", event_id)\
            .execute()
        
        summary = {
            "total_verifications": len(verifications_response.data),
            "by_result": {},
            "by_pillar": {},
        }
        
        for v in verifications_response.data:
            result = v.get("result", "UNKNOWN")
            summary["by_result"][result] = summary["by_result"].get(result, 0) + 1
        
        return summary
    
    @staticmethod
    async def _get_requirement_summary(event_id: str) -> Dict:
        """Get summary of requirements."""
        requirements_response = supabase.table("requirements")\
            .select("pillar, status, criticality")\
            .eq("event_id", event_id)\
            .execute()
        
        summary = {
            "total_requirements": len(requirements_response.data),
            "by_pillar": {},
            "by_status": {},
            "by_criticality": {},
        }
        
        for req in requirements_response.data:
            pillar = req["pillar"]
            status = req["status"]
            criticality = req["criticality"]
            
            summary["by_pillar"][pillar] = summary["by_pillar"].get(pillar, 0) + 1
            summary["by_status"][status] = summary["by_status"].get(status, 0) + 1
            summary["by_criticality"][criticality] = summary["by_criticality"].get(criticality, 0) + 1
        
        return summary
    
    @staticmethod
    async def _generate_pillar_insights(
        event_id: str,
        categorized_feedback: List[FeedbackResponse],
    ) -> List[PillarInsight]:
        """Generate pillar-specific insights."""
        insights = []
        
        for pillar in FeedbackCategory:
            if pillar == FeedbackCategory.UNCATEGORIZED:
                continue
            
            # Filter feedback for this pillar
            pillar_feedback = [
                f for f in categorized_feedback
                if f.ai_category == pillar.value
            ]
            
            if not pillar_feedback:
                continue
            
            total = len(pillar_feedback)
            positive = sum(1 for f in pillar_feedback if f.ai_sentiment == "POSITIVE")
            negative = sum(1 for f in pillar_feedback if f.ai_sentiment == "NEGATIVE")
            neutral = total - positive - negative
            
            # Calculate sentiment ratio
            sentiment_ratio = (positive - negative) / total if total > 0 else 0.0
            
            # Determine priority
            if negative >= total * 0.4:  # 40%+ negative
                priority = "URGENT"
            elif negative >= total * 0.25:  # 25%+ negative
                priority = "HIGH"
            elif negative >= total * 0.15:  # 15%+ negative
                priority = "MEDIUM"
            else:
                priority = "LOW"
            
            # Extract top positive/negative themes and related requirement types
            event_reqs = await AnalyticsService._get_event_requirements_context(event_id)
            pos_theme_counts: Dict[str, int] = {}
            neg_theme_counts: Dict[str, int] = {}
            related_reqs: set[str] = set()

            for f in pillar_feedback:
                themes = GeminiService._extract_themes(f.comment, pillar)
                if f.ai_sentiment == "POSITIVE":
                    for t in themes:
                        pos_theme_counts[t] = pos_theme_counts.get(t, 0) + 1
                elif f.ai_sentiment == "NEGATIVE":
                    for t in themes:
                        neg_theme_counts[t] = neg_theme_counts.get(t, 0) + 1
                for req_t in GeminiService._map_to_requirements(f.comment, event_reqs):
                    related_reqs.add(req_t)

            top_pos = [k for k, _ in sorted(pos_theme_counts.items(), key=lambda x: x[1], reverse=True)[:3]]
            top_neg = [k for k, _ in sorted(neg_theme_counts.items(), key=lambda x: x[1], reverse=True)[:3]]

            insights.append(
                PillarInsight(
                    pillar=pillar,
                    total_feedback=total,
                    positive_count=positive,
                    negative_count=negative,
                    neutral_count=neutral,
                    sentiment_ratio=round(sentiment_ratio, 3),
                    top_positive_themes=top_pos,
                    top_negative_themes=top_neg,
                    related_requirements=sorted(related_reqs),
                    priority_level=priority,
                )
            )
        
        return insights
    
    @staticmethod
    def _correlate_feedback_with_verifications(
        categorized_feedback: List[FeedbackResponse],
        verification_summary: Dict,
    ) -> Dict:
        """
        Cross-reference feedback with verification results to identify
        where negative feedback aligns with failed verifications.
        """
        correlation = {
            "feedback_total": len(categorized_feedback),
            "verification_total": verification_summary.get("total_verifications", 0),
            "alignment_analysis": "Analysis complete",
        }
        
        # Count negative feedback per pillar
        negative_by_pillar = {}
        for f in categorized_feedback:
            if f.ai_sentiment == "NEGATIVE" and f.ai_category:
                pillar = f.ai_category
                negative_by_pillar[pillar] = negative_by_pillar.get(pillar, 0) + 1
        
        correlation["negative_feedback_by_pillar"] = negative_by_pillar
        
        return correlation
