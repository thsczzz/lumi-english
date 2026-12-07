import Image from "next/image";
import { MASCOT, brand, type MascotVariant } from "@/config/brand";
import { cn } from "@/lib/cn";

export function Mascot({ variant = "happy", size = 120, className, float, priority }: { variant?: MascotVariant; size?: number; className?: string; float?: boolean; priority?: boolean }) {
  return (
    <Image
      src={MASCOT[variant]}
      alt={`${brand.mascotName}, o mascote`}
      width={size}
      height={size}
      priority={priority}
      className={cn("select-none object-contain drop-shadow-[0_14px_14px_rgba(21,26,54,0.16)]", float && "animate-float will-change-transform", className)}
      style={{ width: size, height: "auto" }}
      draggable={false}
    />
  );
}
