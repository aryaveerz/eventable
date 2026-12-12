export type UserRole = "ADMIN" | "VOLUNTEER" | "PUBLIC";
export type EventStatus = "DRAFT" | "PUBLISHED" | "COMPLETED" | "CANCELLED";
export type ZoneType = "VENUE" | "BUILDING" | "FLOOR" | "ROOM" | "AREA";
export type AccessibilityPillar = "VENUE" | "COMMUNICATION" | "SEATING" | "FACILITIES";
export type RequirementCriticality = "REQUIRED" | "IMPORTANT" | "RECOMMENDED";
export type RequirementStatus = "PENDING" | "IN_PROGRESS" | "VERIFIED" | "FAILED" | "NOT_APPLICABLE";
export type AssignmentStatus = "AVAILABLE" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type VerificationResult = "PASS" | "FAIL" | "PARTIAL" | "NOT_APPLICABLE";
export type IssueSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
export type IssueStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
export type FeedbackSentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE";
export type FeedbackCategory = "VENUE" | "COMMUNICATION" | "SEATING" | "FACILITIES" | "UNCATEGORIZED";

export interface UserResponse {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  organization_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: "bearer";
  user: UserResponse;
}

export interface EventCreate {
  title: string;
  description?: string | null;
  start_date: string;
  end_date: string;
  location: string;
  state?: string | null;
  poster_url?: string | null;
  terms_and_conditions?: string | null;
  accept_reviews?: boolean;
  map_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  timezone?: string;
}

export interface EventUpdate {
  title?: string;
  description?: string | null;
  start_date?: string;
  end_date?: string;
  location?: string;
  state?: string | null;
  poster_url?: string | null;
  terms_and_conditions?: string | null;
  accept_reviews?: boolean;
  map_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  timezone?: string;
}

