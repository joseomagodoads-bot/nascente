/** Letras e brasão em curvas para o título permanecer nítido em qualquer resolução. */
export function Wordmark() {
  return <header className="nv-brand">
    <svg className="nv-sun" viewBox="0 0 300 70" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M0 59h94l12-5h15m58 0h15l12 5h94M82 64h33l11-5h48l11 5h33"/>
      <path d="M104 59h92M114 56a36 36 0 0 1 72 0M127 55a23 23 0 0 1 46 0" strokeWidth="1.5"/>
      {Array.from({length:13},(_,i) => <path key={i} d={i%2 ? "M150 29V12" : "M150 28V17"} transform={"rotate("+((i-6)*13)+" 150 56)"}/>)}
      <path fill="currentColor" stroke="none" d="M150 0l3.3 20-3.3 10-3.3-10zM150 34l4 13 12 4-12 3-4 14-4-14-12-3 12-4zM64 59l5-3 5 3-5 3zm162 0 5-3 5 3-5 3z"/>
    </svg>
    <h1>
      <span className="sr-only">Nascente</span>
      <svg className="nv-title" viewBox="0 0 635 116" fill="currentColor" aria-hidden="true">
        <path d="M0 4Q17 7 33 7L90 80V26Q90 13 76 10V8H108V10Q96 13 96 26V108L92 105 23 20V86Q23 98 35 101V103H2V101Q16 98 16 86V18Q12 9 0 6Z"/>
        <path fillRule="evenodd" d="M100 99Q108 97 113 85L144 12H146L178 87Q182 97 184 99V101H153V99Q163 98 159 87L153 72H125L119 88Q115 98 125 99V101H100ZM127 67H151L139 38Z"/>
        <path d="M238 17V37H236C232 12 196 12 197 33C198 48 245 52 244 79C243 99 220 111 188 99L186 75H188C194 105 232 106 231 85C230 66 185 66 185 39C185 21 202 11 223 15Q233 17 238 17Z"/>
        <path d="M323 19L325 43H323C315 9 268 7 268 58C268 105 311 112 325 75H327L323 95C296 115 250 102 250 59C250 21 283 6 323 19Z"/>
        <path id="nv-e" d="M331 17H393L395 37H393Q389 22 375 22H358V55H373Q384 55 385 44H387V71H385Q383 60 373 60H358V88Q358 96 366 96H378Q392 96 399 79H401L396 101H331V99Q342 98 342 89V29Q342 20 331 19Z"/>
        <path d="M401 17H427L478 80V32Q478 21 467 19V17H495V19Q484 21 484 32V105L481 103 418 28V86Q418 97 430 99V101H400V99Q412 97 412 86V29Q412 21 401 19Z"/>
        <path d="M499 14Q504 17 517 17H554Q562 17 569 14L570 37H568Q565 22 551 22H542V88Q542 99 554 100V102H514V100Q526 99 526 88V22H516Q504 22 500 37H498Z" transform="translate(34 0) scale(.93 1)"/>
        <use href="#nv-e" transform="translate(274 -11) scale(.90 1.13)"/>
      </svg>
    </h1>
    <p>Caminhos de Valdória</p>
  </header>;
}
