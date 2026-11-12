import React from "react";
import {
  Lightbulb, User, Briefcase, Compass, Users, Heart
} from "lucide-react";
import { type HeaderTab } from "@zeroedits/components/AppleDockNav";
import { type LifeCategory } from "@zeroedits/lib/zee-brain";

interface YouViewProps {
  userName?: string;
  userRole?: string;
  onSwitchToTab?: (tab: HeaderTab) => void;
  onSelectTopicForScript?: (topic: string, matchedFormat?: string) => void;
}

const LIFE_CATEGORIES: LifeCategory[] = [
  "insight",
  "work",
  "travel",
  "personal",
  "family",
  "relationships",
];

const GALLERY_CATEGORIES: Exclude<LifeCategory, "insight">[] = [
  "work",
  "travel",
  "personal",
  "family",
  "relationships",
];

const CATEGORY_ICONS: Record<LifeCategory, React.ReactNode> = {
  insight: <Lightbulb size={14} />,
  personal: <User size={14} />,
  work: <Briefcase size={14} />,
  travel: <Compass size={14} />,
  family: <Users size={14} />,
  relationships: <Heart size={14} />,
};

const STORY_STARTERS: { label: string; prompt: string; category: LifeCategory }[] = [
  { label: "A moment that changed my mind", prompt: "A moment that changed how I see things was...", category: "insight" },
  { label: "Someone who shaped me", prompt: "Someone who had a real impact on me was...", category: "relationships" },
  { label: "Something I learned at work", prompt: "Something I learned through my work was...", category: "work" },
];


export {
  LIFE_CATEGORIES,
  GALLERY_CATEGORIES,
  CATEGORY_ICONS,
  STORY_STARTERS
};
export type { YouViewProps };
