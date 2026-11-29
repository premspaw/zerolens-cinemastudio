import { inferStudioFolder } from '../../store';
import { Layers, Image as ImageIcon, Video, User, Bot, Box, ArrowBigUpDash } from 'lucide-react';

export const getStudioBadge = (item) => {
  const s = item?.studio || inferStudioFolder(item);
  if (s === 'marketing') return { label: 'Marketing', icon: '🚀', color: 'bg-lime-500/20 text-[#D5FF40] border-lime-500/40 shadow-sm' };
  if (s === 'ugc') return { label: 'UGC Studio', icon: '📱', color: 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-sm' };
  if (s === 'remix') return { label: 'Remix', icon: '🔄', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm' };
  if (s === 'avatar') return { label: 'Avatar', icon: '👤', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm' };
  return { label: 'Cinema', icon: '🎬', color: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40 shadow-sm' };
};

export const ensureDataUri = (str) => {
  if (!str || typeof str !== 'string') return str;
  if (str.startsWith('http') || str.startsWith('data:') || str.startsWith('blob:') || str.length < 50) return str;
  return `data:image/jpeg;base64,${str}`;
};

export const parseNameAndAgeFromPrompt = (prompt) => {
  if (!prompt || typeof prompt !== 'string') return null;
  
  let name = '';
  let age = '';
  
  const nameMatch = prompt.match(/(?:NAME|NAME\/SPECIES|SCENE):\s*"([^"]+)"/i) || 
                    prompt.match(/(?:NAME|NAME\/SPECIES|SCENE):\s*'([^']+)'/i) ||
                    prompt.match(/(?:NAME|NAME\/SPECIES|SCENE):\s*([^·,]+)/i);
                    
  const ageMatch = prompt.match(/AGE:\s*"([^"]+)"/i) || 
                   prompt.match(/AGE:\s*'([^']+)'/i) ||
                   prompt.match(/AGE:\s*([^·,]+)/i);
                   
  if (nameMatch) {
    name = nameMatch[1].split('·')[0].trim();
    name = name.replace(/^["']|["']$/g, '').trim();
    name = name.replace(/\s*\([^)]+\)$/, '').trim();
  }
  
  if (ageMatch) {
    age = ageMatch[1].split('·')[0].trim();
    age = age.replace(/^["']|["']$/g, '').trim();
  }
  
  if (name) {
    const cleanName = name.replace(/[^a-zA-Z0-9\s_-]/g, '').toUpperCase().trim();
    if (
      cleanName === 'CHARACTER' || 
      cleanName === 'OBJECT' || 
      cleanName === 'LOCATION' || 
      cleanName === 'POSE' || 
      cleanName === 'CREATURE' || 
      cleanName === 'SHOT' ||
      cleanName === 'PROP OBJECT' ||
      cleanName === 'SCENIC LOCATION' ||
      cleanName === 'UNTITLED SCENE'
    ) {
      return null;
    }
    
    let cleanAge = '';
    if (age) {
      cleanAge = age.replace(/[^0-9]/g, '').trim();
      if (!cleanAge) {
        cleanAge = age.toUpperCase().trim();
      }
    }
    
    return { name: cleanName, age: cleanAge };
  }
  
  return null;
};

export const ASSET_TABS = [
  { id: 'all', label: 'All Media', icon: Layers },
  { id: 'images', label: 'Images', icon: ImageIcon },
  { id: 'videos', label: 'Videos', icon: Video },
  { id: 'characters', label: 'Characters', icon: User },
  { id: 'marketing', label: 'Marketing', icon: Bot },
  { id: 'matrix', label: 'Movie Matrix', icon: Box },
  { id: 'models', label: 'AI Models', icon: Box },
  { id: 'upscaled', label: 'Upscaled', icon: ArrowBigUpDash },
];

export const STUDIO_FILTER_OPTIONS = [
  { id: 'all', label: 'All Studios', icon: '🌌' },
  { id: 'cinema', label: 'Cinema Studio', icon: '🎬' },
  { id: 'marketing', label: 'Marketing Studio', icon: '🚀' },
  { id: 'ugc', label: 'UGC Studio', icon: '📱' },
  { id: 'remix', label: 'Remix Studio', icon: '🔄' },
  { id: 'avatar', label: 'Avatar Character', icon: '👤' },
];

