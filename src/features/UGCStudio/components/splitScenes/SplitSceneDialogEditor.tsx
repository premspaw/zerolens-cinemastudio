import React from 'react';

interface SplitSceneDialogEditorProps {
  dialog: string;
  onDialogChange: (text: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
}

export default function SplitSceneDialogEditor({
  dialog,
  onDialogChange,
  textareaRef,
}: SplitSceneDialogEditorProps) {
  return (
    <div className="flex-1 text-left w-full font-['Poppins',sans-serif]">
      <textarea
        ref={textareaRef}
        value={dialog}
        onChange={(e) => onDialogChange(e.target.value)}
        rows={2}
        className="w-full bg-white/5 border border-white/10 hover:border-white/20 rounded-lg px-2.5 py-1 text-[10px] text-white/90 leading-snug font-mono resize-none min-h-[42px] max-h-[72px] focus:outline-none focus:border-[#D5FF40]/40 transition-all scrollbar-thin scrollbar-thumb-white/10"
        placeholder="Edit dialogue..."
      />
    </div>
  );
}

