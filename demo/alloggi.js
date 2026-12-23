'use strict';
/* "I nostri alloggi", come su five2go.it. Copia di riserva: i dati in diretta stanno nella tabella Alloggi (dati-vivi.js). Il CIN è obbligatorio per legge: non toglierlo. */
const ALLOGGI = [
    { borgo: 'riomaggiore', nome: "Ca' della Valletta", foto: 'assets/ca-della-valletta.webp', indirizzo: 'Via della Valletta 13', lat: 44.09932, lon: 9.73868, whatsapp: '393489617894', sito: 'https://cadellavalletta.it/ITA/index-ita', cin: 'IT011024B4MTWJF09S',
        testo: 'Due camere doppie a Riomaggiore, King e Deluxe, curate nei dettagli e con letto king size.' },
    { borgo: 'riomaggiore', nome: 'Cà de Carmè', foto: 'assets/ca-de-carme.webp', indirizzo: 'Via Colombo 128', lat: 44.1001495, lon: 9.7393206, whatsapp: '39360860366', sito: 'https://cadecarme5terre.com/', cin: 'IT011024B45WVNBRQL',
        testo: 'Due camere in una tipica casa a torre ligure, sulla via principale di Riomaggiore. La SAMP – G. Vialli ha un poggiolo con scorci sul mare, la Doria – R. Mancini si affaccia su Via Colombo.' }
];
const schedaAlloggi = (id) => `<h2 id="foglio-titolo">I nostri alloggi</h2>${ALLOGGI.filter((a) => a.borgo === id).map((a) => `<section class="card v-alloggio">${a.foto ? `<img src="${esc(a.foto)}" alt="${esc(a.nome)}" loading="lazy">` : ''}
    <h3>${esc(a.nome)}</h3><p class="soft">${esc(a.indirizzo)} · CIN ${esc(a.cin)}</p><p>${esc(a.testo)}</p>
    ${a.whatsapp ? `<a class="btn" href="https://wa.me/${a.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${a.sito ? esterno(a.sito, 'Sito') : ''}${esterno(`https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lon}&travelmode=walking`, 'Indicazioni')}</section>`).join('')}
    <p class="soft">Alloggi gestiti in autonomia dai titolari, collegati a Five2Go: pagina a carattere promozionale. Five2Go non gestisce prenotazioni né pagamenti.</p>`;
