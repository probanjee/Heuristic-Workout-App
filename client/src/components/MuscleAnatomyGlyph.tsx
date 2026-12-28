import React from "react";

interface MuscleAnatomyGlyphProps {
  muscle: string;
  className?: string;
}

export function MuscleAnatomyGlyph({
  muscle,
  className = "my-1.5 h-11 w-11",
}: MuscleAnatomyGlyphProps) {
  const key = muscle.toLowerCase();
  const isBack =
    key.includes("back") ||
    key.includes("lat") ||
    key.includes("triceps") ||
    key.includes("hamstring") ||
    key.includes("glute");
  const isLower =
    key.includes("quad") ||
    key.includes("leg") ||
    key.includes("hamstring") ||
    key.includes("glute") ||
    key.includes("calf");

  const highlight = "#b4f135";
  const baseFill = "rgba(255,255,255,0.16)";
  const baseStroke = "rgba(255,255,255,0.34)";

  if (isLower) {
    const highlightGlutes = key.includes("glute");
    const highlightHams = key.includes("hamstring");
    const highlightQuads = key.includes("quad") || key.includes("leg");

    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        {/* Pelvis / shorts silhouette */}
        <path
          d="M15 9 L33 9 L35 17 C31 18, 27 17, 24 16 C21 17, 17 18, 13 17 Z"
          fill={highlightGlutes ? highlight : baseFill}
          stroke={baseStroke}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* Left & Right Thighs */}
        <path
          d="M13.5 18 C13 24, 14 30, 15.5 34 L21 34 C22 28, 22.5 23, 22.5 18 Z"
          fill={highlightQuads || highlightHams ? highlight : baseFill}
          stroke={baseStroke}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M25.5 18 C25.5 23, 26 28, 27 34 L32.5 34 C34 30, 35 24, 34.5 18 Z"
          fill={highlightQuads || highlightHams ? highlight : baseFill}
          stroke={baseStroke}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* Calves */}
        <path
          d="M15.8 35 L16.8 43 L19.8 43 L20.6 35 Z"
          fill={baseFill}
          stroke={baseStroke}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M27.4 35 L28.2 43 L31.2 43 L32.2 35 Z"
          fill={baseFill}
          stroke={baseStroke}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  const highlightChest = key.includes("chest") || key.includes("pectoral");
  const highlightShoulders = key.includes("shoulder") || key.includes("delt");
  const highlightCore = key.includes("core") || key.includes("ab");
  const highlightArms =
    key.includes("bicep") || key.includes("tricep") || key.includes("arm");
  const highlightLats = key.includes("back") || key.includes("lat");

  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      {/* Head & neck */}
      <circle
        cx="24"
        cy="7.5"
        r="3.2"
        fill={baseFill}
        stroke={baseStroke}
        strokeWidth="1.1"
      />
      <path
        d="M22 10.8 L26 10.8 L27 13.5 L21 13.5 Z"
        fill={baseFill}
        stroke={baseStroke}
        strokeWidth="0.9"
      />

      {/* Shoulders (Deltoids) */}
      <path
        d="M19.5 13.5 C15 13.8, 12 16, 11.5 20.5 L15 21.5 L16.5 17.5 L19.5 16 Z"
        fill={highlightShoulders ? highlight : baseFill}
        stroke={baseStroke}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="M28.5 13.5 C33 13.8, 36 16, 36.5 20.5 L33 21.5 L31.5 17.5 L28.5 16 Z"
        fill={highlightShoulders ? highlight : baseFill}
        stroke={baseStroke}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />

      {/* Arms */}
      <path
        d="M11.6 21.2 L9.5 32.5 L12.8 33 L14.8 22 Z"
        fill={highlightArms ? highlight : baseFill}
        stroke={baseStroke}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="M36.4 21.2 L38.5 32.5 L35.2 33 L33.2 22 Z"
        fill={highlightArms ? highlight : baseFill}
        stroke={baseStroke}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />

      {isBack ? (
        <>
          {/* Back / Lats V-taper */}
          <path
            d="M16.5 16.5 L23.5 15 L23.5 28 L18.5 31 L16 22 Z"
            fill={highlightLats ? highlight : baseFill}
            stroke={baseStroke}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            d="M31.5 16.5 L24.5 15 L24.5 28 L29.5 31 L32 22 Z"
            fill={highlightLats ? highlight : baseFill}
            stroke={baseStroke}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Lower torso / waist */}
          <path
            d="M18.5 31.5 L29.5 31.5 L30 41 L18 41 Z"
            fill={baseFill}
            stroke={baseStroke}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          {/* Pectorals (Left & Right Chest) */}
          <path
            d="M16.8 16.5 L23.5 16.8 L23.2 23.2 L16.2 22.4 Z"
            fill={highlightChest ? highlight : baseFill}
            stroke={baseStroke}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            d="M31.2 16.5 L24.5 16.8 L24.8 23.2 L31.8 22.4 Z"
            fill={highlightChest ? highlight : baseFill}
            stroke={baseStroke}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Core / Abdominals */}
          <path
            d="M18.5 24 L29.5 24 L28.5 35.5 L19.5 35.5 Z"
            fill={highlightCore ? highlight : baseFill}
            stroke={baseStroke}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Pelvis */}
          <path
            d="M19 36 L29 36 L30.2 41.5 L17.8 41.5 Z"
            fill={baseFill}
            stroke={baseStroke}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}
