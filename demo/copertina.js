'use strict';
/* Copertina: si vede una volta per visita mentre il borgo si carica, poi se ne va da sola (un tocco la salta).
   Chicco dice una frase a caso sulle Cinque Terre: sono quelle che dice anche sul sito. */
const Copertina = {
    FRASI: [
        'Lo sapevi? Lo Sciacchetrà è un vino dolce e prezioso, prodotto con uve passite al sole.',
        'Sai perché il vino qui è eroico? Perché coltiviamo l\'uva su pendenze impossibili!',
        'I limoni delle Cinque Terre sono enormi e profumatissimi.',
        'La Torta Monterossina è un dolce con cioccolato, marmellata e crema. Una bomba!',
        'Hai mai visto il trenino tra le vigne? Spesso è l\'unico modo per trasportare l\'uva da lassù.',
        'A Monterosso c\'è un Gigante di pietra alto 14 metri che sorregge una terrazza sul mare.',
        'Corniglia è l\'unico borgo che non tocca il mare. Per arrivarci ci sono 382 gradini o il bus!',
        'Le Cinque Terre sono Patrimonio UNESCO dal 1997. Trattale con cura!',
        'Eugenio Montale, premio Nobel, passava le estati qui e dedicò poesie a Monterosso.',
        'Il film Disney «Luca» è ispirato proprio ai borghi delle Cinque Terre. Silenzio, Bruno!',
        'Il Presepe Luminoso di Manarola si accende da dicembre a fine gennaio, sulla collina.',
        'Il dialetto cambia leggermente da un paese all\'altro, anche se sono vicinissimi!',
        'Il falco pellegrino nidifica sulle nostre scogliere. Alza gli occhi ogni tanto!',
        'Sotto il mare c\'è un mondo: l\'Area Marina Protetta è piena di pesci e gorgonie.',
        'Vuoi evitare la folla? I sentieri alti, verso i santuari, sono spesso deserti e bellissimi.',
        'Il sentiero da Corniglia a Vernazza è considerato uno dei più panoramici in assoluto.'
    ],
    mostra(dove = document.querySelector('.villaggio') ?? document.body) {
        const CHIAVE = 'five2go-copertina', MINIMO = 4000, MASSIMO = 8000;
        let prima = null;
        try { if (sessionStorage.getItem(CHIAVE)) return; sessionStorage.setItem(CHIAVE, '1'); prima = localStorage.getItem(CHIAVE); } catch { return; }
        const numeri = [...this.FRASI.keys()].filter((n) => String(n) !== prima), n = numeri[Math.floor(Math.random() * numeri.length)];
        try { localStorage.setItem(CHIAVE, n); } catch { /* memoria piena: al massimo si ripete */ }
        const el = document.createElement('dialog');
        el.className = 'copertina';
        el.setAttribute('aria-labelledby', 'copertina-titolo');
        el.innerHTML = `<div class="c-alto"><h1 id="copertina-titolo">Five2Go</h1><p>Il gioco delle Cinque Terre</p></div>
            <div class="c-chicco"><p class="c-frase">${this.FRASI[n]}</p><img src="assets/chicco.png?v=ed1d42ff" alt="Chicco"></div>
            <div class="c-basso"><i class="c-barra" style="--t:${MINIMO}ms" aria-hidden="true"></i><p role="status">Caricamento…</p></div>`;
        const via = () => { if (el.classList.contains('via')) return; el.classList.add('via'); setTimeout(() => { el.close(); el.remove(); document.querySelector('.v-gioco')?.focus({ preventScroll: true }); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450); };
        el.onclick = via;
        el.addEventListener('cancel', (ev) => { ev.preventDefault(); via(); });
        dove.append(el);
        el.showModal();
        // Il tempo minimo parte quando Chicco si vede; se la rete è lenta non si aspetta all'infinito.
        const aspetta = (ms) => new Promise((ok) => setTimeout(ok, ms));
        const caricata = (img) => img.decode().catch(() => {});
        const borgo = location.hash.split('/')[2] || 'riomaggiore', mappa = new Image();
        mappa.src = `assets/villaggio-${borgo}.png?v=ed1d42ff`;
        Promise.race([Promise.all([caricata(el.querySelector('.c-chicco img')).then(() => { el.classList.add('pronta'); return aspetta(MINIMO); }), caricata(mappa)]), aspetta(MASSIMO)]).then(via);
    }
};
