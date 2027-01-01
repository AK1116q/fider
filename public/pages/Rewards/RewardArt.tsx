import React from "react"

const Cookie = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g transform={`translate(${x} ${y}) scale(${r / 30})`}>
    <circle cy="3" r="30" fill="#b86734" />
    <circle r="30" fill="#f3ac52" />
    <circle cy="-2" r="27" fill="#ffca78" />
    <path fill="#81402b" d="M-19 -9l7-7 6 6-5 5zM7 -21l6 1 1 7-6 2zM11 1l8-5 4 7-7 4zM-16 9l8 3-4 7-7-2zM3 11l8 7-6 5-6-4zM-4 -1l6-4 3 6-7 3z" />
    <path fill="none" stroke="#dc8d44" strokeWidth="3" strokeLinecap="round" d="M-6-20h1m-18 20h1m19 9h1m20 3h1m-3-21h1" />
  </g>
)

const illustrations = {
  cookie: (
    <>
      <g transform="rotate(-10 95 76)">
        <path d="M58 25h75l-5 43 5 54H58l4-54z" fill="#ed7547" />
        <path d="M58 25h75v9H58zm0 88h75v9H58z" fill="#bd492e" />
        <path d="M66 40v57M72 40v48" stroke="#ff9665" strokeWidth="3" />
        <ellipse cx="95" cy="69" rx="28" ry="25" fill="#fff3cd" />
        <Cookie x={95} y={69} r={18} />
        <path d="M80 103h30" stroke="#fff3cd" strokeWidth="4" strokeLinecap="round" />
      </g>
      <Cookie x={147} y={89} r={31} />
      <Cookie x={115} y={109} r={21} />
    </>
  ),
  book: (
    <g transform="translate(113 74) rotate(13)">
      <path d="M-47 -50H39L50-39V54H-38Q-47 54-47 45Z" fill="#183c84" />
      <path d="M-45 38H42L48 49H-39Q-45 49-45 43Z" fill="#fff6e3" />
      <path d="M-38 44H45" stroke="#d8cdb5" strokeWidth="2" />
      <path d="M24 42h10v19l-5-4-5 4Z" fill="#ed7940" />
      <rect x="-47" y="-56" width="87" height="96" rx="4" fill="#4069cc" />
      <path d="M-38 -55v94" stroke="#264faa" strokeWidth="4" />
      <circle cx="14" cy="-19" r="13" fill="#ffda74" />
      <path d="M-30 20L-12-10 1 7 11 0 32 20Z" fill="#b8d7ff" />
      <path d="M-31 20L-14 3 4 20Z" fill="#fff3df" />
      <path d="M-28-42H6M-28-35H-4M-28 29H18" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  ),
  stand: (
    <>
      <path d="M64 113l60-13 46 12v8l-64 12-42-10Z" fill="#467878" />
      <path d="M64 113l60-13 46 12-64 13Z" fill="#91c5b7" />
      <path d="M146 109l-15-50-14 6 9 49Z" fill="#477071" />
      <path d="M138 109l-15-50-14 6 9 49Z" fill="#86acaa" />
      <g transform="translate(103 61) rotate(12)">
        <rect x="-28" y="-47" width="57" height="97" rx="9" fill="#15283a" />
        <rect x="-29" y="-49" width="54" height="95" rx="8" fill="#365663" />
        <rect x="-25" y="-45" width="46" height="87" rx="6" fill="#9ae2d7" />
        <path d="M-25 16L21-33V9L-11 42H-25Z" fill="#70cabc" />
        <circle cx="-2" cy="-2" r="15" fill="#fff" />
        <path d="M-6-10L5-2-6 6Z" fill="#30877a" />
        <path d="M-9-41H6" stroke="#28424b" strokeWidth="4" strokeLinecap="round" />
        <path d="M-25 37h10v14h-10zm35 0h10v14H10Z" fill="#c6efdf" />
      </g>
    </>
  ),
  coffee: (
    <>
      <g transform="rotate(-12 90 75)">
        <rect x="51" y="29" width="65" height="88" rx="5" fill="#784336" />
        <path d="M51 34h65v7H51zm0 70h65v7H51z" fill="#b47455" />
        <rect x="63" y="49" width="41" height="45" rx="3" fill="#fff2cd" />
        <ellipse cx="83" cy="68" rx="9" ry="13" fill="#905642" transform="rotate(32 83 68)" />
        <path d="M90 57Q77 64 77 79" fill="none" stroke="#fff2cd" strokeWidth="2" />
        <path d="M73 87h20" stroke="#dc8453" strokeWidth="3" />
      </g>
      <ellipse cx="139" cy="117" rx="47" ry="10" fill="#c2764a" />
      <ellipse cx="139" cy="114" rx="46" ry="9" fill="#ffa866" />
      <path d="M162 78c36-9 24 28-5 23" fill="none" stroke="#f39258" strokeWidth="8" />
      <path d="M102 74h65q-2 44-32 44-31 0-33-44" fill="#ffad6e" />
      <ellipse cx="134" cy="74" rx="33" ry="10" fill="#ffefdf" />
      <ellipse cx="134" cy="76" rx="27" ry="7" fill="#6c3927" />
      <path d="M130 58q-8-7 0-14m12 13q-8-7 0-18" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  notes: (
    <g transform="rotate(-12 111 75)">
      <rect x="68" y="23" width="80" height="104" rx="6" fill="#7857a0" />
      <rect x="68" y="20" width="79" height="103" rx="5" fill="#fff9ee" />
      <rect x="68" y="17" width="79" height="103" rx="5" fill="#ae8ee7" />
      <path d="M135 17v103" stroke="#70488a" strokeWidth="5" />
      <rect x="86" y="40" width="37" height="25" rx="3" fill="#fff7e2" />
      <path d="M93 49h22m-22 8h13" stroke="#866bb0" strokeWidth="3" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M64 ${30 + i * 11}h10`} stroke="#514764" strokeWidth="5" strokeLinecap="round" />
      ))}
      <g transform="rotate(32 153 89)">
        <rect x="151" y="32" width="10" height="75" rx="3" fill="#eba132" />
        <path d="M151 107h10l-5 13Z" fill="#f3cca1" />
        <path d="M154 115h4l-2 6Z" fill="#51374d" />
        <path d="M151 44h10" stroke="#fff4e9" strokeWidth="5" />
      </g>
    </g>
  ),
  mouse: (
    <g transform="rotate(20 110 72)">
      <rect x="76" y="19" width="72" height="110" rx="36" fill="#617792" />
      <rect x="72" y="15" width="72" height="109" rx="36" fill="#b3c9df" />
      <rect x="72" y="15" width="66" height="105" rx="33" fill="#fbfdff" />
      <path d="M73 71q32-9 66 0M106 15v52" fill="none" stroke="#a1b8cf" strokeWidth="2" />
      <rect x="101" y="33" width="10" height="22" rx="5" fill="#627991" />
      <rect x="102" y="34" width="6" height="17" rx="3" fill="#93b3cd" />
      <path d="M99 100l7-7 7 7" fill="none" stroke="#c3d6e8" strokeWidth="3" />
    </g>
  ),
}

export type RewardID = keyof typeof illustrations

export function RewardArt({ id }: { id: RewardID }) {
  return (
    <svg className="reward-art" aria-hidden="true" viewBox="0 0 220 148">
      <ellipse cx="111" cy="128" rx="69" ry="7" fill="#443644" opacity=".09" />
      {illustrations[id]}
    </svg>
  )
}
