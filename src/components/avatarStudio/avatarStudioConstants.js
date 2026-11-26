import { Film, Camera, Calendar, Sparkles, Sun, Eye, Layers, Package, Cpu } from 'lucide-react';

export const UPCOMING_AVATAR_MODELS = [
  {
    id: 'upcoming_model_2',
    name: 'Model Slot 05',
    shortName: 'Slot 05',
    badge: 'Soon',
    desc: 'Reserved engine slot for upcoming model integration',
    comingSoon: true,
  },
];

export const LOCATION_QUICK_INSPIRATIONS = [
  {
    name: 'Neo-Tokyo Rain Alley',
    prompt:
      'Rain-soaked asphalt, high-contrast neon signs, steaming street vents, reflective puddles, layered holographic billboards, towering cyberpunk skyscrapers in midnight drizzle',
  },
  {
    name: 'Brutalist Concrete Hall',
    prompt:
      'Monumental raw concrete monoliths, dramatic raking light cutting through dusty air, geometric angular architecture, vast empty atrium',
  },
  {
    name: 'Fog-Shrouded Blackwood',
    prompt:
      'Gnarled bare pine trees emerging from heavy white ground fog, cold moonlight piercing damp mist, eerie stillness, mossy boulders',
  },
  {
    name: 'Tuscan Sunset Terrace',
    prompt:
      'Rolling golden hills, cypress trees silhouetted against warm violet-peach sunset, rustic stone terrace with lantern glow, vast panoramic horizon',
  },
  {
    name: 'Sahara Dunes at Dusk',
    prompt:
      'Endless rippling desert sand ridges, low raking warm sunlight, fine blowing dust particles, vast dramatic horizon, complete silence',
  },
];

export const LOCATION_STYLES = [
  {
    id: 'cinematic',
    label: 'Cinematic 35mm',
    desc: 'Panavision anamorphic film stock, organic fine grain, rich shadows',
    icon: Film,
  },
  {
    id: 'realistic',
    label: 'Hyperrealistic',
    desc: 'Ultra-clean digital sensor, razor-sharp architectural clarity',
    icon: Camera,
  },
  {
    id: 'period70s',
    label: 'Period 1970s',
    desc: 'Vintage analog Kodak tone, warm nostalgic roll-off, retro cinema',
    icon: Calendar,
  },
];

export const LOCATION_LIGHTING_CHOICES = [
  { id: 'auto', label: 'Auto (From Prompt)', icon: Sparkles },
  { id: 'golden_hour', label: 'Golden Hour', icon: Sun },
  { id: 'moody_night', label: 'Moody Night', icon: Eye },
  { id: 'overcast_fog', label: 'Overcast & Fog', icon: Layers },
];

export const PROP_STYLES = [
  {
    id: 'studio',
    label: 'Studio Product',
    desc: 'Ultra-clean commercial macro lighting, seamless studio isolation',
    icon: Package,
  },
  {
    id: 'cinematic',
    label: 'Movie Prop',
    desc: 'Production prop, authentic battle-worn patina and subtle wear',
    icon: Film,
  },
  {
    id: 'scifi',
    label: 'Sci-Fi Hardware',
    desc: 'Titanium and carbon composite, glowing LED micro-circuitry',
    icon: Cpu,
  },
];

export const PROP_SUGGESTIONS = [
  {
    name: 'Tactical Blaster',
    material: 'Matte Black Polymer & Carbon Fiber',
    desc: 'Sleek modular combat sidearm with integrated red targeting laser',
  },
  {
    name: 'Vintage 35mm Camera',
    material: 'Brushed Aluminum & Vulcanite Grip',
    desc: 'Vintage mechanical rangefinder camera with coated glass 50mm f/1.4 lens',
  },
  {
    name: 'Cyber Katana',
    material: 'Damascus Titanium & G10 Composite',
    desc: 'Futuristic curved blade with etched micro-circuitry and matte black hilt',
  },
  {
    name: 'Antique Pocket Watch',
    material: 'Engraved 18K Yellow Gold & Enamel Dial',
    desc: 'Victorian open-face pocket watch with exposed tourbillon escapement mechanism',
  },
  {
    name: 'Vintage Cruiser Bicycle',
    material: 'Chrome Plating, Sage Enamel & Tan Leather',
    desc: 'Classic 1960s steel-frame city commuter bicycle with leather sprung saddle',
  },
  {
    name: 'Sci-Fi Holo-Communicator',
    material: 'Titanium Casing & Holographic Emitter',
    desc: 'Handheld holographic disk with glowing blue optical projector array',
  },
];
