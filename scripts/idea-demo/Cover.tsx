import React from "react"

function Fade({ id, from, to, horizontal = false }: { id: string; from: string; to: string; horizontal?: boolean }) {
  return (
    <linearGradient id={id} x2={horizontal ? "100%" : "0%"} y2={horizontal ? "0%" : "100%"}>
      <stop stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  )
}

function Cup({ night = false }: { night?: boolean }) {
  const white = night ? "#bbcfff" : "#fff5db"
  const shade = night ? "#6570bf" : "#de8b50"
  const edge = night ? "#e1ecff" : "#fffef3"
  return (
    <>
      <ellipse cx="126" cy="126" rx="64" ry="12" fill="#360e37" opacity=".24" />
      <path d="M151 79c44-17 41 36-2 34" stroke={shade} strokeWidth="13" fill="none" />
      <path d="M154 77c40-14 37 32-1 33" stroke={white} strokeWidth="7" fill="none" />
      <path fill={white} d="M76 69h88l-4 35c-2 33-78 33-80 0Z" />
      <path fill={shade} d="M162 72c-7 37-30 52-77 43 14 20 73 19 75-11l4-34Z" />
      <path d="M85 83l2 18" stroke={edge} strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="120" cy="69" rx="44" ry="12" fill={edge} />
      <ellipse cx="120" cy="69" rx="39" ry="9" fill={shade} />
      <ellipse cx="120" cy="71" rx="37" ry="7" fill={night ? "#352553" : "#87442f"} />
      <path d="M101 70q11-7 32-1-18-2-26 3Z" fill={night ? "#996f99" : "#f9ad61"} />
      <path d="M111 49c5-7-10-10-2-22m16 20c7-8-9-13 0-25" stroke={edge} opacity=".7" strokeWidth="3" strokeLinecap="round" fill="none" />
    </>
  )
}

function DayNight({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <Fade id={uid} from="#ffac59" to="#ffedaf" />
        <Fade id={uid + "sky"} from="#24206c" to="#7975dc" />
        <clipPath id={uid + "night"}>
          <path d="M120 0h120v160H120z" />
        </clipPath>
      </defs>
      <path d="M0 0h240v100H0z" fill={`url(#${uid})`} />
      <circle cx="62" cy="39" r="21" fill="#fff9cd" />
      <path fill="#f3a55d" d="M0 100V66q45 8 73 22t47 0v12Z" />
      <path fill="#ffc16c" d="M0 99h240v61H0z" />
      <path fill="#f69747" d="M0 100h47L0 123Zm0 51 84-51h13l-95 60H0Zm31 9 89-58v58Z" />
      <path fill="#ad482c" d="M-5 25q34 10 29 44Q39 48 59 49q-8 22-33 25l12 20q4-18 25-24-1 22-23 29l6 21h-5l-7-23Q9 104-2 75q22 1 32 14l-11-20Q2 64-5 42Z" />
      <Cup />
      <g clipPath={`url(#${uid}night)`}>
        <path d="M120 0h120v110H120z" fill={`url(#${uid}sky)`} />
        <path d="M198 16a21 21 0 1 0 17 28 20 20 0 0 1-17-28Z" fill="#fff4c4" />
        <path fill="#efebff" d="m158 29 2 7 6 2-6 2-2 7-2-7-6-2 6-2Zm61-17 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" />
        <path d="M145 14h2m21 41h3m48 2h3m-51-38h2" stroke="#fff" strokeWidth="2" />
        <path fill="#423f99" d="M165 92V74h12v-8h14v11h16V65h13V45h16v16h8v45h-75Z" />
        <path fill="#211e57" d="M161 104V90h28V82h15v9h11V70h14v7h11v27Z" />
        <path stroke="#ffce8a" strokeWidth="4" d="M219 79h4m-28 11h3m28-35h4" />
        <path d="M120 99h120v61H120z" fill="#5354b1" />
        <path fill="#363780" d="m120 147 84-48h18l-102 61Zm36 13 84-47v47Z" />
        <Cup night />
      </g>
    </>
  )
}

