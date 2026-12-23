'use strict';
/* Banco del pesce, dentro il Mercato: Mercato.apri('vendi') oppure Mercato.apri('compra').
   Si vendono i pesci pescati per monete di gioco e si comprano aiutini per la pesca. Prezzi in pesci.json ("mercato"),
   regole e salvataggio in pesciStore.js. Gli aiutini si accendono nella pesca, prima del lancio. */
const Mercato = (() => {
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    let aperto = false;

    async function apri(vista = 'vendi', { dove = document.body, chiusa = () => {} } = {}) {
        if (aperto) return;
        aperto = true;
        const el = document.createElement('dialog');
        el.className = 'pesca zaino';
        el.setAttribute('aria-label', 'Banco del pesce');
        el.innerHTML = '<p class="p-attendi">Apro il banco…</p>';
        dove.append(el);
        const chiudi = () => { if (!aperto) return; aperto = false; removeEventListener('hashchange', chiudi); el.remove(); chiusa(); };
        el.addEventListener('close', chiudi);
        addEventListener('hashchange', chiudi);
        el.showModal();
        let dati;
        try { dati = await Pesca.carica(); } catch (errore) {
            console.error(errore);
            if (!el.open) return;
            el.innerHTML = '<p class="p-attendi">Il banco è chiuso. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = chiudi;
            return;
        }
        if (!el.open) return;

        el.innerHTML = `<div class="p-testa"><div role="tablist"><button role="tab" id="m-t1" data-tab="vendi" aria-controls="m-corpo">Vendi</button><button role="tab" id="m-t2" data-tab="compra" aria-controls="m-corpo">Compra</button></div><span class="m-monete" role="status"></span><button class="p-chiudi" aria-label="Chiudi il banco">✕</button></div>
            <p class="z-msg" role="status"></p><div class="z-corpo" id="m-corpo" role="tabpanel" tabindex="-1"></div><div class="m-conto" hidden><button class="btn" data-vendi></button></div>`;
        const q = (s) => el.querySelector(s);
        const corpo = q('.z-corpo'), msg = q('.z-msg'), conto = q('.m-conto');
        const scelti = new Set();
        const specie = (p) => PesciStore.specie(p.specieId);
        const racconta = (cosa) => document.dispatchEvent(new CustomEvent('villaggio', { detail: ['mercato', cosa] }));

        const testata = () => {
            const { monete } = PesciStore.leggi();
            q('.m-monete').innerHTML = `<span aria-hidden="true">🪙</span> ${monete}<span hidden> monete</span>`;
            el.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === vista)));
            corpo.setAttribute('aria-labelledby', vista === 'vendi' ? 'm-t1' : 'm-t2');
        };
        const totale = () => {
            const { squadra, deposito } = PesciStore.leggi();
            const presi = [...squadra, ...deposito].filter((p) => scelti.has(p.uid));
            conto.hidden = vista !== 'vendi' || squadra.length + deposito.length < 2;
            const b = q('[data-vendi]');
            b.disabled = !presi.length;
            b.textContent = presi.length ? `Vendi ${presi.length === 1 ? '1 pesce' : `${presi.length} pesci`} · 🪙 ${presi.reduce((n, p) => n + PesciStore.prezzo(p), 0)}` : 'Tocca i pesci da vendere';
        };
        const vediVendi = () => {
            const { squadra, deposito } = PesciStore.leggi();
            const casella = (p, dentro) => { const s = specie(p); return `<button data-pesce-uid="${e(p.uid)}" aria-pressed="${scelti.has(p.uid)}" style="--r:${Pesca.RARITA[s.rarita].colore}">${Pesca.figura(s, false, p.borgoCattura)}<b>${e(s.nome)}</b><small>Liv. ${p.livello}${dentro ? ' · 🎒' : ''}</small>${Pesca.badge(p.borgoCattura)}<b class="z-prezzo">🪙 ${PesciStore.prezzo(p)}</b></button>`; };
            corpo.innerHTML = squadra.length + deposito.length < 2
                ? `<p class="z-niente">${squadra.length ? 'Hai un solo pesce: tienilo con te!<br>Pescane altri e torna a venderli.' : 'Non hai ancora pesci da vendere.<br>Vai alla Spiaggia e pesca!'}</p>`
                : `<div class="z-box m-box">${deposito.map((p) => casella(p, false)).join('')}${squadra.map((p) => casella(p, true)).join('')}</div><p class="m-nota">🎒 = è nella tua squadra</p>`;
            Pesca.riempiFigure(corpo);
        };
        const vediCompra = () => {
            const { monete, borsa } = PesciStore.leggi();
            corpo.innerHTML = `<ul class="m-banco">${Object.entries(dati.mercato.aiuti).map(([id, x]) => `<li><i aria-hidden="true">${x.icona}</i><div><b>${e(x.nome)}</b><small>${e(x.testo)}</small><small>Ne hai: <strong>${borsa[id]}</strong></small></div><button data-compra="${id}" aria-disabled="${monete < x.prezzo}" aria-label="Compra ${e(x.nome)} per ${x.prezzo} monete">🪙 ${x.prezzo}</button></li>`).join('')}</ul>
                <p class="m-nota">Ogni aiutino vale per un lancio: accendilo prima di lanciare la lenza.</p>`;
        };
        const vedi = (quale, testo = '') => {
            vista = quale;
            msg.textContent = testo;
            testata();
            (vista === 'vendi' ? vediVendi : vediCompra)();
            totale();
        };

        el.onclick = ({ target }) => {
            const b = target.closest('button');
            if (!b) return;
            const { tab, compra, pesceUid } = b.dataset;
            if (b.matches('.p-chiudi')) chiudi();
            else if (tab) { vedi(tab); corpo.scrollTop = 0; }
            else if (pesceUid) {
                if (!scelti.delete(pesceUid)) scelti.add(pesceUid);
                b.setAttribute('aria-pressed', String(scelti.has(pesceUid)));
                msg.textContent = '';
                totale();
            } else if ('vendi' in b.dataset) {
                const r = PesciStore.vendi([...scelti]);
                if (!r.ok) { msg.textContent = r.motivo; return; }
                scelti.clear();
                Pesca.suoni.sveglia();
                Pesca.suoni.preso();
                racconta('venduti');
                vedi('vendi', `Affare fatto! +${r.incasso} monete.`);
                corpo.focus({ preventScroll: true });
            } else if (compra) {
                const r = PesciStore.compra(compra);
                if (r.ok) { Pesca.suoni.sveglia(); Pesca.suoni.abbocca(); racconta(dati.mercato.aiuti[compra].nome); }
                vedi('compra', r.ok ? `${dati.mercato.aiuti[compra].nome}: è nello zaino!` : r.motivo);
                q(`[data-compra=${compra}]`).focus({ preventScroll: true });
            }
        };
        vedi(vista);
        q(`[data-tab=${vista}]`).focus({ preventScroll: true });
    }

    return { apri, get aperto() { return aperto; } };
})();
