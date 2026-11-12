import { Flame, TrendingUp, Cake, Heart, Megaphone, Zap } from 'lucide-react';

export const SEED_TEMPLATES = [];

export const CATEGORIES = [
  { id: 'all', label: 'All Templates', icon: Flame, color: 'text-[#D5FF40]' },
  { id: 'trending', label: 'Trending', icon: TrendingUp, color: 'text-amber-400' },
  { id: 'birthday', label: 'Happy Birthday', icon: Cake, color: 'text-pink-400' },
  { id: 'wedding', label: 'Wedding & Romance', icon: Heart, color: 'text-rose-400' },
  { id: 'marketing', label: 'Marketing & Ads', icon: Megaphone, color: 'text-cyan-400' },
  { id: 'viral', label: 'Viral & Reels', icon: Zap, color: 'text-purple-400' },
];

