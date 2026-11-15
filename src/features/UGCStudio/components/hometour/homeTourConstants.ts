import React, { useState, useEffect } from 'react';
import { 
  Upload, X, Plus, MapPin, Home, Camera, 
  Film, Loader2, ChevronDown, Play,
  Building, Trees, Sofa, UtensilsCrossed,
  Bath, BedDouble, Car, Maximize,
  ChevronLeft, ChevronRight, FileText, Sparkles, RefreshCw, Scissors, Trash2
} from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import GalleryGrid from '../GalleryGrid';
import MentionTextarea, { roomToMentionToken } from '../MentionTextarea';
import { useShorts } from '../../../../hooks/useShorts';
import { fileToBase64, resizeImage } from '../../utils/imageUtils';
import { uploadToSupabase } from '../../utils/storageUtils';
import { getApiUrl, resolveUrl } from '../../../../config/apiConfig';
import { GoogleGenAI } from '@google/genai';
import { motion } from 'motion/react';

// ── Room slot definition ─────────────────────────────────────
interface RoomSlot {
  id: string;
  label: string;
  icon: any;
  images: { url: string; file: File }[];
  script: string;       // AI generated per room
  prompt: string;       // Veo prompt per room
  generatedVideo: string | null;
  duration: number;     // seconds for this room shot
}

// ── Default room slots ────────────────────────────────────────
const DEFAULT_ROOMS: Omit<RoomSlot, 'images' | 'script' | 'prompt' | 'generatedVideo'>[] = [
  { id: 'front',    label: 'Front Elevation', icon: Building, duration: 10 },
  { id: 'living',   label: 'Living Room',     icon: Sofa,     duration: 10 },
  { id: 'kitchen',  label: 'Kitchen',         icon: UtensilsCrossed, duration: 10 },
  { id: 'bedroom1', label: 'Bedroom 1',       icon: BedDouble, duration: 10 },
  { id: 'bedroom2', label: 'Bedroom 2',       icon: BedDouble, duration: 10 },
  { id: 'bathroom', label: 'Bathroom',        icon: Bath,      duration: 10 },
  { id: 'lawn',     label: 'Lawn / Garden',   icon: Trees,     duration: 10 },
  { id: 'parking',  label: 'Parking / Garage',icon: Car,       duration: 10 },
];

// ── Prompt builder per room ───────────────────────────────────
const buildRoomTourPrompt = (params: {
  roomLabel: string;
  roomScript: string;
  hasRealtor: boolean;
  propertyName: string;
  shotIndex: number;
  totalRooms: number;
  tourStyle: string;
}): string => {
  const { roomLabel, roomScript, hasRealtor, propertyName, shotIndex, totalRooms, tourStyle } = params;

  const isFirst = shotIndex === 0;
  const isLast = shotIndex === totalRooms - 1;

  const positionNote = isFirst
    ? 'Opening shot — establish the property, confident welcoming energy.'
    : isLast
    ? 'Closing shot — warm sign-off, inviting the viewer to inquire.'
    : `Room ${shotIndex + 1} of ${totalRooms} — smooth continuation of the tour.`;

  const styleMap: Record<string, string> = {
    luxury:    'Premium cinematic walkthrough, slow confident movement, aspirational lighting, high-end real estate aesthetic',
    friendly:  'Warm friendly walkthrough, natural light, approachable agent energy, authentic UGC style',
    energetic: 'Dynamic fast-paced walkthrough, enthusiastic agent, handheld energy, engaging direct-to-camera',
    minimal:   'Clean minimal aesthetic, slow steady movement, architecture-focused, natural light',
  };

  return `
8-second real estate home tour video clip.
Property: ${propertyName || 'Luxury Property'}
Room: ${roomLabel}
Position: ${positionNote}

${hasRealtor
  ? `REALTOR WALKTHROUGH: The realtor/agent enters the ${roomLabel} from the doorway, 
turns to face the camera with a welcoming expression, gestures around the room 
highlighting key features, and speaks: "${roomScript}"`
  : `PROPERTY SHOWCASE: Smooth cinematic pan through the ${roomLabel}, 
highlighting key architectural features, natural lighting, and spatial quality. 
Voice-over style: "${roomScript}"`
}

CAMERA MOVEMENT: 
- Start: Wide establishing shot of the full ${roomLabel}
- Middle: Slow pan or push-in showing room details  
- End: Return to realtor/agent facing camera if present

STYLE: ${styleMap[tourStyle] || styleMap.friendly}
UGC real estate aesthetic — shot on iPhone or high-end phone camera.
Natural lighting where possible. Show the space at its best.
NO jump cuts. Smooth continuous motion. 8 seconds total.
`.trim();
};

// ── Script builder per room ───────────────────────────────────
const buildRoomScript = (params: {
  roomLabel: string;
  propertyDetails: string;
  tourTone: string;
  isFirst: boolean;
  isLast: boolean;
}): string => {
  const { roomLabel, propertyDetails, tourTone, isFirst, isLast } = params;

  if (isFirst) {
    return `Welcome to this stunning property. Let me take you on a tour — starting right here at the ${roomLabel}.`;
  }
  if (isLast) {
    return `And that's the full tour! This property is truly special. If you'd like to schedule a visit, reach out today.`;
  }

  const roomScripts: Record<string, Record<string, string>> = {
    friendly: {
      'Living Room':    "And this is the living room — so much natural light, perfect for the whole family.",
      'Kitchen':        "Look at this kitchen! Fully modular, great counter space, and that view from the window.",
      'Bedroom 1':      "The master bedroom — spacious, great ventilation, fits a king bed easily.",
      'Bedroom 2':      "Second bedroom here — perfect for kids or a home office, nice and airy.",
      'Bathroom':       "The bathroom is really well done — clean tiles, good fittings, excellent water pressure.",
      'Lawn / Garden':  "Step outside — this lawn area is gorgeous. Perfect for morning chai or family evenings.",
      'Parking / Garage': "And the parking — covered, secure, easily fits two cars.",
    },
    luxury: {
      'Living Room':    "The grand living space — floor to ceiling windows, premium finishes, designed for entertaining.",
      'Kitchen':        "A chef's kitchen — Italian modular cabinets, quartz countertops, top-of-line appliances.",
      'Bedroom 1':      "The master suite — a sanctuary. Walk-in wardrobe, en-suite bath, city views.",
      'Bedroom 2':      "Second bedroom — equally appointed, built-in storage, abundant natural light.",
      'Bathroom':       "The en-suite — spa-like finishes, rain shower, heated flooring.",
      'Lawn / Garden':  "The private garden — landscaped, intimate, your own outdoor retreat.",
      'Parking / Garage': "Secured basement parking for two vehicles with direct lift access.",
    },
  };

  const toneScripts = roomScripts[tourTone] || roomScripts.friendly;
  return toneScripts[roomLabel] || `Here's the ${roomLabel} — beautifully designed and full of natural light.`;
};

// ── Main Component ────────────────────────────────────────────
export type { RoomSlot };
export { DEFAULT_ROOMS, buildRoomTourPrompt, buildRoomScript };