export interface EventResponse {
  id: string;
  organization_id: string;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  location: string;
  state?: string | null;
  poster_url?: string | null;
  terms_and_conditions?: string | null;
  accept_reviews?: boolean;
  map_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  timezone: string;
  status: EventStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventWithStats extends EventResponse {
  total_requirements: number;
  verified_requirements: number;
  accessibility_score: number;
}

export interface ZoneCreate {
  name: string;
  description?: string | null;
  zone_type: ZoneType;
  parent_zone_id?: string | null;
  display_order?: number;
}

export interface ZoneUpdate {
  name?: string;
  description?: string | null;
  zone_type?: ZoneType;
  parent_zone_id?: string | null;
  display_order?: number;
}

export interface ZoneResponse {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  zone_type: ZoneType;
  parent_zone_id: string | null;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface ZoneWithChildren extends ZoneResponse {
  children: ZoneWithChildren[];
}

export interface ZoneTreeResponse {
  event_id: string;
  zones: ZoneWithChildren[];
  total_zones: number;
}

export type TargetValue =
  | { type: "boolean"; value: boolean }
  | { type: "number"; value: number };

export interface RequirementCreate {
  pillar: AccessibilityPillar;
  requirement_type: string;
  target_value: TargetValue;
  criticality: RequirementCriticality;
  zone_id: string;
}

export interface RequirementUpdate {
  requirement_type?: string;
  target_value?: TargetValue;
  criticality?: RequirementCriticality;
  status?: RequirementStatus;
}

export interface RequirementResponse {
  id: string;
  event_id: string;
  zone_id: string;
  pillar: AccessibilityPillar;
  requirement_type: string;
  target_value: TargetValue;
  criticality: RequirementCriticality;
  status: RequirementStatus;
  created_at: string;
  updated_at: string;
}

export interface RequirementWithDetails extends RequirementResponse {
  zone_name: string | null;
  assigned_to: string | null;
  assigned_volunteer_name: string | null;
  assignment_status: AssignmentStatus | null;
}

export interface RequirementSummary {
  total: number;
  pending: number;
  in_progress: number;
  verified: number;
  failed: number;
  not_applicable: number;
  by_pillar: Record<string, number>;
  by_criticality: Record<string, number>;
}

export interface AssignmentResponse {
  id: string;
  requirement_id: string;
  volunteer_id: string;
  status: AssignmentStatus;
  assigned_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AssignmentWithDetails extends AssignmentResponse {
  requirement_pillar: AccessibilityPillar;
  requirement_type: string;
  requirement_target_value: TargetValue;
  requirement_criticality: RequirementCriticality;
  requirement_status: RequirementStatus;
  zone_id: string;
  zone_name: string;
  zone_type: ZoneType;
  event_id: string;
  event_title: string;
  event_start_date: string;
  event_location: string;
  volunteer_name: string | null;
  volunteer_email: string | null;
}

export interface MyTasksResponse {
  assigned: AssignmentWithDetails[];
  in_progress: AssignmentWithDetails[];
  completed: AssignmentWithDetails[];
  total_tasks: number;
  pending_tasks: number;
}

export interface AssignmentSummary {
  total_assignments: number;
  assigned: number;
  in_progress: number;
  completed: number;
  cancelled: number;
  by_volunteer: Record<string, number>;
  completion_rate: number;
}

export interface VerificationCreate {
  result: VerificationResult;
  notes?: string | null;
  photo_url?: string | null;
}

export interface VerificationResponse {
  id: string;
  assignment_id: string;
  volunteer_id: string;
  result: VerificationResult;
  notes: string | null;
  photo_url: string | null;
  verified_at: string;
  created_at: string;
}

export interface VerificationHistory {
  requirement_id: string;
  requirement_pillar: string;
  requirement_type: string;
  verifications: VerificationResponse[];
  total_verifications: number;
  latest_result: VerificationResult | null;
}

export interface VerificationSummary {
  total_verifications: number;
  pass_count: number;
  fail_count: number;
  partial_count: number;
  not_applicable_count: number;
  by_pillar: Record<string, Record<string, number>>;
  pass_rate: number;
}

export interface IssueUpdate {
  description?: string;
  severity?: IssueSeverity;
  status?: IssueStatus;
}

export interface IssueResponse {
  id: string;
  verification_id: string;
  requirement_id: string;
  description: string;
  severity: IssueSeverity;
  status: IssueStatus;
  created_at: string;
  updated_at: string;
}

export interface IssueWithDetails extends IssueResponse {
  requirement_pillar: string;
  requirement_type: string;
  requirement_criticality: string;
  zone_id: string;
  zone_name: string;
  zone_type: string;
  event_id: string;
  event_title: string;
  event_start_date: string;
  verification_result: string;
  verification_notes: string;
  verification_photo_url: string | null;
  verified_by_name: string;
  verified_at: string;
}

export interface IssueSummary {
  total_issues: number;
  open: number;
  in_progress: number;
  resolved: number;
  closed: number;
  by_severity: Record<string, number>;
  by_pillar: Record<string, number>;
  critical_open: number;
  resolution_rate: number;
}

export interface PublicEventResponse {
  id: string;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  location: string;
  state?: string | null;
  poster_url?: string | null;
  terms_and_conditions?: string | null;
  accept_reviews?: boolean;
  map_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  timezone: string;
  accessibility_score: number;
  total_requirements: number;
  verified_requirements: number;
}

export interface PillarScore {
  pillar: AccessibilityPillar;
  score: number;
  total_requirements: number;
  verified_requirements: number;
}

export interface PublicZoneInfo {
  name: string;
  zone_type: ZoneType;
  description: string | null;
}

export interface PublicRequirementInfo {
  pillar: AccessibilityPillar;
  requirement_type: string;
  status: RequirementStatus;
  zone_name: string;
}

export interface PublicEventDetail extends PublicEventResponse {
  pillar_scores: Record<string, PillarScore>;
  zones: PublicZoneInfo[];
  requirements: PublicRequirementInfo[];
  average_rating: number | null;
  total_feedback: number;
}

export interface AccessibilityStats {
  event_id: string;
  event_title: string;
  accessibility_score: number;
  total_requirements: number;
  verified_requirements: number;
  failed_requirements: number;
  pending_requirements: number;
  pillar_scores: Record<string, number>;
  completion_by_pillar: Record<string, { total: number; verified: number }>;
  last_updated: string;
}

export interface FeedbackCreate {
  rating: number;
  comment: string;
  attendee_name?: string | null;
  attendee_email?: string | null;
}

export interface FeedbackResponse {
  id: string;
  event_id: string;
  attendee_name: string | null;
  attendee_email: string | null;
  rating: number;
  comment: string;
  submitted_at: string;
  ai_category: FeedbackCategory | null;
  ai_sentiment: FeedbackSentiment | null;
  ai_confidence: number | null;
}

export interface FeedbackSummary {
  total_feedback: number;
  average_rating: number;
  rating_distribution: Record<number, number>;
  positive_count: number;
  neutral_count: number;
  negative_count: number;
  by_pillar: Record<string, number>;
  recent_feedback: FeedbackResponse[];
}

export interface AnalyzeRequest {
  limit?: number | null;
  min_confidence?: number;
  force_reanalyze?: boolean;
}

export interface FeedbackCategorization {
  feedback_id: string;
  category: FeedbackCategory;
  sentiment: FeedbackSentiment;
  confidence: number;
  related_requirement_types: string[];
  key_themes: string[];
  needs_manual_review: boolean;
}

export interface CategoryDistribution {
  by_category: Record<string, number>;
  by_sentiment: Record<string, number>;
  category_sentiment_matrix: Record<string, Record<string, number>>;
  average_confidence: number;
  low_confidence_count: number;
}

export interface AnalysisResult {
  event_id: string;
  analyzed_count: number;
  skipped_count: number;
  failed_count: number;
  distribution: CategoryDistribution;
  categorizations: FeedbackCategorization[];
  analysis_started_at: string;
  analysis_completed_at: string;
  duration_seconds: number;
}

export interface PillarInsight {
  pillar: FeedbackCategory;
  total_feedback: number;
  positive_count: number;
  negative_count: number;
  neutral_count: number;
  sentiment_ratio: number;
  top_positive_themes: string[];
  top_negative_themes: string[];
  related_requirements: string[];
  priority_level: string;
}

export interface InsightsResponse {
  event_id: string;
  event_title: string;
  total_feedback_analyzed: number;
  analysis_timestamp: string;
  average_confidence: number;
  summary: string;
  overall_sentiment_score: number;
  strengths: string[];
  improvements_needed: string[];
  recommendations: string[];
  pillar_insights: PillarInsight[];
  feedback_vs_verification_correlation: Record<string, unknown>;
  urgent_issues: string[];
  high_priority_issues: string[];
  medium_priority_issues: string[];
}
