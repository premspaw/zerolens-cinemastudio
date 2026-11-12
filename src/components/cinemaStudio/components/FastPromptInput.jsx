import React, { useEffect } from 'react';

// True Zero-Latency Uncontrolled Native Textarea — 0ms typing lag, 0 React re-renders on keystrokes
export const FastPromptInput = React.memo(({
  textareaRef,
  promptText,
  handleTextChange,
  canGenerate,
  handleGenerate,
  activeTab
}) => {
  const isTypingRef = React.useRef(false);

  // Auto-resize textarea height smoothly and synchronously to avoid frame flashes or cursor jumping
  const adjustHeight = React.useCallback(() => {
    const tx = textareaRef?.current;
    if (!tx) return;
    tx.style.height = 'auto';
    const targetHeight = Math.min(Math.max(tx.scrollHeight, 38), 180);
    tx.style.height = `${targetHeight}px`;
  }, [textareaRef]);

  // Keep DOM value in sync with external promptText updates
  useEffect(() => {
    const tx = textareaRef?.current;
    if (!tx) return;
    if (isTypingRef.current) return;
    if (tx.value !== (promptText || '') && document.activeElement !== tx) {
      tx.value = promptText || '';
      adjustHeight();
    }
  }, [promptText, textareaRef, adjustHeight]);

  // Initial height adjust on mount
  useEffect(() => {
    adjustHeight();
  }, [adjustHeight]);

  const handleInput = (e) => {
    isTypingRef.current = true;
    adjustHeight();
    handleTextChange(e, false);
  };

  const handleBlur = (e) => {
    isTypingRef.current = false;
    handleTextChange(e, true);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const val = (textareaRef?.current?.value || '').trim();
      if (canGenerate || val) {
        handleGenerate(val);
      }
    }
  };

  return (
    <textarea
      ref={textareaRef}
      defaultValue={promptText || ''}
      onInput={handleInput}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      placeholder={
        activeTab === 'image'
          ? "Describe your premium image masterwork — subject, lighting, style preset... Type @ to tag reference elements."
          : "Describe your cinematic video scenario — camera movements, lighting, mood... Type @ to tag reference elements."
      }
      rows={2}
      className="w-full bg-transparent text-xs text-white placeholder-white/20 outline-none resize-none font-medium leading-relaxed custom-scrollbar py-2 min-h-[38px] max-h-[180px]"
    />
  );
});

