import { cn } from "@/lib/utils";

/**
 * Geometric KINETIQ "K" emblem with negative-space lightning cut.
 * Mirrors the brand silhouette recolored to the active surface theme.
 */
export function KinetiqMark({
  className,
  ...props
}: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 86"
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M 0.0,11.0 Q 0.0,0.0 11.0,0.0 L 32.9,0.0 Q 43.0,0.0 43.0,10.1 L 43.0,21.0 L 19.0,44.0 L 40.5,44.0 L 40.5,64.0 L 20.8,84.2 Q 19.0,86.0 16.5,86.0 L 9.1,86.0 Q 0.0,86.0 0.0,76.9 Z" />
      <path d="M 43.0,21.0 L 61.7,2.3 Q 64.0,0.0 67.3,0.0 L 86.9,0.0 Q 91.0,0.0 93.4,3.3 L 95.2,5.7 Q 99.0,11.0 94.3,15.5 L 69.0,40.0 L 43.0,40.0 Z" />
      <path d="M 40.5,64.0 L 69.0,40.0 L 94.7,68.3 Q 99.0,73.0 95.4,78.2 L 92.4,82.6 Q 90.0,86.0 85.8,86.0 L 52.4,86.0 Q 49.0,86.0 46.6,83.5 L 40.5,77.0 Z" />
    </svg>
  );
}

/**
 * Full KINETIQ brand lockup where the lime K emblem leads "INETIQ",
 * optionally showing the brand slogan below.
 */
export function KinetiqWordmark({
  className,
  markClassName,
  showSlogan = false,
}: {
  className?: string;
  markClassName?: string;
  showSlogan?: boolean;
}) {
  return (
    <span className={cn("inline-flex flex-col items-start", className)}>
      <span className="inline-flex items-center gap-[0.14em] leading-none">
        <KinetiqMark className={cn("h-[0.92em] w-auto text-[#b4f135]", markClassName)} />
        <span className="sr-only">K</span>
        <span>INETIQ</span>
      </span>
      {showSlogan ? (
        <span className="mt-2 inline-flex w-full items-center gap-2 font-mono text-[10px] font-medium tracking-[0.22em] text-[#a1a1aa] uppercase">
          <span className="h-px flex-1 bg-[#b4f135]/60" aria-hidden="true" />
          <span>Veni, Vidi, Vici</span>
          <span className="h-px flex-1 bg-[#b4f135]/60" aria-hidden="true" />
        </span>
      ) : null}
    </span>
  );
}
