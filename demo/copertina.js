'use strict';
/* Copertina: si vede una volta per visita, sopra il borgo che intanto si carica. L'immagine è assets/copertina.webp?v=f4cf9786 (verticale, 2:3). */
const Copertina = {
    mostra(dove = document.querySelector('.villaggio') ?? document.body) {
        const CHIAVE = 'five2go-copertina';
        try { if (sessionStorage.getItem(CHIAVE)) return; sessionStorage.setItem(CHIAVE, '1'); } catch { return; }
        const el = document.createElement('dialog');
        el.className = 'copertina';
        el.setAttribute('aria-labelledby', 'copertina-titolo');
        el.innerHTML = `<img class="c-sfondo" src="assets/copertina.webp?v=f4cf9786" alt="">${[12, 27, 46, 68, 84].map((x, i) => `<i class="c-bolla" style="--x:${x}%;--d:${i * 1.3}s;--g:${8 + i % 3 * 6}px"></i>`).join('')}
            <div class="c-alto"><h1 id="copertina-titolo">Five2Go</h1><p>Il gioco delle Cinque Terre</p></div>
            <div class="c-basso"><img src="assets/chicco.png?v=f4cf9786" alt=""><button class="btn" autofocus>Gioca</button><p>Esplora i borghi, pesca, colleziona</p></div>`;
        const via = () => { if (el.classList.contains('via')) return; el.classList.add('via'); setTimeout(() => { el.close(); el.remove(); document.querySelector('.v-gioco')?.focus({ preventScroll: true }); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450); };
        el.onclick = via;
        el.addEventListener('cancel', (ev) => { ev.preventDefault(); via(); });
        dove.append(el);
        el.showModal();
    }
};
