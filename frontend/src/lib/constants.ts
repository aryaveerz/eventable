import type { AccessibilityPillar } from "./types";

export const PILLAR_ORDER: AccessibilityPillar[] = [
  "VENUE",
  "COMMUNICATION",
  "SEATING",
  "FACILITIES",
];

export const PILLAR_META: Record<
  AccessibilityPillar,
  { label: string; shortLabel: string; description: string; iconName: string }
> = {
  VENUE: {
    label: "Venue Access",
    shortLabel: "Venue",
    description: "Arrival, parking, ramps, entrances, lifts, and step-free pathways.",
    iconName: "Building2",
  },
  COMMUNICATION: {
    label: "Communication",
    shortLabel: "Communication",
    description: "Braille signage, announcements, interpreters, large print, and visual alerts.",
    iconName: "MessageSquareText",
  },
  SEATING: {
    label: "Seating and Viewing",
    shortLabel: "Seating",
    description: "Wheelchair spaces, companion seating, aisle widths, and accessible rows.",
    iconName: "Armchair",
  },
  FACILITIES: {
    label: "Facilities and Assistance",
    shortLabel: "Facilities",
    description: "Accessible restrooms, water fountains, concessions, changing places, and sensory rooms.",
    iconName: "Accessibility",
  },
};

export const REQUIREMENT_TYPES_BY_PILLAR: Record<AccessibilityPillar, string[]> = {
  VENUE: [
    "wheelchair_ramp",
    "accessible_entrance",
    "accessible_parking_spaces",
    "elevator_available",
    "accessible_pathways",
    "level_entrance",
  ],
  COMMUNICATION: [
    "braille_signage",
    "audio_announcements",
    "sign_language_interpreter",
    "accessible_website",
    "large_print_materials",
    "visual_alerts",
  ],
  SEATING: [
    "wheelchair_spaces",
    "companion_seating",
    "aisle_width",
    "transfer_seating",
    "accessible_rows",
  ],
  FACILITIES: [
    "accessible_restroom",
    "wheelchair_accessible_fountain",
    "accessible_concessions",
    "changing_places_facility",
    "sensory_room",
  ],
};

export function formatRequirementType(raw: string): string {
  return raw
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
