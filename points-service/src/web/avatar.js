// Small, self-contained illustrations for the fictional demo members.
const outfits = [
  ["#f8cbab","#6a392a","#f9bf8a","#31677b",1],
  ["#ffda82","#252333","#f3bb91","#405783",0],
  ["#b6d8ff","#342332","#ffcca1","#e3684e",2],
  ["#bee5d3","#253231","#dea079","#147b71",3],
  ["#e0cafe","#492d43","#f7c195","#8e5cbb",1],
  ["#ffcbba","#323248","#f5b084","#344071",0],
  ["#fde39d","#75403a","#ffd2aa","#cb7144",2],
  ["#bed9ec","#382434","#f5b997","#15888b",1],
  ["#d9d3ff","#3d2c28","#db946a","#46468a",3],
  ["#fddcb4","#532c22","#efb282","#376287",0],
  ["#bcddbd","#202438","#fbc295","#f77a50",2],
  ["#e5c8bf","#45282b","#e7a477","#367474",3],
]

export function avatar(id, demo) {
  const [bg, hair, skin, shirt, style] = outfits[(id - 1) % outfits.length]
  if (!demo) return '<svg class="face" viewBox="0 0 100 100"><path fill="'+bg+'" d="M0 0h100v100H0z"/><g fill="'+shirt+'"><circle cx="50" cy="38" r="20"/><circle cx="50" cy="102" r="37"/></g></svg>'
  const fringe = [
    "M20 50Q11 36 23 23L16 21Q26 10 39 13Q45 4 61 11Q70 5 80 22Q91 37 78 52L70 43L68 30Q53 42 39 35L44 30Q36 36 27 38L26 48Z",
    "M16 59Q7 7 52 10Q89 11 84 54L76 51Q65 39 58 26Q47 42 26 44L25 56Z",
    "M19 54Q8 23 37 17Q76 3 83 44L77 54L70 41L66 33L66 42H52L49 32L47 42H30L26 55Z",
    "M21 51Q13 48 16 35Q8 25 24 20Q25 6 40 11Q51 2 58 11Q75 6 77 19Q92 20 83 36Q88 41 78 51L72 44L70 34Q59 39 52 33Q45 40 34 35L27 40L26 51Z",
  ][style]
  return `<svg class="face" viewBox="0 0 100 100" aria-hidden="true">
    <path fill="${bg}" d="M0 0h100v100H0z"/>
    ${style===1?'<path fill="'+hair+'" d="M50 11Q14 5 12 55L6 94H92L86 46Q83 10 50 11Z"/>':""}
    ${style===2?'<g fill="'+hair+'"><circle cx="51" cy="16" r="15"/><rect x="14" y="16" width="72" height="66" rx="28"/></g>':""}
    <path fill="${shirt}" d="M5 108Q7 78 50 77Q93 78 95 108Z"/>
    <path fill="#fff5e3" d="M37 78L50 99L63 78Z"/>
    <path fill="${skin}" d="M42 67H58V82Q50 90 42 82Z"/>
    <path fill="#793224" opacity=".22" d="M42 70H58V76L42 82Z"/>
    <g fill="${skin}"><circle cx="23" cy="53" r="7"/><circle cx="77" cy="53" r="7"/>
    <rect x="24" y="21" width="52" height="55" rx="25"/></g>
    <path d="${fringe}" fill="${hair}"/>
    <g fill="#302031"><ellipse cx="39" cy="51" rx="2.3" ry="3.3"/><ellipse cx="61" cy="51" rx="2.3" ry="3.3"/></g>
    <g fill="none" stroke="#382332" stroke-width="2.1" stroke-linecap="round">
      <path d="M35 44q4-2 7 0m16 0q4-2 7 0M45 63q5 5 11-1"/>
      ${style===0?'<circle cx="38" cy="51" r="9"/><circle cx="62" cy="51" r="9"/><path d="M47 51h6m-24-2-7-2m49 2 7-2"/>':""}
    </g>
    <path d="M50 52l-2 6 4 0" fill="none" stroke="#ae5739" stroke-width="1.5" opacity=".65"/>
    <path d="M30 59h6m28 0h6" stroke="#f37368" stroke-linecap="round" stroke-width="4" opacity=".55"/>
    ${style===1||style===2?'<path d="M21 59v5m58-5v5" stroke="#fffcce" stroke-width="4" stroke-linecap="round"/>':""}
  </svg>`
}
