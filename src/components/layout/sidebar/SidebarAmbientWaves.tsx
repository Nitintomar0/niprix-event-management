export function SidebarAmbientWaves() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      {/* Subtle champagne rim highlight along upper-left edge */}
      <div
        className="absolute -left-16 -top-12 h-56 w-56 rounded-full opacity-35 blur-2xl"
        style={{
          background:
            "radial-gradient(circle, rgba(231, 189, 112, 0.24) 0%, transparent 72%)",
        }}
      />

      {/* Restrained mid-rail liquid gold ambient aura */}
      <div
        className="absolute -left-12 top-[38%] h-48 w-40 rounded-full opacity-25 blur-2xl"
        style={{
          background:
            "radial-gradient(circle, rgba(213, 166, 78, 0.28) 0%, transparent 72%)",
        }}
      />

      {/* Fine SVG bezier liquid waves echoing the reference glass lighting */}
      <svg
        viewBox="0 0 320 760"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-60"
      >
        <path
          d="M-30 560C65 510 155 610 340 530"
          stroke="url(#sidebarGoldWave1)"
          strokeWidth="1.2"
        />
        <path
          d="M-20 620C95 570 205 680 350 585"
          stroke="url(#sidebarGoldWave2)"
          strokeWidth="0.9"
        />
        <path
          d="M-35 705C80 650 220 735 345 645"
          stroke="url(#sidebarGoldWave1)"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        <path
          d="M210 -20C240 120 315 170 335 280"
          stroke="url(#sidebarGoldEdge)"
          strokeWidth="1"
        />
        <defs>
          <linearGradient id="sidebarGoldWave1" x1="0" y1="530" x2="320" y2="620" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D5A64E" stopOpacity="0" />
            <stop offset="35%" stopColor="#F8D897" stopOpacity="0.48" />
            <stop offset="75%" stopColor="#D5A64E" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#976B2E" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="sidebarGoldWave2" x1="0" y1="580" x2="320" y2="660" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#976B2E" stopOpacity="0" />
            <stop offset="50%" stopColor="#E7BD70" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#D5A64E" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="sidebarGoldEdge" x1="210" y1="0" x2="330" y2="280" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8D897" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#D5A64E" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
