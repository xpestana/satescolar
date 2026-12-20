import { cn } from "@/lib/utils";
import wave from "@/assets/mascot/wave.webp";
import point from "@/assets/mascot/point.webp";
import thumbsUp from "@/assets/mascot/thumbs-up.webp";
import thinking from "@/assets/mascot/thinking.webp";
import celebrate from "@/assets/mascot/celebrate.webp";
import tablet from "@/assets/mascot/tablet.webp";

/** Poses of the tutorial mascot (anime-style girl, made with Magnific on 2026-12-20). */
export type MascotPose =
  "wave" | "point" | "thumbs-up" | "thinking" | "celebrate" | "tablet";

const POSES: Record<MascotPose, string> = {
  wave,
  point,
  "thumbs-up": thumbsUp,
  thinking,
  celebrate,
  tablet,
};

interface MascotProps {
  pose: MascotPose;
  className?: string;
  /** Gentle up-and-down motion (off when the user prefers reduced motion). */
  float?: boolean;
}

/** Decorative: hidden from screen readers, the dialog text says everything. */
export function Mascot({ pose, className, float = false }: MascotProps) {
  return (
    <img
      src={POSES[pose]}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn(
        "pointer-events-none select-none object-contain drop-shadow-md",
        float && "motion-safe:animate-tutorial-float",
        className,
      )}
    />
  );
}
