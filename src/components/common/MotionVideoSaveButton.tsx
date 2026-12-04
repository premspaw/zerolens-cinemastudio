import { Download, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useGalleryShareFile } from '../../features/ZeroEdits/utils/mobileGallerySave';

type Props = {
  url: string;
  filename: string;
  preload?: boolean;
  className?: string;
};

export default function MotionVideoSaveButton({ url, filename, preload = true, className }: Props) {
  const { isMobile, isPreparing, isSharing, feedback, saveToGallery } =
    useGalleryShareFile(url, filename, preload, 'ZeroLens Motion Video', null, 'video', true);
  const busy = isPreparing || isSharing;
  const label = isMobile ? 'Save to Gallery' : 'Download Video';

  return (
    <div className={cn('min-w-0', className)}>
      <button
        type="button"
        disabled={busy}
        onClick={(event) => {
          event.stopPropagation();
          void saveToGallery();
        }}
        className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#D5FF40] px-2.5 py-2 text-xs font-bold text-black cursor-pointer hover:bg-[#E5FF80] focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait disabled:opacity-70"
      >
        {busy ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Download className="size-4 shrink-0" />}
        {isPreparing ? 'Preparing Video' : isSharing ? 'Opening' : label}
      </button>
      {feedback && (
        <p role="status" className="mt-1 max-w-[28rem] text-[11px] leading-snug text-white/75">{feedback}</p>
      )}
    </div>
  );
}
