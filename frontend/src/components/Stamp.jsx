export default function Stamp({ className, ink = '#1f3c88', rotate = -8 }) {
  return (
    <svg viewBox="0 0 240 240" className={className} role="img" aria-label="Lord's Altar Ministries International church stamp" style={{ transform: `rotate(${rotate}deg)` }}>
      <defs>
        <path id="laim-top" d="M50.4 168.8 A85 85 0 1 1 189.6 168.8" />
        <path id="laim-bottom" d="M35.2 173 A100 100 0 0 0 204.8 173" />
        <mask id="laim-cross">
          <rect width="240" height="240" fill="white" />
          <rect x="116.5" y="88" width="7" height="32" fill="black" />
          <rect x="108" y="97" width="24" height="6.5" fill="black" />
        </mask>
      </defs>
      <g fill="none" stroke={ink}>
        <circle cx="120" cy="120" r="114" strokeWidth="5" />
        <circle cx="120" cy="120" r="106" strokeWidth="1.6" />
        <circle cx="120" cy="120" r="72" strokeWidth="1.6" />
      </g>
      <g fill={ink} fontFamily="Georgia, 'Times New Roman', serif" fontWeight="700">
        <text fontSize="13" letterSpacing="0.7">
          <textPath href="#laim-top" startOffset="50%" textAnchor="middle">
            LORD’S ALTAR MINISTRIES INTERNATIONAL
          </textPath>
        </text>
        <text fontSize="11.5" letterSpacing="1.2">
          <textPath href="#laim-bottom" startOffset="50%" textAnchor="middle">
            ★ LEVITICUS 6:13 ★
          </textPath>
        </text>
        <path
          mask="url(#laim-cross)"
          d="M120 50 C126 64 138 70 144 84 C147 77 148 72 147 66 C156 78 158 92 156 104 C153 120 139 129 120 129 C101 129 87 120 84 104 C82 92 84 78 93 66 C92 72 93 77 96 84 C102 70 114 64 120 50 Z"
        />
        <rect x="96" y="130" width="48" height="6" rx="1" />
        <rect x="103" y="139" width="34" height="4" rx="1" />
        <text x="120" y="168" fontSize="25" letterSpacing="4" textAnchor="middle">
          LAIM
        </text>
        <rect x="88" y="174" width="64" height="1.6" />
      </g>
    </svg>
  )
}