function Earphones({ uid }: { uid: string }) {
  return (
    <>
      <Fade id={uid} from="#d8f6dd" to="#82d0bb" />
      <path fill={`url(#${uid})`} d="M0 0h240v160H0z" />
      <path d="M0 83 99 0h31L0 110Zm0 39L148 0h9L0 131Z" fill="#fff" opacity=".35" />
      <g transform="rotate(-19 120 80)">
        <defs>
          <g id={uid + "wire"} stroke="currentColor" fill="none" strokeWidth="6" strokeLinecap="round">
            <rect x="76" y="23" width="72" height="111" rx="36" />
            <rect x="85" y="31" width="54" height="94" rx="27" />
            <path d="M49 58v41c0 47 76 41 80 0V61c-2-28-35-27-35 0v42c0 48 77 41 77 0V54m0 61q22 2 22-20V81" />
            <path d="M49 46v22m122-26v23m22 13V68" strokeWidth="11" />
            <path d="M49 43h10m112-4h-10" strokeWidth="23" />
          </g>
        </defs>
        <use href={`#${uid}wire`} color="#378b7e" opacity=".45" transform="translate(2 5)" />
        <use href={`#${uid}wire`} color="#fffef4" />
        <path d="M193 63V49" stroke="#346762" strokeWidth="5" />
        <path stroke="#163f4a" strokeWidth="6" strokeLinecap="round" d="M62 39v9m96-13v8" />
        <path stroke="#87c1ba" strokeWidth="3" strokeLinecap="round" d="M47 42v4m126-8v4" />
        <rect x="68" y="68" width="90" height="28" fill="#af4532" rx="8" />
        <rect x="68" y="65" width="90" height="27" fill="#fa8555" rx="8" />
        <path fill="#ffb571" d="M85 65h36a13.5 13.5 0 0 1 0 27H85Z" />
        <circle cx="117" cy="79" r="6" fill="#a74731" />
        <circle cx="117" cy="77" r="5" fill="#fff4cb" />
      </g>
    </>
  )
}

function Camera({ uid }: { uid: string }) {
  return (
    <>
      <Fade id={uid} from="#ffd9bc" to="#ff9c77" />
      <path fill={`url(#${uid})`} d="M0 0h240v160H0z" />
      <path d="M29 48V25h24m134 0h24v23M29 112v23h24m134 0h24v-23" strokeWidth="4" stroke="#fff9e9" strokeLinejoin="round" fill="none" />
      <path d="m81 166 32-54m7 54v-67m39 67-32-54" stroke="#383053" strokeWidth="9" />
      <path d="M60 63q0-12 10-12h25l8-16h38l9 16h20q10 0 10 12v45q0 12-10 12H70q-10 0-10-12Z" fill="#272342" />
      <path d="M60 68v-8q0-12 10-12h25l8-16h38l9 16h20q10 0 10 12v8Z" fill="#fff9e8" />
      <path d="M71 48v-8h15v8zm44-8h16v8h-16Z" fill="#453e69" />
      <rect x="59" y="65" width="22" height="48" rx="7" fill="#524774" />
      <circle cx="163" cy="57" r="4" fill="#e56452" />
      <circle cx="123" cy="84" r="34" fill="#534879" stroke="#272342" strokeWidth="4" />
      <circle cx="123" cy="84" r="24" fill="#26234b" stroke="#e0e0ff" strokeWidth="3" />
      <circle cx="123" cy="84" r="16" fill="#42599d" />
      <circle cx="126" cy="87" r="10" fill="#1e2248" />
      <circle cx="114" cy="76" r="6" fill="#a0faf6" />
    </>
  )
}

function Unboxing() {
  return (
    <>
      <path fill="#e5dbff" d="M0 0h240v160H0z" />
      <ellipse cx="121" cy="130" rx="79" ry="12" fill="#b9a2dd" />
      <path fill="#f8ae55" d="M57 71 43 48l51-15 25 22 21-22 54 15-12 23Z" />
      <path fill="#9d4929" d="m57 69 62-19 63 19-64 25Z" />
      <g transform="rotate(10 132 51)">
        <rect x="100" y="26" width="64" height="54" rx="8" fill="#5147b9" />
        <rect x="94" y="26" width="65" height="54" rx="8" fill="#826beb" />
        <path d="M126 63c-26-16-9-29 0-19 9-10 26 3 0 19Z" fill="#fff" />
      </g>
      <path fill="#f5a657" d="m57 69 62 18 63-18v51l-63 21-62-21Z" />
      <path fill="#cf6437" d="m119 87 63-18v51l-63 21Z" />
      <path fill="#ffd482" d="m57 69 62 18-21 25-64-20Zm62 18 63-18 24 22-65 21Z" />
      <path fill="#fffbeb" d="m70 10 4 11 11 4-11 4-4 11-4-11-11-4 11-4Zm131 48 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
      <path d="m180 31 8-13M32 58l-9-7" stroke="#f86854" strokeWidth="6" strokeLinecap="round" />
    </>
  )
}

