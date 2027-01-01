'use strict';
/* Date e caso con seme, per tutto quello che cambia ogni giorno uguale per tutti (obiettivi, pesce del giorno, carte), e il soprannome da usare con gli amici.
   I soprannomi si compongono da due liste: niente testo libero, niente dati personali. */
const Calendario = (() => {
    /** Stessa parola, stessi numeri. */
    const seme = (testo) => {
        let a = 2166136261;
        for (const c of testo) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
        return () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    };
    const mescola = (lista, rnd) => { const v = [...lista]; for (let i = v.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [v[i], v[k]] = [v[k], v[i]]; } return v; };
    /** Oggi in Italia, anche se il telefono è su un altro fuso. */
    const oggiQui = (quando = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(quando);
    const spostata = (data, giorni) => { const d = new Date(`${data}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + giorni); return d.toISOString().slice(0, 10); };
    /** Giorni che mancano a giovedì: 0 se è oggi. */
    const manca = (data) => (4 - new Date(`${data}T12:00:00Z`).getUTCDay() + 7) % 7;

    // Si salvano le posizioni: si aggiunge solo in fondo. La chiave è quella dei vecchi tornei, così chi ha già un soprannome lo tiene.
    const CHIAVE = 'five2go-tornei';
    const PESCI = ['Acciuga', 'Orata', 'Murena', 'Triglia', 'Cernia', 'Salpa', 'Boga', 'Sogliola', 'Ricciola', 'Tracina', 'Mormora', 'Occhiata'];
    const DOTI = ['Veloce', 'Audace', 'Felice', 'Tenace', 'Ribelle', 'Gentile', 'Volante', 'Brillante', 'Gigante', 'Elegante', 'Invincibile', 'Notturna'];
    const mio = () => {
        try { const n = JSON.parse(localStorage.getItem(CHIAVE))?.nome; if (Array.isArray(n) && PESCI[n[0]] && DOTI[n[1]]) return n; } catch { /* se ne fa uno nuovo */ }
        const nome = [Math.floor(Math.random() * PESCI.length), Math.floor(Math.random() * DOTI.length), 1 + Math.floor(Math.random() * 99)];
        try { localStorage.setItem(CHIAVE, JSON.stringify({ nome })); } catch { /* vale solo per ora */ }
        return nome;
    };
    const scritto = ([a, b, n]) => `${PESCI[a] ?? 'Pesce'} ${DOTI[b] ?? 'Misterioso'} ${n}`;
    return { seme, mescola, oggiQui, spostata, manca, nomi: { mio, scritto } };
})();
