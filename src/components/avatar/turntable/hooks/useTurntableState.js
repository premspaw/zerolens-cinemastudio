import { useState, useEffect } from 'react';
import { resolveUrl } from '../../../../config/apiConfig';
import {
  LOADING_STATUSES,
  LOCATION_LOADING_STATUSES,
  PROP_LOADING_STATUSES,
} from '../turntableConstants';

export function useTurntableState({
  generating,
  generatedImage,
  activePrompt,
  activeMode = 'character',
  gallery = [],
}) {
  const [stageView, setStageView] = useState('spatial');
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inpaintOpen, setInpaintOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [statusIndex, setStatusIndex] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const activeStatuses =
    activeMode === 'location'
      ? LOCATION_LOADING_STATUSES
      : activeMode === 'prop'
      ? PROP_LOADING_STATUSES
      : LOADING_STATUSES;

  useEffect(() => {
    if (!generating) return undefined;
    setStatusIndex(0);
    const interval = setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % activeStatuses.length);
    }, 2800);
    return () => clearInterval(interval);
  }, [generating, activeStatuses]);

  const activeOrbitCards =
    gallery && gallery.length > 0
      ? gallery
          .filter((item) => item?.output_url)
          .slice(0, 12)
          .map((item, idx) => ({
            id: item.id || `gallery-item-${idx}`,
            name:
              item.character_name ||
              (item.type === 'LOCATION'
                ? 'Cinematic Location'
                : item.type === 'OBJECT'
                ? 'Studio Prop'
                : 'Character Sheet'),
            role:
              item.style ||
              (item.type === 'LOCATION'
                ? '16:9 Establishing Plate'
                : item.type === 'OBJECT'
                ? 'Isolated Studio Prop'
                : '3-Panel Turnaround'),
            archetype: (item.type || 'SHEET').toUpperCase(),
            image: resolveUrl(item.output_url),
            rawUrl: item.output_url,
            prompt: item.prompt || '',
            isUserGen: true,
          }))
      : [];

  const cardCount = activeOrbitCards.length;

  useEffect(() => {
    if (activeCardIndex >= cardCount && cardCount > 0) {
      setActiveCardIndex(0);
    }
  }, [cardCount, activeCardIndex]);

  const handlePrevCard = () => {
    if (cardCount <= 1) return;
    setActiveCardIndex((prev) => (prev > 0 ? prev - 1 : cardCount - 1));
  };

  const handleNextCard = () => {
    if (cardCount <= 1) return;
    setActiveCardIndex((prev) => (prev < cardCount - 1 ? prev + 1 : 0));
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (generatedImage || generating || cardCount <= 1) return;
      if (e.key === 'ArrowLeft') {
        setActiveCardIndex((prev) => (prev > 0 ? prev - 1 : cardCount - 1));
      }
      if (e.key === 'ArrowRight') {
        setActiveCardIndex((prev) => (prev < cardCount - 1 ? prev + 1 : 0));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cardCount, generatedImage, generating]);

  const copyPrompt = () => {
    if (!activePrompt) return;
    navigator.clipboard.writeText(activePrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleMouseMove = (e) => {
    if (!generatedImage) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 9;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -9;
    setTilt({ x, y });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  return {
    stageView,
    setStageView,
    activeCardIndex,
    setActiveCardIndex,
    isExpanded,
    setIsExpanded,
    inpaintOpen,
    setInpaintOpen,
    copied,
    promptOpen,
    setPromptOpen,
    statusIndex,
    tilt,
    activeStatuses,
    activeOrbitCards,
    cardCount,
    handlePrevCard,
    handleNextCard,
    copyPrompt,
    handleMouseMove,
    handleMouseLeave,
  };
}
