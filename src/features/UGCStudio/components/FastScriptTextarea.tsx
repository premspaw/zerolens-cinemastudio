import React, { useState, useEffect, useRef } from 'react';

export const FastScriptTextarea = React.memo(({
  value,
  onChange,
  placeholder,
  className
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  className?: string;
}) => {
  const [localVal, setLocalVal] = useState(value || '');
  const isTypingRef = useRef(false);
  const debounceTimerRef = useRef<any>(null);

  useEffect(() => {
    if (!isTypingRef.current && (!document.activeElement || document.activeElement.tagName !== 'TEXTAREA')) {
      setLocalVal(value || '');
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    isTypingRef.current = true;
    setLocalVal(next);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      if (!document.activeElement || document.activeElement.tagName !== 'TEXTAREA') {
        isTypingRef.current = false;
      }
      React.startTransition(() => {
        onChange(next);
      });
    }, 600);
  };

  const handleBlur = () => {
    isTypingRef.current = false;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    onChange(localVal);
  };

  return (
    <textarea
      value={localVal}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
      placeholder={placeholder}
    />
  );
});

FastScriptTextarea.displayName = 'FastScriptTextarea';

