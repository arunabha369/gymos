import React from 'react'

// A decorative barbell sleeve. All markings are paths or live SVG text.
export function TrainingPlate() {
  return (
    <svg aria-hidden="true" viewBox="0 0 540 390" className="mx-auto w-full max-w-[32rem] select-none">
      <defs>
        <linearGradient id="rubber" x2="0" y2="1">
          <stop stopColor="#7b9597" /><stop offset=".08" stopColor="#202f35" />
          <stop offset=".28" stopColor="#101a1d" /><stop offset=".72" stopColor="#030b10" />
          <stop offset=".97" stopColor="#12272a" /><stop offset="1" stopColor="#426064" />
        </linearGradient>
        <linearGradient id="sleeve" x2="0" y2="1">
          <stop stopColor="#395159" /><stop offset=".2" stopColor="#f0fffc" />
          <stop offset=".32" stopColor="#7f999f" /><stop offset=".49" stopColor="#2d4149" />
          <stop offset=".75" stopColor="#09191f" /><stop offset=".95" stopColor="#90abaa" />
          <stop offset="1" stopColor="#2c5052" />
        </linearGradient>
        <linearGradient id="rim" x2=".4" y2="1">
          <stop stopColor="#b2fff2" /><stop offset=".14" stopColor="#26d8bb" />
          <stop offset=".45" stopColor="#07867c" /><stop offset=".94" stopColor="#033939" />
          <stop offset="1" stopColor="#16b3a1" />
        </linearGradient>
        <linearGradient id="face" x1=".1" x2=".85" y2="1">
          <stop stopColor="#1d847b" /><stop offset=".37" stopColor="#0b524f" />
          <stop offset=".85" stopColor="#06242b" /><stop offset="1" stopColor="#0e504d" />
        </linearGradient>
        <radialGradient id="shade"><stop stopColor="#000" stopOpacity=".8" /><stop offset="1" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="266" cy="358" rx="248" ry="23" fill="url(#shade)" />
      <g transform="translate(240 209) rotate(-17)">
        <rect x="0" y="-14" width="308" height="28" fill="url(#sleeve)" rx="3" />
        {[112, 76, 40, 4].map((x,i) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <ellipse cx="32" rx="123" ry="163" fill="#0a151a" stroke="#66878a" />
            <path d="M0 -163H32A123 163 0 0 1 32 163H0Z" fill={i === 3 ? 'url(#rim)' : 'url(#rubber)'} />
            <ellipse rx="123" ry="163" fill="#09191d" stroke="#030708" strokeWidth="3" />
          </g>
        ))}
        <g transform="scale(.75 1)" fill="none">
          <circle r="163" fill="url(#face)" stroke="url(#rim)" strokeWidth="4" />
          <circle r="153" stroke="#051b1f" strokeWidth="3" />
          <circle r="149" stroke="#72ffde" strokeOpacity=".36" />
          <circle r="140" stroke="#93ffec" strokeOpacity=".4" strokeWidth="6" strokeDasharray="1 6.33" />
          <circle r="95" stroke="#041c20" strokeWidth="8" />
          <circle r="89" stroke="url(#rim)" strokeWidth="2" />
          <circle r="76" stroke="#071e20" strokeWidth="9" strokeDasharray="93 26.38" />
          <circle r="54" fill="url(#rubber)" stroke="#2a857c" strokeWidth="2" />
          <circle r="40" fill="url(#sleeve)" />
          {[0,180].map(angle => (
            <g key={angle} transform={`rotate(${angle})`} fill="#9cf4de" fontWeight="900" textAnchor="middle">
              <text y="-104" fontSize="37" letterSpacing="-2">20</text>
              <text transform="rotate(90)" y="-108" fontSize="22" letterSpacing="2">KG</text>
            </g>
          ))}
        </g>
        <path d="M0 -25A19 25 0 0 1 0 25H-153V-25Z" fill="url(#sleeve)" />
        {Array.from({length: 22}, (_, i) => <path key={i} d={`M${-146 + i * 6} -25a19 25 0 0 1 0 50`} stroke="#0b2228" opacity=".35" fill="none" />)}
        <ellipse cx="-153" rx="19" ry="25" fill="#23383e" stroke="#9bb8b8" strokeWidth="2" />
        <ellipse cx="-153" rx="13" ry="18" fill="#091216" stroke="#07171c" />
        <path d="M-159 7l6 -14m1 14 6 -14" stroke="#52e1c2" strokeWidth="3" />
      </g>
    </svg>
  )
}
