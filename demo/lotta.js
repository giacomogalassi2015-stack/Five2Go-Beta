'use strict';
/* Lotte di allenamento a turni, dentro le Attrazioni: Lotta.apri('riomaggiore').
   Prima le regole (Lotta.motore: niente schermo, si provano anche da sole), poi la finestra.
   Durante la lotta non si salva nulla: XP, livelli e cura si scrivono in pesciStore.js solo alla fine. */
const Lotta = (() => {
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const caso = (lista) => lista[Math.floor(Math.random() * lista.length)];
    const stringi = (v, a, b) => Math.min(b, Math.max(a, v));

    let dati = null;

    /* ══ Regole ══ */
    const GRADO_MAX = 3; // quante volte si può alzare o abbassare una statistica
    const XP_DIVISORE = 4; // più è basso, più si cresce in fretta
    const XP_SCONFITTA = 0.35; // si impara anche dal pesce che ci ha battuto
    const PRINCIPIANTE = 7; // sotto questo livello l'allenatore non supera mai il caposquadra e schiera i pesci più deboli
    /** Livello del caposquadra da cui l'allenatore schiera ogni rarità. */
    const DA_LIVELLO = { comune: 1, 'non comune': 8, raro: 16, leggendario: 30 };

    const combattente = ({ uid, specieId, livello, borgoCattura }) => {
        const specie = PesciStore.specie(specieId), { ps, ...forza } = PesciStore.statistiche(specie, livello);
        return { uid, specie, livello, regione: borgoCattura, ps, psMax: ps, forza, gradi: { att: 0, dif: 0, vel: 0, precisione: 0 }, usi: {}, veleno: false, stordito: false };
    };
    const grado = (g, base = 2) => (g >= 0 ? (base + g) / base : base / (base - g));
    const forza = (c, k) => c.forza[k] * grado(c.gradi[k]);

    /** Pesci dell'allenatore: specie tipiche del borgo, livello del caposquadra 0 o ±1, mai più di quanti ne ha il giocatore. */
    const squadraRivale = (borgo, livelloCapo, quantiMiei) => {
        const pronte = dati.pesci.filter((p) => p.borghiBonus.includes(borgo) && livelloCapo >= DA_LIVELLO[p.rarita]);
        const facile = livelloCapo < PRINCIPIANTE;
        if (facile) pronte.sort((a, b) => a.xp_base - b.xp_base).splice(3);
        const quanti = 1 + Math.floor(Math.random() * Math.min(3, quantiMiei));
        return Array.from({ length: Math.min(quanti, pronte.length) }, () => {
            const [specie] = pronte.splice(Math.floor(Math.random() * pronte.length), 1);
            return { uid: null, specieId: specie.id, livello: stringi(livelloCapo + caso(facile ? [-1, 0] : [-1, 0, 1]), 1, dati.crescita.livelloMax), borgoCattura: borgo };
        });
    };
    const nuova = (miei, suoi, allenatore) => ({ miei: miei.map(combattente), suoi: suoi.map(combattente), io: 0, lui: 0, allenatore, scesi: new Set([0]), battuti: [], cambio: false, esito: null });

    const attivo = (l, chi) => (chi === 'io' ? l.miei[l.io] : l.suoi[l.lui]);
    const nome = (l, chi) => attivo(l, chi).specie.nome + (chi === 'io' ? '' : ` di ${l.allenatore}`);
    const usiRimasti = (c, m) => { const max = dati.effetti[m.effetto]?.usi; return max ? max - (c.usi[m.nome] ?? 0) : Infinity; };

    /** Danno di una mossa; `dado` da 0,85 a 1. */
    const danno = (da, a, m, dado = 0.85 + Math.random() * 0.15) => {
        const tipo = PesciStore.vantaggioTipo(m.tipo, a.specie.tipo), regione = PesciStore.vantaggioRegione(da.regione, a.regione);
        const base = (2 * da.livello / 5 + 2) * m.potenza * forza(da, 'att') / forza(a, 'dif') / 50 + 2;
        return { quanto: Math.max(1, Math.floor(base * (m.tipo === da.specie.tipo ? dati.efficacia.stessoTipo : 1) * tipo * regione * dado)), tipo, regione };
    };

    const STAT = { att: 'L\'attacco', dif: 'La difesa', vel: 'La velocità', precisione: 'La precisione' };
    const usa = (l, chi, m, ev) => {
        const altro = chi === 'io' ? 'lui' : 'io', da = attivo(l, chi), a = attivo(l, altro), eff = dati.effetti[m.effetto];
        const dici = (testo, piu) => ev.push({ testo, ...piu });
        if (da.stordito) { da.stordito = false; return dici(`${nome(l, chi)} ha la testa che gira e perde il turno!`); }
        dici(`${nome(l, chi)} usa ${m.nome}!`, { mossa: chi });
        if (eff?.usi) da.usi[m.nome] = (da.usi[m.nome] ?? 0) + 1;
        const suDiSe = !m.potenza && (eff?.su === 'se' || eff?.quota);
        if (!suDiSe && Math.random() * 100 >= m.precisione * grado(da.gradi.precisione, 3)) return dici('Colpo a vuoto!');
        if (m.potenza) {
            const d = danno(da, a, m);
            a.ps = Math.max(0, a.ps - d.quanto);
            ev.push({ colpo: altro, ps: a.ps, quanto: d.quanto });
            const R = dati.regioni;
            if (d.tipo > 1) dici(`${m.tipo} contro ${a.specie.tipo}: molto efficace!`, { buono: chi === 'io' });
            if (d.tipo < 1) dici(`${m.tipo} contro ${a.specie.tipo}: poco efficace…`);
            if (d.regione > 1) dici(`Vantaggio regionale! ${R[da.regione].nome} è forte contro ${R[a.regione].nome}: danni ${Pesca.per(d.regione)}.`, { buono: chi === 'io' });
            if (d.regione < 1) dici(`Svantaggio regionale: ${R[da.regione].nome} è debole contro ${R[a.regione].nome}, danni ${Pesca.per(d.regione)}.`);
        }
        if (!eff || (eff.probabilita && Math.random() * 100 >= eff.probabilita)) return;
        if (eff.quota) {
            const prima = da.ps;
            da.ps = Math.min(da.psMax, da.ps + Math.ceil(da.psMax * eff.quota));
            ev.push({ cura: chi, ps: da.ps });
            dici(da.ps > prima ? `${nome(l, chi)} recupera ${da.ps - prima} PS.` : 'I PS sono già al massimo.');
        } else if (eff.stat) {
            const chiCambia = eff.su === 'se' ? chi : altro, c = attivo(l, chiCambia);
            if (!c.ps) return;
            const nuovo = stringi(c.gradi[eff.stat] + eff.gradi, -GRADO_MAX, GRADO_MAX);
            dici(nuovo === c.gradi[eff.stat] ? 'Non ha più effetto!' : `${STAT[eff.stat]} di ${nome(l, chiCambia)} ${eff.gradi > 0 ? 'sale' : 'scende'}!`);
            c.gradi[eff.stat] = nuovo;
        } else if (a.ps && m.effetto === 'veleno' && !a.veleno) { a.veleno = true; ev.push({ stato: altro }); dici(`Il veleno entra in circolo in ${nome(l, altro)}!`); }
        else if (a.ps && m.effetto === 'stordisce') { a.stordito = true; dici(`Che botta! A ${nome(l, altro)} gira la testa.`); }
    };

    /** Mossa dell'allenatore: di solito la più forte, ma non sempre. */
    const scegli = (l) => {
        const c = attivo(l, 'lui'), a = attivo(l, 'io'), mosse = c.specie.mosse.filter((m) => usiRimasti(c, m) > 0);
        const colpi = mosse.filter((m) => m.potenza).sort((x, y) => danno(c, a, y, 1).quanto * y.precisione - danno(c, a, x, 1).quanto * x.precisione);
        const cura = mosse.find((m) => dati.effetti[m.effetto]?.quota);
        if (cura && c.ps < c.psMax * 0.4 && Math.random() < 0.6) return cura;
        const furbe = mosse.filter((m) => { const f = dati.effetti[m.effetto]; return !m.potenza && f?.stat && Math.abs((f.su === 'se' ? c : a).gradi[f.stat]) < 2; });
        if (furbe.length && c.ps > c.psMax * 0.5 && Math.random() < 0.25) return caso(furbe);
        return Math.random() < 0.75 ? colpi[0] : caso(colpi);
    };

    const entra = (l, chi, i, ev) => {
        const c = attivo(l, chi);
        c.gradi = { att: 0, dif: 0, vel: 0, precisione: 0 }; // chi esce riparte da capo
        c.stordito = false;
        l[chi] = i;
        if (chi === 'io') l.scesi.add(i);
        ev.push({ entra: chi, ps: attivo(l, chi).ps, veleno: attivo(l, chi).veleno, testo: chi === 'io' ? `Vai, ${nome(l, chi)}!` : `${l.allenatore} manda in acqua ${attivo(l, chi).specie.nome}!` });
    };

    /** Gioca un turno e racconta cosa succede, in ordine. azione: { mossa: i } oppure { cambia: i }. */
    const turno = (l, azione) => {
        const ev = [];
        if (l.esito) return ev;
        if (azione.cambia !== undefined) {
            if (azione.cambia === l.io || !(l.miei[azione.cambia]?.ps > 0)) return ev;
            const gratis = l.cambio; // dopo un KO il cambio non costa il turno
            entra(l, 'io', azione.cambia, ev);
            l.cambio = false;
            if (gratis) return ev;
            usa(l, 'lui', scegli(l), ev);
        } else {
            const mia = attivo(l, 'io').specie.mosse[azione.mossa];
            if (l.cambio || !mia || usiRimasti(attivo(l, 'io'), mia) <= 0) return ev;
            const sua = scegli(l), lampo = (m) => (m.effetto === 'priorita' ? 1 : 0);
            const vantaggio = lampo(mia) - lampo(sua) || forza(attivo(l, 'io'), 'vel') - forza(attivo(l, 'lui'), 'vel') || Math.random() - 0.5;
            for (const [chi, m] of vantaggio > 0 ? [['io', mia], ['lui', sua]] : [['lui', sua], ['io', mia]]) if (attivo(l, 'io').ps && attivo(l, 'lui').ps) usa(l, chi, m, ev);
        }
        for (const chi of ['io', 'lui']) {
            const c = attivo(l, chi);
            if (!c.veleno || !c.ps || !attivo(l, 'io').ps || !attivo(l, 'lui').ps) continue;
            c.ps = Math.max(0, c.ps - Math.max(1, Math.floor(c.psMax / 8)));
            ev.push({ testo: `Il veleno fa male a ${nome(l, chi)}.` }, { colpo: chi, ps: c.ps });
        }
        const mioKo = !attivo(l, 'io').ps, suoKo = !attivo(l, 'lui').ps;
        for (const [chi, ko] of [['lui', suoKo], ['io', mioKo]]) if (ko) ev.push({ ko: chi, testo: `${nome(l, chi)} non ha più forze!` });
        if (suoKo) {
            l.battuti.push(attivo(l, 'lui'));
            if (l.lui + 1 < l.suoi.length) entra(l, 'lui', l.lui + 1, ev); else l.esito = 'vinta';
        }
        if (mioKo && !l.esito) { if (l.miei.some((c) => c.ps)) l.cambio = true; else l.esito = 'persa'; }
        return ev;
    };

    /** XP a testa: quella dei pesci battuti, divisa fra chi è sceso in acqua. */
    const premio = (l) => {
        const vale = (c) => c.specie.xp_base * c.livello / XP_DIVISORE;
        const tutta = l.battuti.reduce((n, c) => n + vale(c), l.esito === 'persa' ? vale(attivo(l, 'lui')) * XP_SCONFITTA : 0);
        return Math.floor(tutta / l.scesi.size);
    };

    /* ══ Finestra ══ */
    let aperta = false;

    async function apri(borgo, { dove = document.body, chiusa = () => {}, suSpiaggia = () => {} } = {}) {
        if (aperta) return;
        aperta = true;
        const el = document.createElement('dialog'), fine = new AbortController();
        el.className = 'pesca lotta';
        el.setAttribute('aria-label', 'Sfida Allenatore');
        el.innerHTML = '<p class="p-attendi">Arriva l\'allenatore…</p>';
        dove.append(el);
        const { suoni, vibra } = Pesca;
        const chiudi = () => { if (fine.signal.aborted) return; fine.abort(); aperta = false; suoni.dormi(); el.remove(); chiusa(); };
        el.addEventListener('close', chiudi);
        addEventListener('hashchange', chiudi, { signal: fine.signal });
        el.showModal();
        try { dati = await Pesca.carica(); } catch (errore) {
            console.error(errore);
            if (fine.signal.aborted) return;
            el.innerHTML = '<p class="p-attendi">L\'allenatore non risponde. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = chiudi;
            return;
        }
        if (fine.signal.aborted) return;

        const chi = dati.allenatori[borgo], regione = dati.regioni[borgo], ordine = Object.keys(dati.regioni).indexOf(borgo);
        el.innerHTML = `<div class="p-testa"><h2>⚔️ ${e(chi.nome)} <small>${e(regione.nome)}</small></h2><button class="l-suono"></button><button class="p-chiudi" aria-label="Chiudi la sfida">✕</button></div><div class="l-campo"></div>`;
        const q = (s) => el.querySelector(s), campo = q('.l-campo'), audio = q('.l-suono');
        const mostraAudio = () => { audio.textContent = suoni.muto ? '🔇' : '🔊'; audio.setAttribute('aria-label', suoni.muto ? 'Attiva i suoni' : 'Togli i suoni'); };
        mostraAudio();
        const allenatore = `<i class="l-allenatore" style="--n:${ordine}" aria-hidden="true"></i>`;
        const carta = (html) => { campo.innerHTML = `<div class="l-carta"><div class="p-scheda">${html}</div></div>`; Pesca.riempiFigure(campo); campo.querySelector('.btn')?.focus({ preventScroll: true }); };

        let l = null, occupato = false, uscita = false;
        const visto = {}; // il pesce che si vede ora: durante il racconto le regole sono già più avanti

        const inizio = () => {
            l = null;
            const { squadra } = PesciStore.leggi();
            if (!squadra.length) return carta(`${allenatore}<h2>Non hai ancora pesci!</h2><p>«Senza pesci non si lotta. Vai alla <b>Spiaggia</b>, pesca il primo e torna da me!»</p><button class="btn" data-spiaggia>🎣 Vai alla Spiaggia</button><button class="btn alt" data-esci>Non ora</button>`);
            carta(`${allenatore}<h2>${e(chi.nome)}</h2><p>${e(chi.titolo)}</p><p class="p-dove">«${e(caso(chi.sfida))}»</p>
                <p>I suoi pesci sono di ${Pesca.badge(borgo)} e hanno più o meno il livello del tuo caposquadra (<b>${squadra[0].livello}</b>).</p>
                <button class="btn" data-inizia>⚔️ Inizia la sfida!</button><button class="btn alt" data-esci>Non ora</button>${Pesca.ciclo()}`);
        };

        /* ── In acqua ── */
        const scheda = (lato, ps) => {
            const c = visto[lato], forti = (x) => (x === c ? ps : x.ps) > 0, tutti = lato === 'io' ? l.miei : l.suoi;
            return `<b>${e(c.specie.nome)} <small>Liv. ${c.livello}</small></b><span class="l-distintivi">${Pesca.badge(c.regione)} <span class="z-tipo" data-tipo="${e(c.specie.tipo)}">${e(c.specie.tipo)}</span></span>
                <div class="z-barra"><span>PS</span><i></i><b></b></div><span class="l-palle" aria-label="Pesci ancora in forze: ${tutti.filter(forti).length} su ${tutti.length}">${tutti.map((x) => `<i${forti(x) ? '' : ' class="ko"'}></i>`).join('')}<em></em></span>`;
        };
        const mostraPs = (lato, ps) => {
            const c = visto[lato], quota = ps / c.psMax, b = q(`.l-box.${lato} .z-barra`);
            b.className = `z-barra ps ${quota > 0.5 ? '' : quota > 0.2 ? 'meta' : 'poco'}`;
            b.querySelector('i').style.setProperty('--v', `${quota * 100}%`);
            b.querySelector('b').textContent = `${ps}/${c.psMax}`;
        };
        const mostraPesce = (lato, { ps, veleno } = attivo(l, lato)) => {
            const c = visto[lato] = attivo(l, lato), box = q(`.l-pesce.${lato}`);
            box.className = `l-pesce ${lato} arriva`;
            box.innerHTML = Pesca.figura(c.specie, false, c.regione);
            Pesca.riempiFigure(box);
            q(`.l-box.${lato}`).innerHTML = scheda(lato, ps);
            mostraStato(lato, veleno);
            mostraPs(lato, ps);
            const v = PesciStore.vantaggioRegione(attivo(l, 'io').regione, attivo(l, 'lui').regione);
            q('.l-confronto').dataset.v = v > 1 ? 'su' : v < 1 ? 'giu' : '';
            q('.l-confronto').textContent = v > 1 ? `▲ Regione in vantaggio: danni ${Pesca.per(v)}` : v < 1 ? `▼ Regione in svantaggio: danni ${Pesca.per(v)}` : '＝ Regioni alla pari';
        };
        const mostraStato = (lato, veleno) => { q(`.l-box.${lato} em`).textContent = veleno ? '☠️ veleno' : ''; };

        const inizia = () => {
            const { squadra } = PesciStore.leggi();
            if (!squadra.length) return inizio();
            l = nuova(squadra, squadraRivale(borgo, squadra[0].livello, squadra.length), chi.nome);
            campo.innerHTML = `<div class="l-arena"><div class="l-box lui"></div><div class="l-pesce lui"></div><p class="l-confronto"></p><div class="l-pesce io"></div><div class="l-box io"></div></div>
                <p class="l-msg" role="status"></p><div class="l-azioni"></div>`;
            mostraPesce('lui');
            mostraPesce('io');
            suoni.abbocca();
            racconta([{ testo: `${chi.nome} schiera ${l.suoi.length === 1 ? 'un pesce' : `${l.suoi.length} pesci`}: comincia ${attivo(l, 'lui').specie.nome}!` }]);
        };

        /* ── Racconto del turno: un tocco lo fa scorrere più in fretta ── */
        let salta = null;
        const pausa = (ms) => new Promise((r) => { const t = setTimeout(r, ms); salta = () => { clearTimeout(t); r(); }; });
        const scuoti = (nodo, classe) => { nodo.classList.remove('arriva', 'colpito', 'attacca'); void nodo.offsetWidth; nodo.classList.add(classe); };
        const racconta = async (eventi) => {
            const questa = l;
            occupato = true;
            q('.l-azioni').inert = true;
            for (const v of eventi) {
                if (v.testo) { q('.l-msg').textContent = v.testo; q('.l-msg').dataset.tono = v.buono ? 'buono' : ''; }
                if (v.entra) { mostraPesce(v.entra, v); suoni.tuffo(); }
                if (v.mossa) scuoti(q(`.l-pesce.${v.mossa}`), 'attacca');
                if (v.colpo) {
                    mostraPs(v.colpo, v.ps);
                    scuoti(q(`.l-pesce.${v.colpo}`), 'colpito');
                    suoni.strappo(1);
                    if (v.colpo === 'io') vibra(40);
                    if (v.quanto) q(`.l-pesce.${v.colpo}`).dataset.danno = `-${v.quanto}`;
                }
                if (v.cura) { mostraPs(v.cura, v.ps); suoni.abbocca(); }
                if (v.stato) mostraStato(v.stato, true);
                if (v.ko) { q(`.l-pesce.${v.ko}`).classList.add('ko'); q(`.l-box.${v.ko} .l-palle i:nth-child(${(v.ko === 'io' ? l.miei : l.suoi).indexOf(visto[v.ko]) + 1})`)?.classList.add('ko'); suoni.perso(); }
                if (!uscita) await pausa(v.colpo || v.cura ? 650 : 700 + (v.testo?.length ?? 0) * 17);
                if (fine.signal.aborted || l !== questa) return;
            }
            occupato = false;
            const via = uscita;
            uscita = false;
            if (l.esito) return conclusione();
            if (via) return vediFuga();
            if (l.cambio) { q('.l-msg').textContent = 'Chi mandi in acqua?'; vediCambio(); } else vediMosse();
        };

        /* ── Comandi ── */
        const comandi = (html) => { const a = q('.l-azioni'); a.inert = false; a.innerHTML = html; Pesca.riempiFigure(a); a.scrollTop = 0; a.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); };
        const vediMosse = () => {
            const c = attivo(l, 'io'), a = attivo(l, 'lui');
            q('.l-msg').textContent = `Cosa fa ${c.specie.nome}?`;
            q('.l-msg').dataset.tono = '';
            comandi(`<div class="l-mosse">${c.specie.mosse.map((m, i) => {
                const v = m.potenza ? PesciStore.vantaggioTipo(m.tipo, a.specie.tipo) : 1, usi = usiRimasti(c, m);
                return `<button data-mossa="${i}" data-tipo="${e(m.tipo)}"${usi > 0 ? '' : ' disabled'}><b>${e(m.nome)}</b><small>${e(m.tipo)} · ${m.potenza ? `forza ${m.potenza}` : e(dati.effetti[m.effetto].nome)}${usi < Infinity ? ` · ${usi} usi` : ''}${v > 1 ? ' <u>▲ efficace</u>' : v < 1 ? ' <u>▼ debole</u>' : ''}</small></button>`;
            }).join('')}</div><div class="l-altro"><button data-cambio${l.miei.filter((x) => x.ps).length > 1 ? '' : ' disabled'}>🔄 Cambia pesce</button><button data-scappa>🏃 Scappa</button></div>`);
        };
        const vediCambio = () => {
            const a = attivo(l, 'lui');
            comandi(`<div class="l-panchina">${l.miei.map((c, i) => {
                const v = PesciStore.vantaggioRegione(c.regione, a.regione);
                return `<button data-entra="${i}"${c.ps && i !== l.io ? '' : ' disabled'}>${Pesca.figura(c.specie, false, c.regione)}<span><b>${e(c.specie.nome)} <small>Liv. ${c.livello}</small></b>${Pesca.badge(c.regione)}</span><small>${!c.ps ? 'senza forze' : i === l.io ? 'in acqua' : `${c.ps}/${c.psMax} PS`}${v > 1 ? '<br>▲ forte' : v < 1 ? '<br>▼ debole' : ''}</small></button>`;
            }).join('')}</div>${l.cambio ? '' : '<div class="l-altro"><button data-mosse>↩️ Torna alle mosse</button></div>'}`);
        };
        const vediFuga = () => {
            q('.l-msg').textContent = 'Vuoi davvero scappare? Senza finire la sfida non guadagni XP.';
            comandi('<div class="l-altro"><button data-resta>💪 Resto!</button><button data-fuga>🏃 Sì, scappo</button></div>');
        };

        /* ── Fine: XP, livelli e cura ── */
        const conclusione = () => {
            const vinta = l.esito === 'vinta', xp = premio(l);
            const cresciuti = [...l.scesi].map((i) => PesciStore.aggiungiXp(l.miei[i].uid, xp)).filter((r) => r.ok);
            PesciStore.cura();
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['sfida', `${l.esito} ${regione.nome}`] }));
            if (vinta) { suoni.preso(); vibra([60, 40, 120]); } else suoni.perso();
            const NOMI = [['ps', 'PS'], ['att', 'Attacco'], ['dif', 'Difesa'], ['vel', 'Velocità']];
            carta(`${allenatore}<b class="p-nuovo">${vinta ? '🏆 Hai vinto!' : 'Hai perso…'}</b><p class="p-dove">«${e(vinta ? chi.perde : chi.vince)}»</p>
                ${xp ? `<ul class="l-crescita">${cresciuti.map(({ pesce: p, da, a }) => {
                    const s = PesciStore.specie(p.specieId);
                    return `<li>${Pesca.figura(s, false, p.borgoCattura)}<div><b>${e(s.nome)}</b> <span>+${xp} XP</span>${a.livello > da.livello ? `<strong>⬆️ Livello ${da.livello} → ${a.livello}!</strong><small>${NOMI.filter(([k]) => a.stat[k] > da.stat[k]).map(([k, n]) => `${n} +${a.stat[k] - da.stat[k]}`).join(' · ')}</small>`
                        : p.livello < dati.crescita.livelloMax ? `<small>Al livello ${p.livello + 1} mancano ${PesciStore.xpPerLivello(s, p.livello + 1) - p.xp} XP</small>` : '<small>Livello massimo!</small>'}</div></li>`;
                }).join('')}</ul>` : ''}
                <p>💚 La squadra è di nuovo in piena forma.</p><button class="btn" data-ancora>⚔️ Altra sfida</button><button class="btn alt" data-esci>Torna al borgo</button>`);
            l = null;
        };

        const esci = () => { if (!l) chiudi(); else if (occupato) { uscita = true; salta?.(); } else vediFuga(); };
        el.addEventListener('cancel', (ev) => { if (l) { ev.preventDefault(); esci(); } });
        el.onclick = ({ target }) => {
            const b = target.closest('button');
            suoni.sveglia();
            if (b === audio) { suoni.cambia(); suoni.sveglia(); return mostraAudio(); }
            if (b?.matches('.p-chiudi')) return esci();
            if (occupato) return salta?.();
            if (!b) return;
            const d = b.dataset;
            if ('esci' in d) chiudi();
            else if ('spiaggia' in d) { chiudi(); suSpiaggia(); }
            else if ('inizia' in d || 'ancora' in d) inizia();
            else if (d.mossa) racconta(turno(l, { mossa: Number(d.mossa) }));
            else if (d.entra) racconta(turno(l, { cambia: Number(d.entra) }));
            else if ('cambio' in d) { q('.l-msg').textContent = 'Chi mandi in acqua? Il cambio costa il turno.'; vediCambio(); }
            else if ('scappa' in d) vediFuga();
            else if ('mosse' in d) vediMosse();
            else if ('resta' in d) { if (l.cambio) vediCambio(); else vediMosse(); }
            else if ('fuga' in d) chiudi();
        };
        inizio();
    }

    return { apri, get aperta() { return aperta; }, motore: { usaDati(d) { dati = d; }, squadraRivale, nuova, turno, premio, danno, scegli } };
})();
