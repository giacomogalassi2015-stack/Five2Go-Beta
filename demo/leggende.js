'use strict';
/* Leggende dei borghi e pesce del giorno.
   LEGGENDE: un pesce unico per borgo (in pesci.json hanno "leggenda": borgo e rate 0). Prima bisogna farsi raccontare la storia dalla persona giusta,
   poi pescare in quel borgo nel momento giusto e lanciando lontano. Le storie sono inventate: la scelta nel dialogo lo dice sempre.
   PESCE DEL GIORNO: uguale per tutti, lo sceglie la data. Chi sta in spiaggia nel borgo di turno cerca una specie e la scambia con una bustina di carte.
   Cosa si è sentito e consegnato è salvato da pesciStore.js. */
const Leggende = (() => {
    const PROBABILE = 0.15, SICURA = 10, ANCORA = 0.03, LONTANO = 0.7; // a ogni lancio giusto; entro quanti lanci arriva di sicuro; dopo averla già presa; forza del lancio
    const STORIE = {
        riomaggiore: { luogo: 'ristoranti', volto: 'oste', quando: () => Momento.crepuscolo, indizio: 'All\'alba o al tramonto, lontano da riva.', testo: [
            'Vedi quel remo bruciato sul muro? Mio nonno diceva che era stato un pesce.',
            'Si chiama Vampa. Quando il sole tocca il mare, sale a rubarne un pezzetto.',
            'Di giorno non c\'è e di notte nemmeno: solo all\'alba e al tramonto. E sta lontano da riva.'] },
        manarola: { luogo: 'stazione', volto: 'capostazione', quando: () => Momento.notte, indizio: 'Di notte, al largo.', testo: [
            'Una notte un pescatore corse qui spaventato: «C\'è un treno sott\'acqua! Ho visto le luci!».',
            'Macché treno: era Lucciola. Quando il borgo spegne le finestre, lei accende le sue.',
            'Torna col buio e lancia al largo. Se vedi le lucine, non sono in ritardo io: è lei.'] },
        corniglia: { luogo: 'simbolo', volto: 'custode', quando: () => Momento.notte && Momento.luna().luce > 0.5, indizio: 'Di notte, con la luna grande, lontano da riva.', testo: [
            'Corniglia è l\'unico borgo che non tocca il mare. C\'è un pesce che non l\'ha mai mandata giù.',
            'È Scalone. Da cent\'anni prova a salire fin quassù, un gradino per notte. Al mattino ricade in acqua.',
            'Si muove solo di notte, quando la luna è bella grande e gli fa luce. Cercalo lontano da riva.'] },
        vernazza: { luogo: 'molo', volto: 'marinaio', quando: (t) => t.mare !== 'calmo' || ['pioggia', 'temporale'].includes(t.cielo), indizio: 'Con il mare mosso o la pioggia, al largo.', testo: [
            'Se il mare è liscio come l\'olio dormi tranquillo: Burrasca non c\'è.',
            'Lei arriva con le onde o con la pioggia. Una volta mi ha girato il battello come una trottola!',
            'Lancia al largo quando il mare si muove. Ma solo nel gioco: col mare grosso, quello vero, si sta lontani dagli scogli.'] },
        monterosso: { luogo: 'mercato', volto: 'bottegaia', quando: (t) => t.cielo === 'sereno' && !Momento.notte, indizio: 'Di giorno, col cielo sereno, lontano da riva.', testo: [
            'Un cliente giura di aver piantato l\'ombrellone e di aver visto la spiaggia spostarsi.',
            'Era Duna: larga come una piazza e piatta come una focaccia. Viene a scaldarsi la schiena.',
            'Vuole il sole: di giorno e col cielo sereno. Lancia lontano, e attento a non pestarla!'] }
    };
    const pronti = () => { try { return Boolean(PesciStore.specie('orata')); } catch { return false; } }; // pesci.json già arrivato?
    const pesce = (borgo) => PesciStore.tutte().find((p) => p.leggenda === borgo);
    const presa = (p) => Boolean(Pesca.collezione()[p.id]);
    const sentita = (borgo) => PesciStore.leggi().leggende[borgo].sentita;

    /** Scelta da mettere nel dialogo di un luogo. Ogni cosa si dice una volta sola: prima la storia, poi "L'ho presa"; dopo è null e la storia si rilegge nella Collezione. */
    const scelta = (borgo, luogo, indietro) => {
        const s = STORIE[borgo];
        if (s?.luogo !== luogo || !pronti()) return null;
        const p = pesce(borgo), mia = presa(p), stato = PesciStore.leggi().leggende[borgo];
        if (mia ? stato.detta : stato.sentita) return null;
        return { i: '🗣️', t: mia ? `Ho preso ${p.nome}!` : 'Raccontami una leggenda', s: 'Storia inventata per il gioco', gioco: true, vai: () => {
            PesciStore.cambia((a) => { a.leggende[borgo][mia ? 'detta' : 'sentita'] = true; return { ok: true }; });
            if (mia) return { volto: s.volto, testo: `${p.nome}! Allora esiste davvero. Questa la racconto a tutti, ma dico che l'ho presa io.`, scelte: [torna(indietro)] };
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['leggenda', p.nome] }));
            return { volto: s.volto, testo: s.testo, scelte: [{ i: '🎣', t: 'Vado a pescare!', s: 'La storia resta nella tua Collezione', pesca: true }, torna(indietro)] };
        } };
    };
    /** La storia da rileggere nella Collezione: le sue frasi, oppure null se nessuno l'ha ancora raccontata. */
    const storia = (p) => (p.leggenda && sentita(p.leggenda) ? STORIE[p.leggenda].testo : null);
    /** La leggenda che si può pescare adesso in un borgo, oppure null. */
    const adesso = (borgo, tempo) => (sentita(borgo) && STORIE[borgo].quando(tempo) ? pesce(borgo) : null);
    /** Tenta un lancio: il pesce leggendario oppure null. Ogni lancio giusto a vuoto avvicina quello sicuro. */
    const tenta = (borgo, tempo, potenza, rnd = Math.random) => {
        const p = potenza >= LONTANO && adesso(borgo, tempo);
        if (!p) return null;
        if (presa(p)) return rnd() < ANCORA ? p : null;
        const { prove } = PesciStore.cambia((a) => ({ ok: true, prove: (a.leggende[borgo].prove = Math.min(SICURA, a.leggende[borgo].prove + 1)) }));
        return prove >= SICURA || rnd() < PROBABILE ? p : null; // se scappa, le prove restano: torna presto
    };
    /** La prima volta regala la sua carta: non si trova nelle bustine. */
    const catturata = (p) => p.leggenda && PesciStore.cambia((a) => { if (a.carte.mie[p.id]) return { ok: false }; a.carte.mie[p.id] = 1; return { ok: true }; }).ok;
    const indizio = (p) => (sentita(p.leggenda) ? STORIE[p.leggenda].indizio : `Qualcuno a ${Pesca.NOMI[p.leggenda]} sa la sua storia: chiedi in giro.`);

    /* ── Pesce del giorno ── */
    /** Borgo e specie di una data. Dentro la settimana si gira la lista: mai lo stesso due giorni di fila. */
    const delGiorno = (data = Calendario.oggiQui()) => {
        const { seme, mescola, manca, spostata } = Calendario, i = (4 - manca(data) + 6) % 7, settimana = spostata(data, -i);
        const facili = PesciStore.tutte().filter((p) => p.rate > 0 && !p.momento && ['comune', 'non comune'].includes(p.rarita));
        const borghi = mescola(Object.keys(Pesca.NOMI), seme(`richiesta borgo ${settimana}`));
        return { data, borgo: borghi[i % borghi.length], p: mescola(facili, seme(`richiesta pesce ${settimana}`))[i % facili.length] };
    };
    const consegnato = () => PesciStore.leggi().richiesta === Calendario.oggiQui();
    const richiesta = (b, volto, indietro) => {
        if (!pronti()) return null;
        const { borgo, p } = delGiorno();
        if (borgo !== b.id || consegnato()) return null;
        return { i: '🎁', t: `Pesce del giorno: ${p.nome}`, s: 'Portamelo e ti do una bustina di carte', gioco: true, vai: () => {
            const mio = PesciStore.daDare(p.id);
            return { volto, testo: mio ? `Quello è proprio il pesce che cerco! Facciamo cambio?` : `Oggi cerco questo pesce. Lo trovi in tutti i borghi: portamelo entro mezzanotte.`,
                carta: { icona: '🐟', nome: p.nome, sotto: `${p.tipo} · più facile a ${p.borghiBonus.length === 5 ? 'tutti i borghi' : p.borghiBonus.map((x) => Pesca.NOMI[x]).join(', ')}` },
                scelte: [mio ? { i: '🤝', t: `Affare fatto: ${p.nome}`, s: `Liv. ${mio.livello} · ${Pesca.peso(mio.peso)}, non torna indietro`, gioco: true, vai: () => {
                    const r = PesciStore.consegna(mio.uid, delGiorno().p.id === p.id ? delGiorno().data : null);
                    if (!r.ok) return { volto, testo: r.motivo, scelte: [torna(indietro)] };
                    document.dispatchEvent(new CustomEvent('villaggio', { detail: ['richiesta', p.nome] }));
                    return { volto, testo: 'Affare fatto! Ecco la tua bustina. Domani cercano un altro pesce, in un altro borgo.', scelte: [{ i: '🃏', t: 'Apri la bustina', carte: true }, torna(indietro)] };
                } } : { i: '🎣', t: 'Vado a pescarlo!', pesca: true }, torna(indietro)] };
        } };
    };
    /** Riga per la pagina "Oggi" del passaporto. */
    const riga = (qui) => {
        if (!pronti()) return '';
        const { borgo, p } = delGiorno(), fatto = consegnato();
        return `<button class="o-richiesta" ${qui === borgo ? 'data-vai="spiaggia"' : `data-borgo="${borgo}"`}${fatto ? ' disabled' : ''}><i aria-hidden="true">🎁</i><span><b>Pesce del giorno: ${p.nome}</b><small>${fatto ? 'Consegnato! Domani ne cercano un altro.' : `Portalo ${qui === borgo ? 'qui in spiaggia' : `sul mare a ${Pesca.NOMI[borgo]}`}: vale una bustina`}</small></span><em aria-hidden="true">${fatto ? '✅' : '›'}</em></button>`;
    };
    return { scelta, adesso, tenta, catturata, indizio, storia, richiesta, riga, delGiorno, STORIE };
})();