function Compare({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <Fade id={uid} from="#ff976e" to="#ffe8b2" />
        <clipPath id={uid + "after"}>
          <path d="M120 0h120v160H120z" />
        </clipPath>
      </defs>
      {[false, true].map((after) => (
        <g key={String(after)} clipPath={after ? `url(#${uid}after)` : undefined}>
          <path d="M0 0h240v160H0z" fill={after ? `url(#${uid})` : "#d0d5df"} />
          <circle cx="175" cy="55" r="31" fill={after ? "#fffacb" : "#f5f5f5"} />
          <path d="m0 85 43-42 31 26 33-31 63 62 70-32v92H0Z" fill={after ? "#e67469" : "#a7adbd"} />
          <path d="M0 58q92 53 130 45t110-20v77H0Z" fill={after ? "#8f5384" : "#768095"} />
          <path d="M0 148q43-43 113-29t127-17v58H0Z" fill={after ? "#3a3979" : "#485369"} />
          <path d="m195 136 15-33h-6l9-21 9 21h-6l15 33Zm-22 0 13-38 13 38Z" fill={after ? "#252454" : "#31394a"} />
        </g>
      ))}
      <path stroke="white" strokeWidth="3" d="M120 0v160" />
      <circle cx="120" cy="80" r="17" fill="white" />
      <path d="m107 80 9-6v12Zm26 0-9-6v12Z" fill="#46407d" />
    </>
  )
}

function InHand({ uid }: { uid: string }) {
  return (
    <>
      <Fade id={uid} from="#a4dbf8" to="#e8f7ff" />
      <path fill={`url(#${uid})`} d="M0 0h240v160H0z" />
      <circle cx="163" cy="69" r="54" fill="#fff8d5" />
      <path d="m25 160 46-58 18-49q7-13 15-2l34 45-24 64Z" fill="#db7852" />
      <g transform="rotate(10 126 78)">
        <rect x="96" y="47" width="62" height="86" rx="16" fill="#275f9f" />
        <rect x="96" y="47" width="54" height="83" rx="14" fill="#457ce6" />
        <rect x="108" y="30" width="39" height="20" rx="4" fill="#273966" />
        <path d="M116 30v20m10-20v20m10-20v20" stroke="#415988" strokeWidth="4" />
        <path d="M96 68h62v41H96Z" fill="#fdfdfa" />
        <path d="M138 94q-4 13-18 6t7-26q12 12 11 20Z" fill="#63cabc" />
      </g>
      <path d="M154 71q19-7 13 13l-9 37q-8 17-28 26l-15 19H31l42-64 30-28q13-8 15 5t-16 29l6 17 32 11Z" fill="#ffb67e" />
      <path d="m157 79-16 4m12 13-16 4m11 11-15 4m9 12-13 3" stroke="#d87a54" strokeWidth="17" strokeLinecap="round" />
      <path d="m159 76-16 4m12 13-16 4m11 11-15 4m9 12-13 3" stroke="#ffb67e" strokeWidth="15" strokeLinecap="round" />
    </>
  )
}

function Lamp({ uid }: { uid: string }) {
  return (
    <>
      <Fade id={uid} from="#332456" to="#915168" />
      <Fade id={uid + "light"} from="#ffde7a" to="#ff9461" />
      <path d="M0 0h240v160H0z" fill={`url(#${uid})`} />
      <path d="M0 122h240v38H0z" fill="#542d4b" />
      <ellipse cx="151" cy="128" rx="82" ry="13" fill="#ffbb65" />
      <path d="m88 66 40-28 105 90H69Z" fill={`url(#${uid}light)`} opacity=".55" />
      <g transform="translate(72 46) scale(.65)">
        <Cup />
      </g>
      <path d="M58 127 36 62l53-36" fill="none" stroke="#252345" strokeWidth="10" strokeLinejoin="round" />
      <circle cx="36" cy="62" r="8" fill="#f4934d" />
      <path fill="#fb9347" d="M28 134q7-21 30-18t27 18Z" />
      <g transform="rotate(-33 103 43)">
        <rect x="94" y="9" width="18" height="26" rx="5" fill="#fd9c41" />
        <path fill="#ffcb4b" d="M74 56q3-36 29-36t29 36Z" />
        <ellipse cx="103" cy="56" rx="29" ry="5" fill="#ffea95" />
        <circle cx="103" cy="56" r="8" fill="#fff7c0" />
      </g>
    </>
  )
}

export function Cover({ id }: { id: number }) {
  const uid = React.useId().replace(/:/g, "")
  const Scene = [InHand, Camera, Unboxing, Compare, DayNight, Earphones][id - 1] ?? Lamp
  return (
    <svg viewBox="0 0 240 160" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Scene uid={uid} />
    </svg>
  )
}
