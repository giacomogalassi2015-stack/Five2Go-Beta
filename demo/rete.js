'use strict';
/* Stanze fra amici, da telefono a telefono (WebRTC, con PeerJS in peerjs-1.5.5.min.js, caricata solo quando serve).
   Chi crea la stanza è l'Host: ha le regole e lo stato del gioco, gli altri mandano solo le loro mosse.
   Il servizio PeerJS serve a far trovare i telefoni, poi i dati del gioco passano diretti. Niente server di passaggio (TURN), per scelta:
   se due reti non si lasciano collegare, la stanza lo dice e consiglia lo stesso Wi-Fi.
   Quello che arriva da un altro telefono non è fidato: qui si controlla la busta, il contenuto lo controlla chi lo usa. */
const Rete = (() => {
    const LETTERE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LUNGO = 5, PRIMA = 'five2go-stanza-1-'; // l'1 è la versione dei messaggi
    const BATTITO = 2000, PERSI = 4, ATTESA = 15000, PAZIENZA = 60000;
    const OPZIONI = { debug: 0, config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
    const MOTIVI = { libreria: 'Il collegamento non si apre. Controlla la connessione e riprova.', codice: 'Nessuna stanza con questo codice. Controllalo, e chiedi a chi l\'ha creata di tenere aperto il gioco.', rete: 'I due telefoni non riescono a parlarsi. Mettetevi sullo stesso Wi-Fi e riprovate.', piena: 'La stanza è piena.', iniziata: 'La partita è già iniziata.', vecchia: 'Le due versioni del gioco sono diverse: ricaricate la pagina.' };
    const pulisci = (testo) => String(testo).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LUNGO);
    const nuovoCodice = () => Array.from(crypto.getRandomValues(new Uint32Array(LUNGO)), (x) => LETTERE[x % LETTERE.length]).join('');
    const errore = (quale) => Object.assign(Error(MOTIVI[quale]), { quale });

    let caricata = null;
    const libreria = () => (caricata ??= new Promise((si, no) => {
        if (window.Peer) return si();
        const s = Object.assign(document.createElement('script'), { src: 'peerjs-1.5.5.min.js', onload: () => si(), onerror: () => { caricata = null; s.remove(); no(errore('libreria')); } });
        document.head.append(s);
    }));
    /** Un Peer pronto; con `id` prova quel nome. */
    const apriPeer = async (id) => {
        await libreria();
        return new Promise((si, no) => {
            const p = id ? new Peer(id, OPZIONI) : new Peer(OPZIONI), basta = setTimeout(() => { p.destroy(); no(errore('libreria')); }, ATTESA);
            p.once('open', () => { clearTimeout(basta); si(p); });
            p.once('error', (x) => { clearTimeout(basta); p.destroy(); no(x.type === 'unavailable-id' ? Object.assign(x, { quale: 'occupato' }) : errore('libreria')); });
        });
    };
    /** Se il telefono ha perso il servizio che fa trovare gli altri (schermo spento, altra app), ci si ricollega. */
    const riaggancia = (p) => { if (p && !p.destroyed && p.disconnected) try { p.reconnect(); } catch { /* si riprova al prossimo battito */ } };

    /** Parte comune: battito, presenza e ascolto. `ascolta`: { messaggio(m, posto), entra(posto), manca(posto), torna(posto), esce(posto), fine(motivo) }. */
    const base = (peer, codice) => {
        const st = {
            codice, posto: 0, nomi: [], chiusa: false, ascolta: {}, coda: [],
            /** Chi prende in mano la stanza (sala d'attesa, poi il gioco) passa le sue funzioni; quello che è arrivato nel frattempo non si perde. */
            affida(f) { st.ascolta = f; for (const [nome, ...x] of st.coda.splice(0)) st.dici(nome, ...x); },
            dici(nome, ...x) { if (st.chiusa) return; if (st.ascolta[nome]) st.ascolta[nome](...x); else if (nome !== 'fine' && st.coda.length < 60) st.coda.push([nome, ...x]); }
        };
        const visibile = () => { if (!document.hidden) riaggancia(peer); st.presenza(!document.hidden); };
        document.addEventListener('visibilitychange', visibile);
        const ritmo = setInterval(() => { if (!document.hidden) riaggancia(peer); st.batti(); }, BATTITO);
        const lascia = () => st.chiudi();
        addEventListener('pagehide', lascia);
        st.spegni = () => { st.chiusa = true; clearInterval(ritmo); document.removeEventListener('visibilitychange', visibile); removeEventListener('pagehide', lascia); setTimeout(() => peer.destroy(), 300); /* il tempo di salutare */ };
        peer.on('error', (x) => console.warn('stanza:', x.type));
        return st;
    };
    const manda = (c, m) => { if (c?.open) try { c.send(m); return true; } catch (x) { console.warn('stanza:', x); } return false; };
    const busta = (m) => m && typeof m === 'object' && !Array.isArray(m) && typeof m.k === 'string';
    const eNome = (v) => (Array.isArray(v) && v.length === 3 && v.every((x) => Number.isInteger(x) && x >= 0 && x < 100) ? v : [0, 0, 1]);

    /** Crea la stanza. `posti`: quanti si può essere in tutto, Host compreso. */
    const crea = async ({ gioco, posti, nome }) => {
        let peer = null, codice = '';
        for (let i = 0; !peer; i++) { codice = nuovoCodice(); try { peer = await apriPeer(PRIMA + codice); } catch (x) { if (x.quale !== 'occupato' || i > 3) throw x.quale === 'occupato' ? errore('libreria') : x; } }
        const st = base(peer, codice), ospiti = []; // { gettone, c, muto, via, giro } per posto - 1
        Object.assign(st, { host: true, gioco, nomi: [nome], iniziata: false });
        const elenco = () => st.nomi.map((x) => x ?? null);
        const presenti = () => ospiti.filter((o) => o && !o.uscito);
        const esce = (i) => { const o = ospiti[i]; if (!o || o.uscito) return; clearTimeout(o.scade); o.uscito = true; o.c?.close(); if (!st.iniziata) { ospiti[i] = undefined; st.nomi[i + 1] = null; } st.dici('esce', i + 1); st.tutti({ k: '_nomi', nomi: elenco() }); };
        const manca = (i) => { const o = ospiti[i]; if (!o || o.uscito || o.via) return; o.via = true; o.scade = setTimeout(() => esce(i), st.iniziata ? PAZIENZA : 8000); st.dici('manca', i + 1); };
        const torna = (i) => { const o = ospiti[i]; if (!o?.via) return; o.via = false; clearTimeout(o.scade); st.dici('torna', i + 1); };
        peer.on('connection', (c) => {
            let i = -1;
            const mio = () => i >= 0 && ospiti[i]?.c === c;
            c.on('data', (m) => {
                if (!busta(m) || st.chiusa) return;
                if (i < 0) {
                    if (m.k !== '_ciao' || typeof m.gettone !== 'string' || m.gettone.length > 40) return c.close();
                    i = ospiti.findIndex((o) => o && !o.uscito && o.gettone === m.gettone);
                    const nuovo = i < 0;
                    if (nuovo) {
                        const no = st.iniziata ? 'iniziata' : presenti().length >= posti - 1 ? 'piena' : null;
                        if (no) { manda(c, { k: '_no', motivo: no }); setTimeout(() => c.close(), 500); return; }
                        i = Array.from({ length: posti - 1 }, (_, k) => k).find((k) => !ospiti[k] || ospiti[k].uscito);
                        ospiti[i] = { gettone: m.gettone, c, muto: 0, via: false, giro: 0 };
                        st.nomi[i + 1] = eNome(m.nome);
                    } else { const vecchio = ospiti[i].c; ospiti[i].c = c; ospiti[i].muto = 0; if (vecchio !== c) vecchio?.close(); }
                    manda(c, { k: '_benvenuto', gioco, posto: i + 1, nomi: elenco() });
                    st.tutti({ k: '_nomi', nomi: elenco() });
                    if (nuovo) st.dici('entra', i + 1); else torna(i);
                    return;
                }
                if (!mio()) return;
                const o = ospiti[i];
                o.muto = 0;
                if (m.k === '_p') { manda(c, { k: '_q', t: m.t }); if (!m.via) torna(i); }
                else if (m.k === '_q') o.giro = Math.min(1000, Math.max(0, performance.now() - Number(m.t)) || 0);
                else if (m.k === '_via') manca(i);
                else if (m.k === '_qui') torna(i);
                else if (m.k === '_addio') esce(i);
                else if (m.k[0] !== '_') st.dici('messaggio', m, i + 1);
            });
            c.on('close', () => { if (mio()) manca(i); });
            c.on('error', () => { if (mio()) manca(i); });
        });
        Object.assign(st, {
            invia: (m, posto = 1) => manda(ospiti[posto - 1]?.c, m),
            tutti: (m) => ospiti.forEach((o) => o && !o.uscito && manda(o.c, m)),
            presenza: (qui) => st.tutti({ k: qui ? '_qui' : '_via' }),
            batti: () => ospiti.forEach((o, i) => { if (!o || o.uscito) return; manda(o.c, { k: '_p', t: performance.now(), via: document.hidden }); if ((o.muto += 1) > PERSI) manca(i); }),
            /** Andata e ritorno verso un ospite, in secondi. */
            giro: (posto = 1) => (ospiti[posto - 1]?.giro ?? 0) / 1000,
            /** Da qui non entra più nessuno; i posti si stringono. Risponde con quanti si è. */
            inizia() { st.iniziata = true; const veri = presenti(), nomi = veri.map((o) => st.nomi[ospiti.indexOf(o) + 1]); return { posti: veri.map((o) => ospiti.indexOf(o) + 1), nomi: [st.nomi[0], ...nomi] }; },
            chiudi() { if (st.chiusa) return; st.tutti({ k: '_addio' }); st.spegni(); }
        });
        return st;
    };

    /** Entra con il codice. Risponde quando l'Host ha detto di sì. */
    const entra = async (testo, { nome }) => {
        const codice = pulisci(testo);
        if (codice.length !== LUNGO) throw Error(`Il codice è di ${LUNGO} caratteri.`);
        const peer = await apriPeer(), st = base(peer, codice), gettone = Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(36)).join('');
        let c = null, muto = 0, giro = 0, viaDa = 0, lontano = false;
        const finisce = (motivo) => { if (st.chiusa) return; st.dici('fine', motivo); st.spegni(); };
        const manca = () => { if (lontano || st.chiusa) return; lontano = true; viaDa = 0; st.dici('manca', 0); };
        const torna = () => { muto = 0; if (!lontano) return; lontano = false; st.dici('torna', 0); };
        /** Un tentativo di collegamento; vale sia la prima volta sia quando si è persa la linea. */
        const chiama = () => new Promise((si, no) => {
            const k = peer.connect(PRIMA + codice, { reliable: true, serialization: 'json' });
            if (!k) return no(errore('libreria'));
            const lasciaPerdere = (x) => { clearTimeout(basta); peer.off('error', guasto); if (c !== k) k.close(); no(x); };
            const guasto = (x) => { if (x.type === 'peer-unavailable') lasciaPerdere(errore('codice')); };
            const basta = setTimeout(() => lasciaPerdere(errore('rete')), ATTESA);
            peer.on('error', guasto);
            k.on('open', () => manda(k, { k: '_ciao', gettone, nome }));
            k.on('error', () => (c === k ? manca() : lasciaPerdere(errore('rete'))));
            k.on('close', () => { if (c === k) manca(); });
            k.on('data', (m) => {
                if (!busta(m) || st.chiusa) return;
                if (m.k === '_no') return lasciaPerdere(errore(['piena', 'iniziata'].includes(m.motivo) ? m.motivo : 'vecchia'));
                if (m.k === '_benvenuto') { clearTimeout(basta); peer.off('error', guasto); const vecchio = c; c = k; if (vecchio && vecchio !== k) vecchio.close(); Object.assign(st, { gioco: String(m.gioco), posto: Math.min(3, Math.max(1, Number(m.posto) || 1)) }); st.nomi = (Array.isArray(m.nomi) ? m.nomi : []).slice(0, 4).map((x) => x && eNome(x)); torna(); return si(); }
                if (c !== k) return;
                muto = 0;
                if (m.k === '_p') { manda(c, { k: '_q', t: m.t }); if (!m.via) torna(); }
                else if (m.k === '_q') giro = Math.min(1000, Math.max(0, performance.now() - Number(m.t)) || 0);
                else if (m.k === '_via') manca();
                else if (m.k === '_qui') torna();
                else if (m.k === '_nomi') { st.nomi = (Array.isArray(m.nomi) ? m.nomi : []).slice(0, 4).map((x) => x && eNome(x)); st.dici('nomi'); }
                else if (m.k === '_addio') finisce('uscito');
                else if (m.k[0] !== '_') st.dici('messaggio', m, 0);
            });
        });
        let chiamando = false;
        Object.assign(st, {
            host: false,
            invia: (m) => manda(c, m), tutti: (m) => manda(c, m),
            presenza: (qui) => manda(c, { k: qui ? '_qui' : '_via' }),
            giro: () => giro / 1000,
            batti() {
                manda(c, { k: '_p', t: performance.now(), via: document.hidden });
                if (c && (muto += 1) > PERSI) manca();
                if (!lontano || document.hidden) return;
                if ((viaDa += BATTITO) > PAZIENZA) return finisce('perso');
                // La linea è caduta davvero (non è solo l'altro in pausa): si richiama.
                if (!chiamando && (!c?.open || muto > PERSI)) { chiamando = true; chiama().catch((x) => { if (x.quale === 'iniziata') finisce('perso'); }).finally(() => { chiamando = false; }); }
            },
            chiudi() { if (st.chiusa) return; manda(c, { k: '_addio' }); st.spegni(); }
        });
        try { await chiama(); } catch (x) { st.spegni(); throw x; }
        return st;
    };

    return { crea, entra, pulisci, LUNGO };
})();
