/** O sol do título, em escala de brasão, e as montanhas de Valdória. */
export function DawnSeal() {
  return (
    <svg className="bag-seal" aria-hidden="true" viewBox="0 0 80 52" fill="none" stroke="currentColor">
      <path d="M1 38h78M9 42h18l5 3h16l5-3h18M22 38a18 18 0 0 1 36 0M26 38a14 14 0 0 1 28 0" />
      {Array.from({ length: 13 }, (_, i) =>
        <path key={i} d={i % 2 ? "M40 17v-6" : "M40 17V7"} transform={`rotate(${(i-6)*13} 40 38)`} />
      )}
      <path fill="currentColor" stroke="none" d="M40 0l2 11-2 7-2-7zM40 24l2 8 7 2-7 2-2 8-2-8-7-2 7-2zM7 36l4 2-4 2-4-2zM73 36l4 2-4 2-4-2z" />
    </svg>
  );
}

export function Ridge() {
  return (
    <svg className="bag-ridge" aria-hidden="true" viewBox="0 0 300 112" preserveAspectRatio="xMaxYMax slice">
      <circle cx="233" cy="59" r="29" fill="#cca267" />
      <circle cx="233" cy="59" r="34" stroke="#cca267" opacity=".6" fill="none" />
      <path fill="#294452" d="M300 12l-42 39-11-10-38 35-34-24-22 13-20-5-45 32-88-5v25h300z" />
      <path fill="#6c8182" d="M300 12l-42 39 24-12-6 16 24-23zM247 41l-26 24 19-9-2 6 14-8 6-3z" />
      <path fill="#182f3c" d="M300 52l-22 3-23 20-11-4-19 11-33-5-27 13-28-6-21 15-70-15L0 101v11h300z" />
      <path fill="#10232f" d="M189 95l16-13v-12h4v-5l3-11 3 11v5h5V52h-2l6-18 6 18h-2v12h7v-5l3-8 3 8v19l12 9 47-1v26H0V90l59 6 52 6z" />
      <path stroke="#efbe72" strokeWidth="1.4" d="M224 55v5m-12 14v3m26-13v4m-9 4v2" />
      <path stroke="#b9cbca" fill="none" d="M173 32l5 2 4-4m3 7 3 1 3-3m0-10 4 1 4-3" />
      <g fill="#091922">
        {[166, 180, 256, 265, 282, 297].map((x, i) =>
          <path key={x} transform={`translate(${x} 108) scale(${[.44,.67,.74,.61,1,1.28][i]})`}
            d="M0-54l-7 18 4-2-8 16 6-2-10 17 13-4V0h4v-11l13 4-10-17 6 2-8-16 4 2z" />
        )}
        <path d="M0 109l64-3 26 3 68-8 41 5 47-8 54-14v28H0z" />
      </g>
    </svg>
  );
}

/** Marcas da bússola gravadas atrás da peça em foco. */
export function Compass() {
  return (
    <svg className="bag-compass" viewBox="0 0 280 172" stroke="currentColor" fill="none" aria-hidden="true">
      <path d="M0 86h64m152 0h64M26 82h23l4 4-4 4H26m228-8h-23l-4 4 4 4h23" />
      <circle cx="140" cy="86" r="73" />
      <circle cx="140" cy="86" r="61" opacity=".48" />
      <circle cx="140" cy="86" r="66" strokeDasharray="1 4.18" strokeWidth="4" />
      {[0,90,180,270].map(angle =>
        <g key={angle} transform={`rotate(${angle} 140 86)`}>
          <path d="M125 11l8 1 7-9 7 9 8-1m-11 2-4 9-4-9 4-5z" />
          <path d="M184 28l6-1 9 9-1 6-1-5-8-8zM140 9l2 4-2 6-2-6z" fill="currentColor" />
        </g>
      )}
    </svg>
  );
}
