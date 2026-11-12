import type { HeaderTab } from "@zeroedits/components/AppleDockNav";

export interface ClayStudioViewProps {
  onSwitchToTab?: (tab: HeaderTab) => void;
  onSendScriptToStudio?: (scriptText: string, title?: string) => void;
  onSendToScriptBank?: (topic: string) => void;
}

export interface ClayTopicPreset {
  id: string;
  emoji: string;
  title: string;
  hookLine: string;
  pillWord: string;
  metricNumber: string;
  metricLabel: string;
  subtitle: string;
  subtitleHighlight: string;
  characterName: string;
  heroObject: string;
  personality: string;
  worldDesc: string;
  masterPrompt: string;
  explanation: string;
}

export const CLAY_PRESETS: ClayTopicPreset[] = [
  {
    id: "honey",
    emoji: "🍯",
    title: "HONEY NEVER SPOILS",
    hookLine: "Honey never spoils.",
    pillWord: "NEVER",
    metricNumber: "3,000",
    metricLabel: "YEARS",
    subtitle: "Found in Egyptian tombs, still edible",
    subtitleHighlight: "edible",
    characterName: "Horus the Honey Jar",
    heroObject: "smiling honey jar with clay lid and amber honey",
    personality: "Smug, immortal ancient elder",
    worldDesc: "Soft peach clay kitchen table (#FBE8D3) with diffuse studio lighting",
    masterPrompt:
      'Handmade claymation 3D, 9:16, 5 s. A smiling honey jar character with big glossy eyes drops onto a soft peach clay table, squashes and bounces. Plasticine texture with visible fingerprints, soft studio lighting, subtle grain, warm cream and amber palette. Slow camera push-in. Chunky cream title text "HONEY NEVER SPOILS" pops in word by word with "NEVER" in a coral pill. A clay bar chart grows to "3,000 YEARS", then a subtitle "Found in Egyptian tombs, still edible". Stop-motion feel at 12 fps.',
    explanation:
      "Because of zero moisture and high acidity, bacteria and microorganisms physically cannot survive inside pure honey.",
  },
  {
    id: "octopus",
    emoji: "🐙",
    title: "OCTOPUS HAS 3 HEARTS",
    hookLine: "An octopus has three hearts.",
    pillWord: "3 HEARTS",
    metricNumber: "3",
    metricLabel: "HEARTS",
    subtitle: "Two stop beating when they swim",
    subtitleHighlight: "stop beating",
    characterName: "Ollie the Clay Octopus",
    heroObject: "curious terracotta clay octopus with bead eyes and wiggling clay tentacles",
    personality: "Charming, multitasking alien marvel",
    worldDesc: "Deep teal clay ocean diorama (#2A9D8F) with clay bubbles and coral stones",
    masterPrompt:
      'Handmade claymation 3D, 9:16, 5 s. A charming terracotta clay octopus with bead eyes drops onto a soft turquoise clay seafloor, squashes and bounces. Plasticine texture with visible thumbprints, soft studio lighting, subtle grain. Slow camera push-in. Chunky title "OCTOPUS HAS 3 HEARTS" pops in with "3 HEARTS" in a coral pill. Three pulsing clay hearts light up with a counter "3 HEARTS", then subtitle "Two stop beating when they swim". Stop-motion feel at 12 fps.',
    explanation:
      "Two branchial hearts pump blue copper-rich blood through the gills, while one systemic heart circulates it to the body.",
  },
  {
    id: "banana",
    emoji: "🍌",
    title: "BANANAS ARE BERRIES",
    hookLine: "Bananas are scientifically berries.",
    pillWord: "BERRIES",
    metricNumber: "100%",
    metricLabel: "BOTANICAL",
    subtitle: "Strawberries are not even real berries",
    subtitleHighlight: "not real berries",
    characterName: "Barnaby the Clay Banana",
    heroObject: "cheerful yellow clay banana with expressive clay eyebrows and tiny clay shoes",
    personality: "Playful, smug botanical rule-breaker",
    worldDesc: "Warm cream clay countertop (#FFFDF7) with mini clay leaves and soil pot",
    masterPrompt:
      'Handmade claymation 3D, 9:16, 5 s. A cheerful yellow clay banana character with glossy bead eyes drops onto a warm peach clay surface, squashing and bouncing playfully. Plasticine modeling clay with visible fingerprints. Title "BANANAS ARE BERRIES" pops in word-by-word with "BERRIES" in a coral pill. A clay botanical badge stamps "100% BOTANICAL", followed by subtitle "Strawberries are not even real berries". Stop-motion 12 fps.',
    explanation:
      "In botanical terms, a berry comes from a flower with a single ovary, making bananas, avocados, and tomatoes true berries.",
  },
  {
    id: "trees",
    emoji: "🌲",
    title: "TREES TALK UNDERGROUND",
    hookLine: "Trees talk to each other underground.",
    pillWord: "TALK",
    metricNumber: "500+",
    metricLabel: "METERS",
    subtitle: "Through a secret fungal internet",
    subtitleHighlight: "fungal internet",
    characterName: "Rowan the Clay Pine",
    heroObject: "wise mini clay pine tree with mossy clay canopy and clay root tendrils",
    personality: "Ancient subterranean communicator",
    worldDesc: "Layered clay forest soil diorama with glowing terracotta mycelium threads",
    masterPrompt:
      'Handmade claymation 3D, 9:16, 5 s. A stylized clay pine tree with glowing clay root tendrils drops onto a terracotta soil bed, squashes and settles. Plasticine texture, soft cinematic rim lighting. Title "TREES TALK UNDERGROUND" pops in with "TALK" in a coral capsule. Clay network lines pulse to "500+ METERS", then subtitle "Through a secret fungal internet". Stop-motion 12 fps.',
    explanation:
      "Mycorrhizal fungal networks connect tree roots across entire forests, sharing carbon, nutrients, and warning signals of pest attacks.",
  },
];

