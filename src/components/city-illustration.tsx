export function CityIllustration() {
  return (
    <svg
      className="intro-illustration"
      viewBox="0 0 220 130"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="165" cy="35" r="22" fill="#dce7cc" />
      <path d="M8 115h204" stroke="#b6c7a7" strokeWidth="1.4" />
      <rect
        x="56"
        y="34"
        width="46"
        height="81"
        rx="2"
        fill="#f8faF3"
        stroke="#9db18d"
        strokeWidth="1.3"
      />
      <path d="M65 34v-7h27v7" stroke="#9db18d" strokeWidth="1.3" />
      {[48, 63, 78, 93].map((y) => (
        <g key={y}>
          <rect x="66" y={y} width="7" height="7" rx="1" fill="#c0d1b0" />
          <rect x="85" y={y} width="7" height="7" rx="1" fill="#dbe6cf" />
        </g>
      ))}
      <path
        d="m118 62 27-20 27 20v53h-54V62Z"
        fill="#f8faf3"
        stroke="#9db18d"
        strokeWidth="1.3"
      />
      <path
        d="m111 63 34-26 34 26"
        stroke="#9db18d"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect x="129" y="70" width="11" height="12" rx="1" fill="#dbe6cf" />
      <rect x="150" y="70" width="11" height="12" rx="1" fill="#c0d1b0" />
      <path d="M139 115V95h13v20" fill="#c0d1b0" />
      <path d="M28 115V87M192 115V90" stroke="#a8bb97" strokeWidth="1.5" />
      <ellipse cx="28" cy="83" rx="13" ry="17" fill="#b6cba2" />
      <ellipse cx="192" cy="87" rx="10" ry="14" fill="#c7d8b5" />
      <path d="M110 115V95" stroke="#b0c29f" strokeWidth="1.3" />
      <circle cx="110" cy="92" r="7" fill="#c7d8b5" />
    </svg>
  );
}
