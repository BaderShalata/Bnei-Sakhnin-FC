"use client";
import React, {JSX} from "react";
import clsx from "clsx";

type LoaderCircleProps = {
    /** Diameter in pixels */
    size?: number;
    /** Stroke width in pixels */
    strokeWidth?: number;
    /** Tailwind color via currentColor, e.g. 'text-amber-500' */
    colorClassName?: string;
    /** Extra className for the wrapper */
    className?: string;
    /** Accessible label; hidden visually but exposed to screen readers */
    ariaLabel?: string;
    /** Track (background ring) opacity (0..1) */
    trackOpacity?: number;
};

export default function LoaderCircle(
    {
        size = 32,
        strokeWidth = 4,
        colorClassName = "text-red-500",
        className,
        ariaLabel = "Loading",
        trackOpacity = 0.18,
    }: LoaderCircleProps): JSX.Element {
    // Radius calculation: keep the stroke fully inside the viewBox
    const r: number = (size - strokeWidth) / 2;
    const center: number = size / 2;

    return (
        <span
            role="status"
            aria-label={ariaLabel}
            className={clsx("inline-flex items-center justify-center", className)}
            style={{width: size, height: size}}
        >
      <svg
          viewBox={`0 0 ${size} ${size}`}
          width={size}
          height={size}
          className={clsx("animate-spin", colorClassName)}
          style={{animationDuration: "1s"}} // adjust speed if you like
      >
        {/* Track ring */}
          <circle
              cx={center}
              cy={center}
              r={r}
              stroke="currentColor"
              strokeWidth={strokeWidth}
              fill="none"
              opacity={trackOpacity}
          />
          {/* Active arc (uses dash to create a partial ring, then rotate) */}
          <circle
              cx={center}
              cy={center}
              r={r}
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              fill="none"
              // dash pattern: visible length, gap length
              // tweak to change arc length
              strokeDasharray={`${Math.PI * r * 0.7} ${Math.PI * r * 1.3}`}
              strokeDashoffset="0"
          />
      </svg>

            {/* Screen-reader only text */}
            <span className="sr-only">{ariaLabel}</span>
    </span>
    );
}
