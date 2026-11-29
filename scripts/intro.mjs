export function introMarkup() {
  return `<dialog id="brand-intro" aria-label="Vcretix Technology introduction">
  <button class="intro-skip" type="button" autofocus>Skip intro</button>
  <div class="intro-stage">
    <svg class="intro-lines" aria-hidden="true" viewBox="0 0 960 500" fill="none" preserveAspectRatio="xMidYMid meet">
      <g stroke="currentColor" vector-effect="non-scaling-stroke">
        <path pathLength="1" d="M44 126h156l115 115"/>
        <path pathLength="1" d="M916 126H760L645 241"/>
        <path pathLength="1" d="M88 378h152l49-49"/>
        <path pathLength="1" d="M872 378H720l-49-49"/>
      </g>
    </svg>
    <div class="intro-identity">
      <div class="intro-mark" aria-hidden="true"><template><img src="assets/images/brand/vcretix.png" srcset="assets/images/brand/vcretix-600.png 600w, assets/images/brand/vcretix-1200.png 1200w, assets/images/brand/vcretix.png 2400w" sizes="(max-width:860px) 96vw, 860px" width="2400" height="1412" alt="" decoding="async"></template></div>
      <p class="intro-motto"><span>You Dream.</span> <span>We Create.</span></p>
    </div>
  </div>
  <div class="intro-track" aria-hidden="true"></div>
</dialog>
<section id="studio-intro" class="standalone-intro" aria-label="Logo intro">
  <div><img width="2400" height="1412" loading="lazy" src="assets/images/brand/vcretix.png" alt="Vcretix Technology"><p>You Dream. We Create.</p>
  <a class="button outline" href="#main">Continue to website</a></div>
</section>`;
}
