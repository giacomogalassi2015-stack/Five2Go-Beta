'use strict';
/* Copertina: si vede una volta per visita mentre il borgo si carica, poi se ne va da sola (un tocco la salta).
   Il pesce è a caso fra le carte dipinte, assets/carta-<specie>.webp?v=ed1d42ff. Il numero dice quale parte tenere sui telefoni stretti: 0 sinistra, 100 destra. */
const Copertina = {
    PESCI: { dentice: 35, grongo: 45, murena: 70, 'occhiata-lampara': 62, 'pesce-luna': 30, 'pesce-sciabola': 45, ricciola: 88, scorfano: 62, 'scorfano-vulcano': 74 },
    mostra(dove = document.querySelector('.villaggio') ?? document.body) {
        const CHIAVE = 'five2go-copertina', MINIMO = 2200, MASSIMO = 7000;
        let prima = null;
        try { if (sessionStorage.getItem(CHIAVE)) return; sessionStorage.setItem(CHIAVE, '1'); prima = localStorage.getItem(CHIAVE); } catch { return; }
        const pesci = Object.keys(this.PESCI).filter((x) => x !== prima), pesce = pesci[Math.floor(Math.random() * pesci.length)];
        try { localStorage.setItem(CHIAVE, pesce); } catch { /* memoria piena: al massimo si ripete */ }
        const el = document.createElement('dialog');
        el.className = 'copertina';
        el.setAttribute('aria-labelledby', 'copertina-titolo');
        el.innerHTML = `<img class="c-sfondo" src="assets/carta-${pesce}.webp?v=ed1d42ff" alt="" style="object-position:${this.PESCI[pesce]}% 50%">${[12, 27, 46, 68, 84].map((x, i) => `<i class="c-bolla" style="--x:${x}%;--d:${i * 1.3}s;--g:${8 + i % 3 * 6}px"></i>`).join('')}
            <div class="c-alto"><h1 id="copertina-titolo">Five2Go</h1><p>Il gioco delle Cinque Terre</p></div>
            <div class="c-basso"><img src="assets/chicco.png?v=ed1d42ff" alt=""><i class="c-barra" style="--t:${MINIMO}ms" aria-hidden="true"></i><p role="status">Caricamento…</p></div>`;
        const via = () => { if (el.classList.contains('via')) return; el.classList.add('via'); setTimeout(() => { el.close(); el.remove(); document.querySelector('.v-gioco')?.focus({ preventScroll: true }); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450); };
        el.onclick = via;
        el.addEventListener('cancel', (ev) => { ev.preventDefault(); via(); });
        dove.append(el);
        el.showModal();
        // Il tempo minimo parte quando il pesce si vede; se la rete è lenta non si aspetta all'infinito.
        const aspetta = (ms) => new Promise((ok) => setTimeout(ok, ms));
        const caricata = (img) => img.decode().catch(() => {});
        const borgo = location.hash.split('/')[2] || 'riomaggiore', mappa = new Image();
        mappa.src = `assets/villaggio-${borgo}.png?v=ed1d42ff`;
        Promise.race([Promise.all([caricata(el.querySelector('.c-sfondo')).then(() => { el.classList.add('pronta'); return aspetta(MINIMO); }), caricata(mappa)]), aspetta(MASSIMO)]).then(via);
    }
};
