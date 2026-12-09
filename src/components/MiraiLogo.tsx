export default function MiraiLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mirai-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#121826" />
          <stop offset="100%" stopColor="#07090f" />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="10"
        fill="url(#mirai-bg)"
        stroke="#38bdf8"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      {/* Faceted 4-quadrant MiraiWatch prism play mark */}
      <polygon points="12.5,9.5 30,20 18.8,20" fill="#f8fafc" />
      <polygon points="12.5,9.5 18.8,20 13.8,20 13.8,17.2 12.5,15.4" fill="#38bdf8" />
      <polygon points="12.5,30.5 30,20 18.8,20" fill="#38bdf8" />
      <polygon points="12.5,30.5 18.8,20 13.8,20 13.8,22.8 12.5,24.6" fill="#f8fafc" />
    </svg>
  );
}
