import { useState } from "react";
import { VideoOff } from "lucide-react";

interface TutorialVideoProps {
  src: string;
  title: string;
}

/**
 * 16:9 video with native controls. Never autoplays; `#t=0.1` makes browsers paint the first
 * frame as the poster. Remount it (key) to stop playback when the step changes.
 */
export function TutorialVideo({ src, title }: TutorialVideoProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-slate-950 ring-1 ring-border">
      {failed ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-slate-300">
          <VideoOff className="h-8 w-8" aria-hidden="true" />
          No se pudo cargar el video. Revisa tu conexión e inténtalo más tarde.
        </div>
      ) : (
        <video
          className="h-full w-full"
          src={`${src}#t=0.1`}
          controls
          playsInline
          preload="metadata"
          aria-label={title}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
