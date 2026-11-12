import { execSync } from 'child_process';
import fs from 'fs';

const original = execSync('git show HEAD:src/components/pages/DirectorAgentPage.jsx', { maxBuffer: 20 * 1024 * 1024, encoding: 'utf8' });
const lines = original.split('\n');

const storyboardLines = lines.slice(3401, 3783); // 3401 is '<>', 3782 is '</>'

const storyboardContent = `import React from 'react';
import {
    Play, X, Clapperboard, Plus, Loader2, Sparkles, Trash2, Sparkle, RefreshCw,
    Maximize2, CornerDownRight, Volume2, ShieldCheck, Video, Split, Film, Check, ArrowRight
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';
import { COMMERCIAL_PRESETS } from './directorConstants';

export function StoryboardGrid({ studio }) {
    const {
        isPlayingSequence, setIsPlayingSequence,
        generatedClips,
        sequenceIndex, setSequenceIndex,
        sequenceVideoRef,
        handleSequenceEnded,
        shots,
        activeSceneTab,
        scenes,
        handleUpdateScene,
        handleApplyPreset,
        handleGenerateShot,
        handleExtendShot,
        handlePolishShotWithAstra,
        polishingShotIndex,
        handleShotMotionChange,
        handleAddShotToActiveScene,
        setActiveLightboxImage,
        setShots
    } = studio;

    return (
${storyboardLines.join('\n')}
    );
}
`;

fs.writeFileSync('src/components/director/StoryboardGrid.jsx', storyboardContent);
console.log('StoryboardGrid rewritten cleanly! Line count:', storyboardLines.length);

