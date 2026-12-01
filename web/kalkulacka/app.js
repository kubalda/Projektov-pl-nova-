document.addEventListener('DOMContentLoaded', () => {

    // ─── K-FACTOR (PNE 33 0000-1) ──────────────────────────────────
    const K_FACTOR = {
        rainy: [1.3,1.3,1.4,1.5,1.7,1.8,2.0,2.0,1.8,1.6,1.4,1.3],
        dry:   [1.0,1.0,1.05,1.1,1.2,1.3,1.4,1.4,1.3,1.2,1.1,1.05]
    };
    const MONTHS_CZ = ['Leden','Únor','Březen','Duben','Květen','Červen','Červenec','Srpen','Září','Říjen','Listopad','Prosinec'];

    // ─── MATERIÁL FeZn 30×4 mm ─────────────────────────────────────
    const STRIP_D    = 0.015;   // polovina šířky pásku [m]
    const STRIP_Z1   = 0.6;     // hloubka vnitřního kruhu [m]
    const STRIP_Z2   = 0.8;     // hloubka vnějšího kruhu [m]
    const ETA_DOUBLE = 0.77;
    const ETA_KKK    = 0.68;   // koef. využití tří obvodových zemničů – Tab. 3.5
    const ETA_PN     = 0.96;   // koef. využití dvou pásků mezi sebou – Tab. 3.4.1 PNE 33 0000-4
    const ETA_OP_2   = 0.78;   // koef. využití obvodového zemniče + 2 pásky – Tab. 3.6
    // Tab. 3.6 – η_OP závisí na počtu pásků
    function getEtaOP(nStrip) { return nStrip >= 2 ? 0.78 : 0.85; }
    // Tab. 3.7 – η_OT závisí na počtu tyčí
    function getEtaOT(nRod)   { return nRod >= 8 ? 0.66 : 0.74; }
    const ROD_D      = 0.030;

    // ─── DEFINICE OBRÁZKŮ ZEMNIČŮ ──────────────────────────────────
    // tsGroup: 'sloup' = stožárová + jednosloupová
    //          'nekruhovy' = DTS kiosek + zděná + ÚS
    const EARTHING_IMAGES = [
        {
            file: 'nekruhovy-dvojity.png',
            tsGroup: 'nekruhovy',
            type: 'double_ring',
            label: 'Dvojitý kruhový',
            dims: [
                { id:'a1', label:'a₁ – délka vnitřního obdélníku [m]', placeholder:'Např. 5.5', rectPair:'1' },
                { id:'b1', label:'b₁ – šířka vnitřního obdélníku [m]', placeholder:'Např. 5.5', rectPair:'1' },
                { id:'a2', label:'a₂ – délka vnějšího obdélníku [m]',  placeholder:'Např. 9.5', rectPair:'2' },
                { id:'b2', label:'b₂ – šířka vnějšího obdélníku [m]',  placeholder:'Např. 9.5', rectPair:'2' }
            ]
        },
        {
            file: 'nekruhovy-dvojity-pasek.png',
            tsGroup: 'nekruhovy',
            type: 'double_ring_strip',
            label: 'Dvojitý kruhový + 2× pásek FeZn',
            dims: [
                { id:'a1', label:'a₁ – délka vnitřního obdélníku [m]', placeholder:'Např. 5.5', rectPair:'1' },
                { id:'b1', label:'b₁ – šířka vnitřního obdélníku [m]', placeholder:'Např. 5.5', rectPair:'1' },
                { id:'a2', label:'a₂ – délka vnějšího obdélníku [m]',  placeholder:'Např. 9.5', rectPair:'2' },
                { id:'b2', label:'b₂ – šířka vnějšího obdélníku [m]',  placeholder:'Např. 9.5', rectPair:'2' },
                { id:'Lp', label:'Délka jednoho pásku Lp [m]',            placeholder:'Např. 12.5'  }
            ]
        },

        {
            file: 'sloup-dvojity.png',
            tsGroup: 'sloup',
            type: 'double_ring',
            label: 'Dvojitý kruhový',
            dims: [
                { id:'Dbase', label:'Průměr vnitřního kruhu [m]', placeholder:'Např. 6.0' }
            ]
        },
        {
            file: 'sloup-dvojity-pasek.png',
            tsGroup: 'sloup',
            type: 'single_ring_strip',
            label: 'Dvojitý kruhový + pásek FeZn',
            dims: [
                { id:'Dbase', label:'Průměr vnitřního kruhu [m]', placeholder:'Např. 6.0' },
                { id:'Lp',    label:'Délka pásku Lp [m]',         placeholder:'Např. 10'  }
            ]
        },
        {
            file: 'sloup-dvojity-tyc.png',
            tsGroup: 'sloup',
            type: 'rod_ring',
            label: 'Dvojitý kruhový + tyče',
            dims: [
                { id:'Dbase', label:'Průměr vnitřního kruhu [m]',     placeholder:'Např. 6.0' },
                { id:'nRod',  label:'Počet tyčí SR02 (délka 1,5 m)', placeholder:'Např. 8'   }
            ]
        },
        {
            file: 'sloup-trojity.png',
            tsGroup: 'sloup',
            type: 'triple_ring',
            label: 'Trojitý kruhový',
            dims: [
                { id:'Dbase', label:'Průměr vnitřního kruhu [m]', placeholder:'Např. 6.0' }
            ]
        }
    ];

    // ─── STAV ──────────────────────────────────────────────────────
    let selectedImage = null; // currently selected EARTHING_IMAGES entry

    // ─── DOM REFS ──────────────────────────────────────────────────
    const measureDate = document.getElementById('measure-date');
    const measureRho  = document.getElementById('measure-rho');
    const tsTyp       = document.getElementById('ts-typ');
    const picker      = document.getElementById('image-picker');
    const dimInputs   = document.getElementById('dim-inputs');
    const calcBtn     = document.getElementById('calc-btn');

    measureDate.value = new Date().toISOString().split('T')[0];

    // ─── LIVE K/ρE PREVIEW ─────────────────────────────────────────
    [measureDate, measureRho].forEach(el => el.addEventListener('input', updateLive));
    document.getElementsByName('weather').forEach(r => r.addEventListener('change', updateLive));

    function getWeather() {
        for (let r of document.getElementsByName('weather')) if (r.checked) return r.value;
        return 'dry';
    }
    function getKAndMonth() {
        const d = new Date(measureDate.value);
        const month = isNaN(d.getMonth()) ? 5 : d.getMonth();
        return { k: K_FACTOR[getWeather()][month], month };
    }
    function updateLive() {
        const { k, month } = getKAndMonth();
        document.getElementById('out-k').textContent = k.toFixed(2) + ' (' + MONTHS_CZ[month] + ')';
        const rM = parseFloat(measureRho.value);
        document.getElementById('out-rho').textContent = (!isNaN(rM) && rM > 0) ? (rM * k).toFixed(2) + ' Ω·m' : '– Ω·m';
    }
    updateLive();

    // ─── IMAGE PICKER – populate & re-populate when TS type changes ─
    function getTsGroup(val) {
        return (val === 'DTS_stoz' || val === 'DTS_jednosloup' || val === 'US_stoz' || val === 'US_jednosloup') ? 'sloup' : 'nekruhovy';
    }

    function buildPicker() {
        picker.innerHTML = '';
        selectedImage = null;
        dimInputs.innerHTML = '';
        dimInputs.classList.add('hidden');

        const group = getTsGroup(tsTyp.value);
        const relevant = EARTHING_IMAGES.filter(e => e.tsGroup === group);

        relevant.forEach(entry => {
            const card = document.createElement('div');
            card.className = 'picker-card';
            card.innerHTML = `<img src="images/${entry.file}" alt="${entry.label}"><span>${entry.label}</span>`;
            card.addEventListener('click', () => selectEntry(entry, card));
            picker.appendChild(card);
        });
    }

    function selectEntry(entry, card) {
        // Deselect all
        picker.querySelectorAll('.picker-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedImage = entry;

        // Build dimension inputs
        // Group rect pairs for nekruhovy group with note
        const isNekruhovy = entry.tsGroup === 'nekruhovy';
        let dimHTML = `<h3>📐 Rozměry zemniče — ${entry.label}</h3>`;

        if (isNekruhovy) {
            // Render rect pairs grouped with note, then remaining dims
            const pairs = ['1', '2'];
            pairs.forEach(pairId => {
                const pairDims = entry.dims.filter(d => d.rectPair === pairId);
                if (!pairDims.length) return;
                const label = pairId === '1' ? 'Vnitřní ekvipotenciální obdélník' : 'Vnější ekvipotenciální obdélník';
                dimHTML += `<div class="rect-pair-group">
                    <p class="rect-pair-note">📏 <strong>${label}</strong> — zadej rozměry obdélníku (a × b), ze kterých bude vypočten náhradní průměr D = √(4·a·b/π)</p>
                    <div class="dim-row">`;
                pairDims.forEach(d => {
                    dimHTML += `<div class="fg"><label>${d.label}</label><input id="dim-${d.id}" type="number" step="0.1" placeholder="${d.placeholder}"></div>`;
                });
                dimHTML += `</div></div>`;
            });
            // Remaining dims (Lp, nRod, etc.)
            const extra = entry.dims.filter(d => !d.rectPair);
            if (extra.length) {
                dimHTML += `<div class="dim-row">`;
                extra.forEach(d => {
                    dimHTML += `<div class="fg"><label>${d.label}</label><input id="dim-${d.id}" type="number" step="0.1" placeholder="${d.placeholder}"></div>`;
                });
                dimHTML += `</div>`;
            }
        } else {
            dimHTML += `<div class="dim-row" id="dim-row">`;
            entry.dims.forEach(d => {
                dimHTML += `<div class="fg"><label>${d.label}</label><input id="dim-${d.id}" type="number" step="0.1" placeholder="${d.placeholder}"></div>`;
            });
            dimHTML += `</div>`;
        }

        // US-specific inputs for Re calculation
        const isUS = (tsTyp.value === 'US_jednosloup' || tsTyp.value === 'US_stoz');
        let usHTML = '';
        if (isUS) {
            usHTML = `<div class="dim-inputs" style="margin-top:0.8rem; border-color: rgba(255,165,0,0.4); background: rgba(255,165,0,0.05);">
                <h3 style="color:#e65100;">⚡ Parametry pro výpočet R<sub>E</sub> (dle PNE 33 0000-1)</h3>
                <div class="fg" style="margin-bottom:0.8rem;">
                    <label>Předpokládané dovolené dotykové napětí U<sub>vTp</sub></label>
                    <div class="radio-group">
                        <label class="radio-btn"><input type="radio" name="uvtp" value="75" checked>
                            <span title="Kde je logický předpoklad pohybu bosých osob: bazény, domácí zahrady, zemědělské podniky...">🏊 75 V &nbsp;<small style="font-weight:400;opacity:0.8">(bosé osoby)</small></span></label>
                        <label class="radio-btn"><input type="radio" name="uvtp" value="150">
                            <span title="Ostatní případy: prostory vnitřní i venkovní mimo distribuční transformovny">🏗️ 150 V &nbsp;<small style="font-weight:400;opacity:0.8">(ostatní)</small></span></label>
                    </div>
                    <p style="font-size:0.75rem;color:var(--muted);margin-top:0.4rem;">
                        <strong>75 V</strong> — možný pohyb bosých osob (bazény, zahrady, zemědělství) &nbsp;·&nbsp;
                        <strong>150 V</strong> — prostory vn/vvn/zvn mimo distribuční transformovny
                    </p>
                </div>

            </div>`;
        }
        dimInputs.innerHTML = dimHTML + usHTML;
        dimInputs.classList.remove('hidden');
    }

    tsTyp.addEventListener('change', buildPicker);
    buildPicker(); // initial

    // ─── VZORCE ────────────────────────────────────────────────────
    const fmt = (n, dec = 2) => {
        const f = Math.pow(10, dec);
        return (Math.round((+n + Number.EPSILON) * f) / f).toFixed(dec).replace('.', ',');
    };
    const pi2 = Math.PI * Math.PI;

    function calcRing(rho, D, z, d)      { return (rho/(2*pi2*D))*(Math.log((8*D)/d)+Math.log((Math.PI*D)/(2*z))); }
    function calcStrip(rho, L, z, d)     { return (rho/(2*Math.PI*L))*(Math.log((2*L)/d)+Math.log(L/(2*z))); }
    function calcRod(rho, L, d)          { return (rho/(2*Math.PI*L))*Math.log((4*L)/d); }
    function parAlel(R1, R2, eta)        { return (R1*R2)/(R1+R2)/eta; }

    // ─── VÝPOČET S ZADANÝMI ROZMĚRY ───────────────────────────────
    function calculate(rho, entry, dims) {
        const type = entry.type;
        // Pro nekruhová DTS: a1,b1 → D1 a a2,b2 → D2 jsou již odvozeny v click handleru
        const a1 = dims.a1, b1 = dims.b1, a2 = dims.a2, b2 = dims.b2;

        if (type === 'double_ring') {
            const D1 = dims.D1, D2 = dims.D2;
            const Rk1 = calcRing(rho, D1, STRIP_Z1, STRIP_D);
            const Rk2 = calcRing(rho, D2, STRIP_Z2, STRIP_D);
            const Rkk = parAlel(Rk1, Rk2, ETA_DOUBLE);
            return { type, D1, D2, a1, b1, a2, b2, Rk1, Rk2, Rkk, R: Rkk };
        }
        if (type === 'single_ring_strip') {
            // Sloupové DTS – JEDEN pásek, η_OP = 0,85 dle Tab. 3.6
            const D1 = dims.D1, D2 = dims.D2, Lp = dims.Lp;
            const Rk1  = calcRing(rho, D1, STRIP_Z1, STRIP_D);
            const Rk2  = calcRing(rho, D2, STRIP_Z2, STRIP_D);
            const Rkk  = parAlel(Rk1, Rk2, ETA_DOUBLE);   // R_oo
            const Rp1  = calcStrip(rho, Lp, STRIP_Z1, STRIP_D);  // jeden pásek (3-3)
            const etaOP = getEtaOP(1);  // 0,85 pro 1 pásek
            const Rcomb = parAlel(Rkk, Rp1, etaOP);  // R_OP = R_oo·R_p1/(R_oo+R_p1) · 1/η_OP
            return { type, D1, D2, Rk1, Rk2, Rkk, Lp, Rp1, etaOP, Rcomb, R: Rcomb };
        }
        if (type === 'double_ring_strip') {
            const D1 = dims.D1, D2 = dims.D2, Lp = dims.Lp;
            const Rk1 = calcRing(rho, D1, STRIP_Z1, STRIP_D);
            const Rk2 = calcRing(rho, D2, STRIP_Z2, STRIP_D);
            const Rkk = parAlel(Rk1, Rk2, ETA_DOUBLE);   // R_oo
            const Rp1 = calcStrip(rho, Lp, STRIP_Z1, STRIP_D);  // jeden pásek, vzorec (3-3)
            const Rp2 = Rp1 / 2 / ETA_PN;                // dva pásky: R_p1/n · 1/η_pn
            const Rcomb = parAlel(Rkk, Rp2, ETA_OP_2);  // R_OP = R_oo·R_p2/(R_oo+R_p2) · 1/η_OP
            return { type, D1, D2, a1, b1, a2, b2, Rk1, Rk2, Rkk, Lp, Rp1, Rp2, Rcomb, R: Rcomb };
        }
        if (type === 'rod_ring') {
            const D1 = dims.D1, D2 = dims.D2, Lrod = dims.Lrod, nRod = dims.nRod;
            const etaOT = nRod > 1 ? getEtaOT(nRod) : 1.0;
            const etaTN = nRod > 1 ? (entry.tsGroup === 'sloup' ? 0.72 : 0.7) : 1.0; // η_tn: sloup=0,72 / nekruhový=0,70 (vzorec 3-11)
            const Rk1 = calcRing(rho, D1, STRIP_Z1, STRIP_D);
            const Rk2 = calcRing(rho, D2, STRIP_Z2, STRIP_D);
            const Rkk = parAlel(Rk1, Rk2, ETA_DOUBLE);
            const RtSingle = calcRod(rho, Lrod, ROD_D);
            const Rtn = nRod > 1 ? RtSingle / (nRod * etaTN) : RtSingle;
            const Rcomb = parAlel(Rkk, Rtn, etaOT);
            return { type, D1, D2, a1, b1, a2, b2, Rk1, Rk2, Kkk: Rkk, Rkk, Lrod, nRod, RtSingle, Rt: Rtn, Rcomb, etaOT, etaTN, R: Rcomb };
        }
        if (type === 'triple_ring') {
            const D1 = dims.D1, D2 = dims.D2, D3 = dims.D3;
            const Rk1 = calcRing(rho, D1, STRIP_Z1, STRIP_D);
            const Rk2 = calcRing(rho, D2, STRIP_Z2, STRIP_D);
            const Rk3 = calcRing(rho, D3, STRIP_Z2 + 0.2, STRIP_D);
            const Rkk12 = parAlel(Rk1, Rk2, ETA_DOUBLE);
            const Rkk   = parAlel(Rkk12, Rk3, ETA_KKK); // η_KKK = 0,68 dle Tab. 3.5
            return { type, D1, D2, D3, Rk1, Rk2, Rk3, Rkk12, Rkk, R: Rkk };
        }
        return null;
    }

    // ─── GENERÁTOR TEXTU VÝPOČTU ───────────────────────────────────
    function generateCalcHTML(rho, rhoMeas, k, res, limit, usParams) {
        const F = (n, d=2) => fmt(n, d);
        // T() formatter pro LaTeX (čárka v závorce aby nedělala mezeru, např. 0{,}015)
        const T = (n, d=2) => F(n, d).replace(/,/g, '{,}');

        // Helper pro vygenerování KaTeX HTML z \begin{aligned} makra
        const tex = (latexString) => {
            try {
                return katex.renderToString(latexString, { 
                    displayMode: true, 
                    throwOnError: false 
                });
            } catch (e) {
                return `<div style="color:red">Chyba vzorce: ${e.message}</div>`;
            }
        };

        const ORDINAL = { 'a': 'prvního', 'b': 'druhého', 'c': 'třetího' };
        // sec_ring: extra params a, b (optional) for nekruhovy D derivation display
        const sec_ring = (label, letter, D, z, Rk, aDim, bDim) => {
            const rLabel = label; // k1, k2, k3
            const eq = `
                \\begin{aligned}
                R_{${label}} &= \\frac{\\rho_E}{2\\pi^2 D} \\left( \\ln\\frac{8D}{d} + \\ln\\frac{\\pi D}{2z} \\right) \\\\[1ex]
                &= \\frac{${T(rho)}}{2\\pi^2 \\cdot ${T(D)}} \\left( \\ln\\frac{8 \\cdot ${T(D)}}{0{,}015} + \\ln\\frac{\\pi \\cdot ${T(D)}}{2 \\cdot ${T(z)}} \\right) \\\\[1ex]
                &= \\mathbf{${T(Rk)}\\,\\Omega}
                \\end{aligned}`;
            // If a and b are provided, prepend D derivation formula
            let derivHTML = '';
            if (aDim !== undefined && bDim !== undefined) {
                const eqD = `
                    \\begin{aligned}
                    D_{${rLabel.replace('k','')}} &= \\sqrt{\\frac{4 \\cdot a \\cdot b}{\\pi}} = \\sqrt{\\frac{4 \\cdot ${T(aDim)} \\cdot ${T(bDim)}}{\\pi}} = \\mathbf{${T(D)}\\,\\text{m}}
                    \\end{aligned}`;
                derivHTML = `<div class="formula-block" style="padding: 0.2rem 1rem; background: rgba(0,0,0,0.03); margin-bottom: 6px;">${tex(eqD)}</div>
                <p style="font-size:0.82em; color:#666; margin: 2px 0 10px;">a = ${F(aDim)} m &nbsp;·&nbsp; b = ${F(bDim)} m — rozměry ekvipotenciálního obdélníku</p>`;
            }
            return `<div class="calc-section"><h4>${letter}) zemní odpor ${ORDINAL[letter] || ''} kruhového zemniče (${rLabel}) – dle vztahu (3-4)</h4>
            ${derivHTML}<div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq)}</div>
            <p>D = <strong>${F(D)} m</strong> &nbsp;&nbsp; d = 0,015 m &nbsp;&nbsp; z = ${F(z)} m</p></div>`;
        };

        let sec = '';

        if (res.type === 'double_ring') {
            const eq_d = `
                \\begin{aligned}
                R_{kk} &= \\frac{R_{k1} \\cdot R_{k2}}{R_{k1} + R_{k2}} \\cdot \\frac{1}{\\eta_{oo}} \\\\[1ex]
                &= \\frac{${T(res.Rk1)} \\cdot ${T(res.Rk2)}}{${T(res.Rk1)} + ${T(res.Rk2)}} \\cdot \\frac{1}{${T(ETA_DOUBLE)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rkk)}\\,\\Omega}
                \\end{aligned}`;
            sec = sec_ring('k1','a', res.D1, STRIP_Z1, res.Rk1, res.a1, res.b1)
                + sec_ring('k2','b', res.D2, STRIP_Z2, res.Rk2, res.a2, res.b2)
                + `<div class="calc-section"><h4>c) zemní odpor dvojitého obvodového zemniče – dle vztahu (3-12)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_d)}</div>
                <p class="legend-note">η<sub>oo</sub> – koef. využití dvou obvodových zemničů, který má podle tabulky 3.5 hodnotu 0,77</p></div>`;

        } else if (res.type === 'single_ring_strip') {
            // Sloupové DTS: c) R_oo, d) R_p1 (jeden pásek), e) R_OP
            const eq_c = `
                \\begin{aligned}
                R_{oo} &= \\frac{R_{k1} \\cdot R_{k2}}{R_{k1} + R_{k2}} \\cdot \\frac{1}{\\eta_{oo}} \\\\[1ex]
                &= \\frac{${T(res.Rk1)} \\cdot ${T(res.Rk2)}}{${T(res.Rk1)} + ${T(res.Rk2)}} \\cdot \\frac{1}{${T(ETA_DOUBLE)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rkk)}\\,\\Omega}
                \\end{aligned}`;
            const eq_p1 = `
                \\begin{aligned}
                R_{p1} &= \\frac{\\rho_E}{2\\pi L} \\left( \\ln\\frac{2L}{d} + \\ln\\frac{L}{2z} \\right) \\\\[1ex]
                &= \\frac{${T(rho)}}{2\\pi \\cdot ${T(res.Lp)}} \\left( \\ln\\frac{2 \\cdot ${T(res.Lp)}}{0{,}015} + \\ln\\frac{${T(res.Lp)}}{2 \\cdot ${T(STRIP_Z1)}} \\right) \\\\[1ex]
                &= \\mathbf{${T(res.Rp1)}\\,\\Omega}
                \\end{aligned}`;
            const eq_op = `
                \\begin{aligned}
                R_{OP} &= \\frac{R_{oo} \\cdot R_{p1}}{R_{oo} + R_{p1}} \\cdot \\frac{1}{\\eta_{OP}} \\\\[1ex]
                &= \\frac{${T(res.Rkk)} \\cdot ${T(res.Rp1)}}{${T(res.Rkk)} + ${T(res.Rp1)}} \\cdot \\frac{1}{${T(res.etaOP)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rcomb)}\\,\\Omega}
                \\end{aligned}`;
            sec = sec_ring('k1','a', res.D1, STRIP_Z1, res.Rk1)
                + sec_ring('k2','b', res.D2, STRIP_Z2, res.Rk2)
                + `<div class="calc-section"><h4>c) zemní odpor dvojitého obvodového zemniče (R<sub>oo</sub>) – dle vztahu (3-12)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_c)}</div>
                <p class="legend-note">η<sub>oo</sub> – koef. využití dvou obvodových zemničů, který má podle tabulky 3.5 hodnotu 0,77</p></div>`
                + `<div class="calc-section"><h4>d) zemní odpor páskového zemniče FeZn (R<sub>p1</sub>) – dle vztahu (3-3)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_p1)}</div>
                <p>L = <strong>${F(res.Lp)} m</strong> &nbsp;&nbsp; d = 0,015 m &nbsp;&nbsp; z = ${F(STRIP_Z1)} m</p></div>`
                + `<div class="calc-section"><h4>e) výsledný zemní odpor – kombinace obvodového zemniče a pásku (R<sub>OP</sub>) – dle odstavce 3.4.5</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_op)}</div>
                <p class="legend-note">η<sub>OP</sub> = ${F(res.etaOP)} – koef. využití obvodového zemniče a jednoho vývěhového pásku dle tabulky 3.6 PNE 33 0000-4</p></div>`;

        } else if (res.type === 'double_ring_strip') {
            // c) R_oo – dvojitý obvodový zemnic
            const eq_c = `
                \\begin{aligned}
                R_{oo} &= \\frac{R_{k1} \\cdot R_{k2}}{R_{k1} + R_{k2}} \\cdot \\frac{1}{\\eta_{oo}} \\\\[1ex]
                &= \\frac{${T(res.Rk1)} \\cdot ${T(res.Rk2)}}{${T(res.Rk1)} + ${T(res.Rk2)}} \\cdot \\frac{1}{${T(ETA_DOUBLE)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rkk)}\\,\\Omega}
                \\end{aligned}`;
            // d) R_p1 – jeden pásek, vzorec (3-3)
            const eq_p1 = `
                \\begin{aligned}
                R_{p1} &= \\frac{\\rho_E}{2\\pi L} \\left( \\ln\\frac{2L}{d} + \\ln\\frac{L}{2z} \\right) \\\\[1ex]
                &= \\frac{${T(rho)}}{2\\pi \\cdot ${T(res.Lp)}} \\left( \\ln\\frac{2 \\cdot ${T(res.Lp)}}{0{,}015} + \\ln\\frac{${T(res.Lp)}}{2 \\cdot ${T(STRIP_Z1)}} \\right) \\\\[1ex]
                &= \\mathbf{${T(res.Rp1)}\\,\\Omega}
                \\end{aligned}`;
            // e) R_p2 – dva pásky: R_p1/n · 1/η_pn, dle odstavce 3.4.1
            const eq_p2 = `
                \\begin{aligned}
                R_{p2} &= \\frac{R_{p1}}{n} \\cdot \\frac{1}{\\eta_{pn}} = \\frac{${T(res.Rp1)}}{2} \\cdot \\frac{1}{${T(ETA_PN)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rp2)}\\,\\Omega}
                \\end{aligned}`;
            // f) R_OP – výsledná kombinace, dle odstavce 3.4.5
            const eq_op = `
                \\begin{aligned}
                R_{OP} &= \\frac{R_{oo} \\cdot R_{p2}}{R_{oo} + R_{p2}} \\cdot \\frac{1}{\\eta_{OP}} \\\\[1ex]
                &= \\frac{${T(res.Rkk)} \\cdot ${T(res.Rp2)}}{${T(res.Rkk)} + ${T(res.Rp2)}} \\cdot \\frac{1}{${T(ETA_OP_2)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rcomb)}\\,\\Omega}
                \\end{aligned}`;

            sec = sec_ring('k1','a', res.D1, STRIP_Z1, res.Rk1, res.a1, res.b1)
                + sec_ring('k2','b', res.D2, STRIP_Z2, res.Rk2, res.a2, res.b2)
                + `<div class="calc-section"><h4>c) zemní odpor dvojitého obvodového zemniče (R<sub>oo</sub>) – dle vztahu (3-12)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_c)}</div>
                <p class="legend-note">η<sub>oo</sub> – koef. využití dvou obvodových zemničů, který má podle tabulky 3.5 hodnotu 0,77</p></div>`
                + `<div class="calc-section"><h4>d) zemní odpor jednoho páskového zemniče FeZn (R<sub>p1</sub>) – dle vztahu (3-3)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_p1)}</div>
                <p>L = <strong>${F(res.Lp)} m</strong> &nbsp;&nbsp; d = 0,015 m &nbsp;&nbsp; z = ${F(STRIP_Z1)} m</p></div>`
                + `<div class="calc-section"><h4>e) zemní odpor dvou páskových zemničů (R<sub>p2</sub>) – dle odstavce 3.4.1</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_p2)}</div>
                <p class="legend-note">η<sub>pn</sub> = 0,96 – koef. využití dvou pásků mezi sebou (n = 2 pásky)</p></div>`
                + `<div class="calc-section"><h4>f) výsledný zemní odpor – kombinace obvodového zemniče a 2 pásků (R<sub>OP</sub>) – dle odstavce 3.4.5</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_op)}</div>
                <p class="legend-note">η<sub>OP</sub> = 0,78 – koef. využití obvodového zemniče a dvou výběhových pásků dle tabulky 3.6 PNE 33 0000-4</p></div>`;

        } else if (res.type === 'rod_ring') {
            const eq_c = `
                \\begin{aligned}
                R_{kk} &= \\frac{R_{k1} \\cdot R_{k2}}{R_{k1} + R_{k2}} \\cdot \\frac{1}{\\eta_{oo}} \\\\[1ex]
                &= \\frac{${T(res.Rk1)} \\cdot ${T(res.Rk2)}}{${T(res.Rk1)} + ${T(res.Rk2)}} \\cdot \\frac{1}{${T(ETA_DOUBLE)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rkk)}\\,\\Omega}
                \\end{aligned}`;
            const eq_t1 = `
                \\begin{aligned}
                R_{t1} &= \\frac{\\rho_E}{2\\pi L} \\ln\\frac{4L}{d} \\\\[1ex]
                &= \\frac{${T(rho)}}{2\\pi \\cdot ${T(res.Lrod)}} \\ln\\frac{4 \\cdot ${T(res.Lrod)}}{0{,}030} \\\\[1ex]
                &= \\mathbf{${T(res.RtSingle)}\\,\\Omega}
                \\end{aligned}`;
            const eq_t_n = res.nRod > 1 ? `
                \\begin{aligned}
                R_{t${res.nRod}} &= \\frac{R_{t1}}{n \\cdot \\eta_{tn}} \\\\[1ex]
                &= \\frac{${T(res.RtSingle)}}{${res.nRod} \\cdot ${T(res.etaTN)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rt)}\\,\\Omega}
                \\end{aligned}` : '';
            const eq_e = `
                \\begin{aligned}
                R_{OT} &= \\frac{R_{kk} \\cdot R_{t${res.nRod}}}{R_{kk} + R_{t${res.nRod}}} \\cdot \\frac{1}{\\eta_{OT}} \\\\[1ex]
                &= \\frac{${T(res.Rkk)} \\cdot ${T(res.Rt)}}{${T(res.Rkk)} + ${T(res.Rt)}} \\cdot \\frac{1}{${T(res.etaOT)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rcomb)}\\,\\Omega}
                \\end{aligned}`;

            sec = sec_ring('k1','a', res.D1, STRIP_Z1, res.Rk1, res.a1, res.b1)
                + sec_ring('k2','b', res.D2, STRIP_Z2, res.Rk2, res.a2, res.b2)
                + `<div class="calc-section"><h4>c) zemní odpor dvojitého obvodového zemniče – dle vztahu (3-12)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_c)}</div>
                <p class="legend-note">η<sub>oo</sub> – koef. využití dvou obvodových zemničů, který má podle tabulky 3.5 hodnotu 0,77</p></div>`
                + `<div class="calc-section"><h4>d) zemní odpor tyčového zemniče SR02 – dle vztahu (3-2) a (3-11)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_t1)}</div>
                <p>L = <strong>${F(res.Lrod)} m</strong> &nbsp;&nbsp; d = 0,030 m (tyč ZPT Ø30 mm)</p>
                ${res.nRod > 1 ? `<div class="formula-block" style="padding: 0.2rem 1rem; margin-top: 10px;">${tex(eq_t_n)}</div><p class="legend-note">η<sub>tn</sub> = ${F(res.etaTN)} – koef. využití skupiny tyčí</p>` : ''}</div>`
                + `<div class="calc-section"><h4>e) výsledný zemní odpor – kombinace obvodového zemniče a tyčí – dle vztahu (3-15)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_e)}</div>
                <p class="legend-note">η<sub>OT</sub> – koef. využití obvodového zemniče a tyčových zemničů dle tabulky 3.7 PNE 33 0000-4: ${res.nRod >= 8 ? '8–10 tyčí → 0,66' : '4 tyče → 0,74'}</p></div>`;

        } else if (res.type === 'triple_ring') {
            const eq_d = `
                \\begin{aligned}
                R_{kk} &= \\frac{R_{k1} \\cdot R_{k2}}{R_{k1} + R_{k2}} \\cdot \\frac{1}{\\eta_{oo}} \\\\[1ex]
                &= \\frac{${T(res.Rk1)} \\cdot ${T(res.Rk2)}}{${T(res.Rk1)} + ${T(res.Rk2)}} \\cdot \\frac{1}{${T(ETA_DOUBLE)}} \\\\[1ex]
                &= \\mathbf{${T(res.Rkk12)}\\,\\Omega}
                \\end{aligned}`;
            const eq_e = `
                \\begin{aligned}
                R_{kkk} &= \\frac{R_{kk} \\cdot R_{k3}}{R_{kk} + R_{k3}} \\cdot \\frac{1}{\\eta_{KKK}} \\\\[1ex]
                &= \\frac{${T(res.Rkk12)} \\cdot ${T(res.Rk3)}}{${T(res.Rkk12)} + ${T(res.Rk3)}} \\cdot \\frac{1}{0{,}68} \\\\[1ex]
                &= \\mathbf{${T(res.Rkk)}\\,\\Omega}
                \\end{aligned}`;

            sec = sec_ring('k1','a', res.D1, STRIP_Z1, res.Rk1)
                + sec_ring('k2','b', res.D2, STRIP_Z2, res.Rk2)
                + sec_ring('k3','c', res.D3, STRIP_Z2+0.2, res.Rk3)
                + `<div class="calc-section"><h4>d) zemní odpor kombinace 1. a 2. kruhu – dle vztahu (3-12)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_d)}</div>
                <p class="legend-note">η<sub>oo</sub> – koef. využití dvou obvodových zemničů, který má podle tabulky 3.5 hodnotu 0,77</p></div>`
                + `<div class="calc-section"><h4>e) zemní odpor trojitého obvodového zemniče – dle vztahu (3-13)</h4>
                <div class="formula-block" style="padding: 0.2rem 1rem;">${tex(eq_e)}</div>
                <p class="legend-note">η<sub>KKK</sub> – koef. využití tří kruhových zemničů, který má podle odstavce 3.4.4 hodnotu 0,68</p></div>`;
        }

        const ok = res.R <= limit;
        return `
        <div class="calc-section calc-intro" style="width: 100%;">
            <p>– Naměřená rezistivita půdy: &nbsp;<strong>ρ<sub>z</sub> = ${F(rhoMeas,1)} Ω m</strong></p>
            <p>– Konstanta <strong>k</strong> dle PNE 33 0000-1: &nbsp;<strong>${F(k,2)}</strong></p>
            <p>– Výsledná rezistivita půdy: &nbsp;<strong>ρ<sub>E</sub> = ${F(rhoMeas,1)} × ${F(k,2)} = ${F(rho,2)} Ω m</strong></p>
        </div>
        <div class="calc-results-grid">
            ${sec}
        </div>
        <div class="final-result-box ${ok?'ok':'fail'}">
            ${ok?'✅':'❌'} R = ${F(res.R)} Ω — uzemnění ${ok?'VYHOVUJE':'NEVYHOVUJE'}
        </div>
        ${usParams ? (() => {
            const reOk = res.R <= usParams.Re_max;
            const eq_re = `\\begin{aligned}
                R_E &\\leq k \\cdot \\frac{U_{vTp}}{I_{REs}} \\\\[1ex]
                R_E &\\leq ${T(usParams.k_Re,1)} \\cdot \\frac{${usParams.uvtp}}{${T(usParams.ires)}} \\\\[1ex]
                R_E &\\leq \\mathbf{${T(usParams.Re_max)}\\,\\Omega}
                \\end{aligned}`;
            return `<div class="calc-section" style="width:100%;margin-top:1rem;border:2px solid #e65100;border-radius:6px;padding:0.8rem 1rem;">
                <h4 style="color:#e65100;">⚡ Požadavek na zemní odpor R<sub>E</sub> – dle PNE 33 0000-1 čl. 3.4.1.2</h4>
                <div class="formula-block">${tex(eq_re)}</div>
                <p class="legend-note">k = ${F(usParams.k_Re,1)} &nbsp;·&nbsp; U<sub>vTp</sub> = ${usParams.uvtp} V &nbsp;·&nbsp; I<sub>REs</sub> = ${F(usParams.ires)} A</p>
                <p class="legend-note" style="margin-top:4px;">k – součinitel dle tvaru zemniče (PNE 33 0000-1): dva ekvipotenciální kruhy → k = 5; tři ekvipotenciální kruhy → k = 7,5</p>
                <div class="final-result-box ${reOk ? 'ok' : 'fail'}" style="margin-top:0.8rem;">
                    ${reOk ? '✅' : '❌'} R<sub>E</sub> = ${F(res.R)} Ω ${reOk ? '≤' : '>'} R<sub>E,max</sub> = ${F(usParams.Re_max)} Ω — podmínka ${reOk ? 'SPLNĚNA' : 'NESPLNĚNA'}
                </div>
            </div>`;
        })() : ''}
        `;
    }

    // ─── ZOBRAZENÍ SCHÉMATU – dynamické SVG dle zadaných rozměrů ─────
    function showSchema(entry, dims, res) {
        const col = document.querySelector('.schema-col');
        document.getElementById('schema-title').textContent = 'Schéma uzemnění – ' + tsTyp.options[tsTyp.selectedIndex].text;
        col.querySelectorAll('.schema-img, .schema-svg-wrap').forEach(el => el.remove());
        const svgStr = entry.tsGroup === 'sloup'
            ? drawSloupSVG(entry, dims, res, tsTyp.value)
            : drawNekruhovySVG(entry, dims, res);
        const wrap = document.createElement('div');
        wrap.className = 'schema-svg-wrap';
        wrap.innerHTML = svgStr;
        // Insert before trench-info
        const trenchEl = document.getElementById('trench-info');
        if (trenchEl) col.insertBefore(wrap, trenchEl);
        else col.appendChild(wrap);
    }

    // ─── VÝPOČET DÉLKY VÝKOPŮ A OBNOVY VEGETACE ────────────────────
    function showTrenchInfo(entry, dims, res) {
        const el = document.getElementById('trench-info');
        if (!el) return;

        const F = (n, d=2) => (Math.round(n * 10**d) / 10**d).toFixed(d).replace('.', ',');
        const w = 0.35; // šířka výkopu [m]
        const rows = []; // { label, L, z, perimeter }

        if (entry.tsGroup === 'sloup') {
            // Sloupové DTS – kruhy, délka výkopu = π × D
            const D1 = res.D1;
            const D2 = res.D2;
            const D3 = res.D3;
            rows.push({ label: 'Výkop (1) – vnitřní kruh',  L: Math.PI * D1, z: STRIP_Z1 });
            rows.push({ label: 'Výkop (2) – vnější kruh',   L: Math.PI * D2, z: STRIP_Z2 });
            if (D3) rows.push({ label: 'Výkop (3) – třetí kruh', L: Math.PI * D3, z: STRIP_Z2 + 0.2 });
        } else {
            // Nekruhový typ (kiosek) – obdélníkový obvod = 2×(a+b)
            if (dims.a1 && dims.b1) rows.push({ label: 'Výkop (1) – vnitřní obdélník', L: 2*(dims.a1 + dims.b1), z: STRIP_Z1 });
            if (dims.a2 && dims.b2) rows.push({ label: 'Výkop (2) – vnější obdélník',  L: 2*(dims.a2 + dims.b2), z: STRIP_Z2 });
        }

        // Pásky – přidání délky výkopu pro pásek(y)
        if (dims.Lp) {
            const nPasku = (entry.type === 'double_ring_strip') ? 2 : 1;
            rows.push({ label: `Výkop pásek (${nPasku}×)`, L: dims.Lp * nPasku, z: STRIP_Z1 });
        }

        const totalL = rows.reduce((s, r) => s + r.L, 0);

        // Obnova vegetační plochy:
        // Nad výkopem   = délka × šířka výkopu (0,35 m)
        // Mimo výkop    = délka × (hloubka_výkopu + šířka_výkopu + 0,60 m)  [shoz zeminy]
        const nadVykopem = rows.reduce((s, r) => s + r.L * w, 0);
        const mimoVykop  = rows.reduce((s, r) => s + r.L * (r.z + w + 0.6), 0);
        const celkem     = nadVykopem + mimoVykop;

        const rowsHTML = rows.map(r => `
            <tr>
                <td>${r.label}</td>
                <td class="trench-num">${F(r.L)} m</td>
                <td class="trench-center">${r.z <= STRIP_Z1 ? '35×60 cm' : r.z <= STRIP_Z2 ? '35×80 cm' : '35×100 cm'}</td>
            </tr>`).join('');
        // Seskupení výkopů podle hloubky z
        const groups = {};
        rows.forEach(r => {
            if (!groups[r.z]) groups[r.z] = 0;
            groups[r.z] += r.L;
        });

        const vegRowsHTML = Object.entries(groups).map(([zStr, L]) => {
            const z = parseFloat(zStr);
            const nad = L * w;
            const mimo = L * (z + w + 0.6);
            const prurez = z <= STRIP_Z1 ? '35×60 cm' : z <= STRIP_Z2 ? '35×80 cm' : '35×100 cm';
            
            return `
            <tr>
                <td colspan="3" style="font-weight:600; padding-top:0.8rem; border-bottom:1px solid #eee; color:#444;">Podle průřezu ${prurez}</td>
            </tr>
            <tr>
                <td style="padding-left:1.5rem;">Nad výkopem</td>
                <td class="trench-num"><strong>${F(nad, 2)} m²</strong></td>
                <td style="font-size:0.85em;color:#666;">${F(L)} m × 0,35 m</td>
            </tr>
            <tr>
                <td style="padding-left:1.5rem;">Mimo výkop</td>
                <td class="trench-num"><strong>${F(mimo, 2)} m²</strong></td>
                <td style="font-size:0.85em;color:#666;">${F(L)} m × (${F(z)} + 0,35 + 0,60) m</td>
            </tr>`;
        }).join('');

        el.innerHTML = `
            <div class="trench-box">
                <h4>⛏️ Délka výkopů</h4>
                <table class="trench-table">
                    <thead><tr>
                        <th>Popis výkopu</th>
                        <th class="trench-num">Délka</th>
                        <th class="trench-center">Průřez (š×h)</th>
                    </tr></thead>
                    <tbody>${rowsHTML}</tbody>
                </table>
                <p class="trench-note">
                    Průřezy: z₁ = ${F(STRIP_Z1)} m → 35×60 cm &nbsp;|&nbsp; z₂ = ${F(STRIP_Z2)} m → 35×80 cm &nbsp;|&nbsp;
                    z₃ = ${F(STRIP_Z2+0.2)} m → 35×100 cm &nbsp;|&nbsp; Pásek FeZn 30×4 mm
                </p>

                <h4 style="margin-top:1.2rem;margin-bottom:0.6rem;">🌱 Obnova vegetační plochy (zeleň)</h4>
                <table class="trench-table">
                    <thead><tr>
                        <th>Oblast</th>
                        <th class="trench-num">Plocha</th>
                        <th>Výpočet</th>
                    </tr></thead>
                    <tbody>
                        ${vegRowsHTML}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td style="padding-top:1rem; border-top: 1px solid #111;"><strong>Celkem nad výkopem</strong></td>
                            <td class="trench-num" style="padding-top:1rem; border-top: 1px solid #111;"><strong>${F(nadVykopem, 2)} m²</strong></td>
                            <td style="padding-top:1rem; border-top: 1px solid #111;"></td>
                        </tr>
                        <tr>
                            <td style="padding-top:0.3rem;"><strong>Celkem mimo výkop</strong></td>
                            <td class="trench-num" style="padding-top:0.3rem;"><strong>${F(mimoVykop, 2)} m²</strong></td>
                            <td style="padding-top:0.3rem;"></td>
                        </tr>
                    </tfoot>
                </table>
                <p class="trench-note">
                    Nad výkopem: přímé narušení vegetace šířkou výkopu &nbsp;|&nbsp;
                    Mimo výkop: oblast shození zeminy (hloubka výkopu + šířka výkopu + 0,60 m)
                </p>
            </div>`;
    }

    // ─── HLAVNÍ AKCE ───────────────────────────────────────────────
    calcBtn.addEventListener('click', () => {
        const rhoMeas = parseFloat(measureRho.value);
        if (isNaN(rhoMeas) || rhoMeas <= 0) { alert('⚠️ Zadej naměřenou rezistivitu půdy!'); return; }
        if (!selectedImage) { alert('⚠️ Klikni na schéma zemniče!'); return; }

        // Čti rozměry
        const dims = {};
        let allFilled = true;
        selectedImage.dims.forEach(d => {
            const v = parseFloat(document.getElementById('dim-' + d.id)?.value);
            if (isNaN(v) || (d.id === 'Dbase' ? v < 0 : v <= 0)) allFilled = false;
            dims[d.id] = v;
        });
        if (!allFilled) { alert('⚠️ Vyplň všechny rozměry zemniče!'); return; }

        // Pro sloupová DTS: odvození D1, D2, D3 z průměru vnitřního kruhu
        if (getTsGroup(tsTyp.value) === 'sloup' && dims.Dbase !== undefined) {
            dims.D1 = dims.Dbase + 2;
            dims.D2 = dims.D1 + 4;
            dims.D3 = dims.D2 + 4;
        }
        // Pro kiosková/nekruhová DTS: odvození D1, D2 z rozměrů obdélníku a×b
        // D = √(4·a·b / π)  dle PNE 33 0000-4
        if (getTsGroup(tsTyp.value) === 'nekruhovy') {
            if (dims.a1 !== undefined && dims.b1 !== undefined) {
                dims.D1 = Math.sqrt((4 * dims.a1 * dims.b1) / Math.PI);
            }
            if (dims.a2 !== undefined && dims.b2 !== undefined) {
                dims.D2 = Math.sqrt((4 * dims.a2 * dims.b2) / Math.PI);
            }
        }
        // Pevná délka tyčí 1,5 m pro všechny typy zemničů s tyčemi
        if (selectedImage.type === 'rod_ring') {
            dims.Lrod = 1.5;
        }

        const { k, month } = getKAndMonth();
        const rho   = rhoMeas * k;
        const isUS = (tsTyp.value === 'US_jednosloup' || tsTyp.value === 'US_stoz');
        const limit = 5.0; // Pevně daný limit 5 Ω pro ČEZd TST 0017

        // US: collect UvTp and IREs, compute Re_max = k_Re * UvTp / IREs
        let usParams = null;
        if (isUS) {
            const uvtpEl = document.querySelector('input[name="uvtp"]:checked');
            const uvtp = uvtpEl ? parseFloat(uvtpEl.value) : 75;
            const ires = 30; // pevně dáno: I_REs = 30 A
            // k_Re dle PNE 33 0000-1 podle typu zemniče
            const k_Re_map = { double_ring: 5, single_ring_strip: 5, rod_ring: 5, triple_ring: 7.5 };
            const k_Re = k_Re_map[selectedImage.type] || 5;
            const Re_max = k_Re * uvtp / ires;
            usParams = { uvtp, ires, k_Re, Re_max };
        }

        const result = calculate(rho, selectedImage, dims);
        if (!result) { alert('Chyba výpočtu.'); return; }

        document.getElementById('doc-meta-row').innerHTML =
            `<span>Typ: ${tsTyp.options[tsTyp.selectedIndex].text}</span>
             <span>Datum: ${measureDate.value}</span>`;

        document.getElementById('calc-col').innerHTML = generateCalcHTML(rho, rhoMeas, k, result, limit, usParams);
        showSchema(selectedImage, dims, result);
        showTrenchInfo(selectedImage, dims, result);

        document.getElementById('input-wrapper').classList.add('hidden');
        document.getElementById('protocol-wrapper').classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    updateLive();
});

// ============================================================================
// SVG RENDERER – nekruhové DTS (kiosek) – zaoblené obdélníky
// ============================================================================
function drawNekruhovySVG(entry, dims, res) {
    const W = 500, H = 440, cx = 220, cy = H/2;
    const f = (n, d=2) => (Math.round(n * 10**d) / 10**d).toFixed(d).replace('.', ',');
    const a1 = dims.a1 || 5.0, b1 = dims.b1 || 5.8;
    const a2 = dims.a2 || 7.0, b2 = dims.b2 || 7.8;
    const D1 = res.D1, D2 = res.D2;
    const padX = 68, padY = 68;
    const sc = Math.min((W - padX*2) / a2, (H - padY*2) / b2);
    const bw = Math.max(a1 - 1.4, 0.5), bh = Math.max(b1 - 1.4, 0.5);
    const bx = cx - bw*sc/2, by = cy - bh*sc/2;
    const bwpx = bw*sc, bhpx = bh*sc;
    const rx1 = Math.min(a1*sc, b1*sc) * 0.12;
    const rx2 = Math.min(a2*sc, b2*sc) * 0.12;
    const r1L = cx-a1*sc/2, r1R = cx+a1*sc/2, r1T = cy-b1*sc/2, r1B = cy+b1*sc/2;
    const r2L = cx-a2*sc/2, r2R = cx+a2*sc/2, r2T = cy-b2*sc/2, r2B = cy+b2*sc/2;
    const defs = `<defs><pattern id="bh" patternUnits="userSpaceOnUse" width="14" height="14">
      <line x1="0" y1="14" x2="14" y2="0" stroke="#b0bec5" stroke-width="0.6"/>
    </pattern></defs>`;
    const ring2 = `<rect x="${r2L.toFixed(1)}" y="${r2T.toFixed(1)}" width="${(a2*sc).toFixed(1)}" height="${(b2*sc).toFixed(1)}" rx="${rx2.toFixed(1)}" fill="none" stroke="#7b1fa2" stroke-width="2" stroke-dasharray="10,5"/>`;
    const ring1 = `<rect x="${r1L.toFixed(1)}" y="${r1T.toFixed(1)}" width="${(a1*sc).toFixed(1)}" height="${(b1*sc).toFixed(1)}" rx="${rx1.toFixed(1)}" fill="#e0f7fa" stroke="#00838f" stroke-width="1.8" stroke-dasharray="8,4"/>`;
    const bldg = `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bwpx.toFixed(1)}" height="${bhpx.toFixed(1)}" fill="#d0d0d0" stroke="#555" stroke-width="1.8"/>
      <text x="${cx.toFixed(1)}" y="${(cy+4).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#555">Trafostanice</text>`;
    const angV1 = -Math.PI/10;
    const angV2 = -Math.PI/3.6;
    const vyk1sx = r1R, vyk1sy = r1T;
    const vyk2sx = r2R, vyk2sy = r2T;
    const vyk1ex = vyk1sx + Math.cos(angV1)*50;
    const vyk1ey = vyk1sy + Math.sin(angV1)*50;
    const vyk2ex = vyk2sx + Math.cos(angV2)*50;
    const vyk2ey = vyk2sy + Math.sin(angV2)*50;
    const vyk1exC = Math.min(vyk1ex, W - 110);
    const vyk2exC = Math.min(vyk2ex, W - 110);
    const vyk2eyC = Math.max(vyk2ey, 18);
    const vykopy = `
      <line x1="${vyk1sx.toFixed(1)}" y1="${vyk1sy.toFixed(1)}" x2="${vyk1exC.toFixed(1)}" y2="${vyk1ey.toFixed(1)}" stroke="#e65100" stroke-width="1.3"/>
      <rect x="${(vyk1exC+3).toFixed(1)}" y="${(vyk1ey-10).toFixed(1)}" width="126" height="25" fill="white" opacity="0.93" rx="1"/>
      <text x="${(vyk1exC+5).toFixed(1)}" y="${(vyk1ey+0).toFixed(1)}" font-size="9" font-weight="700" fill="#e65100">Výkop (1)</text>
      <text x="${(vyk1exC+5).toFixed(1)}" y="${(vyk1ey+12).toFixed(1)}" font-size="8.5" fill="#e65100">35×60 cm (z₁ = 0,60 m)</text>
      <line x1="${vyk2sx.toFixed(1)}" y1="${vyk2sy.toFixed(1)}" x2="${vyk2exC.toFixed(1)}" y2="${vyk2eyC.toFixed(1)}" stroke="#e65100" stroke-width="1.3"/>
      <rect x="${(vyk2exC+3).toFixed(1)}" y="${(vyk2eyC-10).toFixed(1)}" width="126" height="25" fill="white" opacity="0.93" rx="1"/>
      <text x="${(vyk2exC+5).toFixed(1)}" y="${(vyk2eyC+0).toFixed(1)}" font-size="9" font-weight="700" fill="#e65100">Výkop (2)</text>
      <text x="${(vyk2exC+5).toFixed(1)}" y="${(vyk2eyC+12).toFixed(1)}" font-size="8.5" fill="#e65100">35×80 cm (z₂ = 0,80 m)</text>`;
    const dimH = (x1,x2,y,lbl,col,above) => {
        const ty = above ? y-6 : y+13;
        return `<line x1="${x1.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="0.8"/>
         <line x1="${x1.toFixed(1)}" y1="${(y-3).toFixed(1)}" x2="${x1.toFixed(1)}" y2="${(y+3).toFixed(1)}" stroke="${col}" stroke-width="0.8"/>
         <line x1="${x2.toFixed(1)}" y1="${(y-3).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${(y+3).toFixed(1)}" stroke="${col}" stroke-width="0.8"/>
         <text x="${((x1+x2)/2).toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="9" fill="${col}">${lbl}</text>`;
    };
    const dimV = (y1,y2,x,lbl,col,right,yPos=0.5) => {
        const tx = right ? x+14 : x-8;
        const tm = y1 + (y2-y1)*yPos;
        return `<line x1="${x.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="0.8"/>
         <line x1="${(x-3).toFixed(1)}" y1="${y1.toFixed(1)}" x2="${(x+3).toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${col}" stroke-width="0.8"/>
         <line x1="${(x-3).toFixed(1)}" y1="${y2.toFixed(1)}" x2="${(x+3).toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="0.8"/>
         <text x="${tx.toFixed(1)}" y="${(tm+3).toFixed(1)}" text-anchor="middle" font-size="9" fill="${col}"
           transform="rotate(${right?90:-90} ${tx.toFixed(1)} ${(tm+3).toFixed(1)})">  ${lbl}</text>`;
    };
    let dimLines = '';
    dimLines += dimH(r1L, r1R, r1T-16, `${f(a1)} m`, '#00838f', true);
    dimLines += dimV(r1T, r1B, r1L-14, `${f(b1)} m`, '#00838f', false, 0.72);
    dimLines += dimH(r2L, r2R, r2B+14, `${f(a2)} m`, '#7b1fa2', false);
    dimLines += dimV(r2T, r2B, r2L-30, `${f(b2)} m`, '#7b1fa2', false, 0.72);
    const d1y = r1T + 16;
    const d2y = (r1B + r2B) / 2 + 5;
    const dlbls = `
      <rect x="${(cx-46).toFixed(1)}" y="${(d1y-11).toFixed(1)}" width="92" height="15" fill="white" opacity="0.88" rx="1"/>
      <text x="${cx}" y="${d1y.toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#00838f">D₁ = ${f(D1)} m</text>
      <rect x="${(cx-46).toFixed(1)}" y="${(d2y-11).toFixed(1)}" width="92" height="15" fill="white" opacity="0.88" rx="1"/>
      <text x="${cx}" y="${d2y.toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#7b1fa2">D₂ = ${f(D2)} m</text>`;
    let stripSVG = '';
    if (entry.type === 'double_ring_strip' && dims.Lp) {
        const lpPx = Math.min(dims.Lp*sc, W-r2R-8);
        const lpPxL = Math.min(dims.Lp*sc, r2L-8);
        stripSVG += `<line x1="${r2R.toFixed(1)}" y1="${cy}" x2="${(r2R+lpPx).toFixed(1)}" y2="${cy}" stroke="#2e7d32" stroke-width="2.5"/>`;
        stripSVG += `<line x1="${r2L.toFixed(1)}" y1="${cy}" x2="${(r2L-lpPxL).toFixed(1)}" y2="${cy}" stroke="#2e7d32" stroke-width="2.5"/>`;
        stripSVG += `<text x="${(r2R+lpPx/2).toFixed(1)}" y="${cy-6}" text-anchor="middle" font-size="9" fill="#2e7d32">L=${f(dims.Lp)} m</text>`;
        stripSVG += `<text x="${(r2L-lpPxL/2).toFixed(1)}" y="${cy-6}" text-anchor="middle" font-size="9" fill="#2e7d32">L=${f(dims.Lp)} m</text>`;
    }
    let legend = `
      <rect x="6" y="6" width="12" height="3" rx="1" fill="#e0f7fa" stroke="#00838f" stroke-width="1" stroke-dasharray="5,2"/>
      <text x="22" y="13" font-size="8.5" fill="#00838f">Vnitřní zem. pás – z₁ = 0,60 m</text>
      <rect x="6" y="19" width="12" height="3" rx="1" fill="none" stroke="#7b1fa2" stroke-width="1.2" stroke-dasharray="6,3"/>
      <text x="22" y="26" font-size="8.5" fill="#7b1fa2">Vnější zem. pás – z₂ = 0,80 m</text>`;
    if (entry.type === 'double_ring_strip') {
        legend += `<line x1="6" y1="35" x2="18" y2="35" stroke="#2e7d32" stroke-width="2"/>
      <text x="22" y="39" font-size="8.5" fill="#2e7d32">Vývěh. pásek FeZn 30×4 (2×)</text>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:440px;background:#fff;border:1px solid #ccc;border-radius:6px;display:block;margin:0 auto;">
      ${defs}${ring1}${ring2}${stripSVG}${bldg}${dimLines}${dlbls}${vykopy}${legend}
    </svg>`;
}

// ============================================================================
// SVG RENDERER – sloupové DTS (jednosloup / stožár) – kruhy + SR02
// ============================================================================
function drawSloupSVG(entry, dims, res, tsType) {
    const W = 440, H = 440, cx = W/2, cy = H/2;
    const f = (n, d=2) => (Math.round(n * 10**d) / 10**d).toFixed(d).replace('.', ',');
    const D1 = res.D1, D2 = res.D2, D3 = res.D3;
    const Dmax = D3 || D2;
    const pad = 70;
    const sc = (Math.min(W,H) - pad*2) / Dmax;
    const R1 = D1/2*sc, R2 = D2/2*sc, R3 = D3 ? D3/2*sc : null;
    const isStoz = (tsType === 'DTS_stoz');
    let svg = '';
    // Crosshair axes
    const axLen = (R3||R2) + 24;
    svg += `<line x1="${cx}" y1="${(cy-axLen).toFixed(1)}" x2="${cx}" y2="${(cy+axLen).toFixed(1)}" stroke="#ccc" stroke-width="0.8" stroke-dasharray="5,4"/>`;
    svg += `<line x1="${(cx-axLen).toFixed(1)}" y1="${cy}" x2="${(cx+axLen).toFixed(1)}" y2="${cy}" stroke="#ccc" stroke-width="0.8" stroke-dasharray="5,4"/>`;
    // Rings — all black dashed
    if (R3) svg += `<circle cx="${cx}" cy="${cy}" r="${R3.toFixed(1)}" fill="none" stroke="#333" stroke-width="1.5" stroke-dasharray="10,6"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R2.toFixed(1)}" fill="none" stroke="#333" stroke-width="1.5" stroke-dasharray="10,6"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R1.toFixed(1)}" fill="none" stroke="#333" stroke-width="1.5" stroke-dasharray="10,6"/>`;
    // SR02 rods on outer ring
    const nRod = (entry.type === 'rod_ring' && dims.nRod) ? dims.nRod : 0;
    for (let i = 0; i < nRod; i++) {
        const angle = (2*Math.PI/nRod)*i - Math.PI/2;
        const rx = cx + Math.cos(angle)*R2, ry = cy + Math.sin(angle)*R2;
        svg += `<circle cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" r="6" fill="#111" stroke="#000" stroke-width="0.8"/>`;
        const lx = cx+Math.cos(angle)*(R2+18), ly = cy+Math.sin(angle)*(R2+18);
        svg += `<text x="${lx.toFixed(1)}" y="${(ly+3.5).toFixed(1)}" text-anchor="middle" font-size="9" fill="#222" font-weight="600">SR02</text>`;
    }
    // Strips
    if (entry.type === 'single_ring_strip' && dims.Lp) {
        const lpPx = Math.min(dims.Lp*sc, W-cx-R2-10);
        svg += `<line x1="${(cx+R2).toFixed(1)}" y1="${cy}" x2="${(cx+R2+lpPx).toFixed(1)}" y2="${cy}" stroke="#2e7d32" stroke-width="2.5"/>`;
        svg += `<text x="${(cx+R2+lpPx/2).toFixed(1)}" y="${cy-7}" text-anchor="middle" font-size="9" fill="#2e7d32">L=${f(dims.Lp)} m</text>`;
    } else if (entry.type === 'double_ring_strip' && dims.Lp) {
        const lpPx = Math.min(dims.Lp*sc, W-cx-R2-10);
        svg += `<line x1="${(cx+R2).toFixed(1)}" y1="${cy}" x2="${(cx+R2+lpPx).toFixed(1)}" y2="${cy}" stroke="#2e7d32" stroke-width="2.5"/>`;
        svg += `<line x1="${(cx-R2).toFixed(1)}" y1="${cy}" x2="${(cx-R2-lpPx).toFixed(1)}" y2="${cy}" stroke="#2e7d32" stroke-width="2.5"/>`;
        svg += `<text x="${(cx+R2+lpPx/2).toFixed(1)}" y="${cy-7}" text-anchor="middle" font-size="9" fill="#2e7d32">L=${f(dims.Lp)} m</text>`;
    }
    // Center symbol
    const ps = 28;
    svg += `<rect x="${(cx-ps/2).toFixed(1)}" y="${(cy-ps/2).toFixed(1)}" width="${ps}" height="${ps}" fill="#e8e8e8" stroke="#333" stroke-width="2"/>`;
    if (isStoz) {
        svg += `<line x1="${(cx-ps/2+4).toFixed(1)}" y1="${(cy-ps/2+4).toFixed(1)}" x2="${(cx+ps/2-4).toFixed(1)}" y2="${(cy+ps/2-4).toFixed(1)}" stroke="#333" stroke-width="1.8"/>`;
        svg += `<line x1="${(cx+ps/2-4).toFixed(1)}" y1="${(cy-ps/2+4).toFixed(1)}" x2="${(cx-ps/2+4).toFixed(1)}" y2="${(cy+ps/2-4).toFixed(1)}" stroke="#333" stroke-width="1.8"/>`;
    } else {
        svg += `<circle cx="${cx}" cy="${cy}" r="${(ps/2-5).toFixed(1)}" fill="none" stroke="#333" stroke-width="1.6"/>`;
    }
    svg += `<text x="${cx}" y="${(cy+ps/2+14).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#333">DTS</text>`;
    // Diameter labels
    const angDim = 3*Math.PI/4;
    const drawDimLabel = (R, D) => {
        const sx = cx + Math.cos(angDim)*R;
        const sy = cy + Math.sin(angDim)*R;
        const ex = sx + Math.cos(angDim)*48;
        const ey = sy + Math.sin(angDim)*48;
        svg += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#aaa" stroke-width="0.9"/>`;
        svg += `<rect x="${(ex-66).toFixed(1)}" y="${(ey-14).toFixed(1)}" width="64" height="13" fill="white" opacity="0.88"/>`;
        svg += `<text x="${(ex-2).toFixed(1)}" y="${(ey-3).toFixed(1)}" text-anchor="end" font-size="10" fill="#555">Ø ${f(D)} m</text>`;
    };
    drawDimLabel(R1, D1);
    drawDimLabel(R2, D2);
    if (R3) drawDimLabel(R3, D3);
    // Výkop annotations
    const angVyk = -Math.PI/4;
    const drawVykop = (R, label, detail) => {
        const sx = cx + Math.cos(angVyk)*R;
        const sy = cy + Math.sin(angVyk)*R;
        const ex = sx + Math.cos(angVyk)*40;
        const ey = sy + Math.sin(angVyk)*40;
        svg += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#e65100" stroke-width="1.3"/>`;
        svg += `<rect x="${(ex+3).toFixed(1)}" y="${(ey-10).toFixed(1)}" width="122" height="25" fill="white" opacity="0.9" rx="1"/>`;
        svg += `<text x="${(ex+5).toFixed(1)}" y="${(ey+0).toFixed(1)}" font-size="9" font-weight="700" fill="#e65100">${label}</text>`;
        svg += `<text x="${(ex+5).toFixed(1)}" y="${(ey+12).toFixed(1)}" font-size="8.5" fill="#e65100">${detail}</text>`;
    };
    if (R3) {
        const drawVykopAt = (R, ang, label, detail) => {
            const sx = cx + Math.cos(ang)*R;
            const sy = cy + Math.sin(ang)*R;
            const ex = sx + Math.cos(ang)*40;
            const ey = sy + Math.sin(ang)*40;
            svg += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#e65100" stroke-width="1.3"/>`;
            svg += `<rect x="${(ex+3).toFixed(1)}" y="${(ey-10).toFixed(1)}" width="122" height="25" fill="white" opacity="0.9" rx="1"/>`;
            svg += `<text x="${(ex+5).toFixed(1)}" y="${(ey+0).toFixed(1)}" font-size="9" font-weight="700" fill="#e65100">${label}</text>`;
            svg += `<text x="${(ex+5).toFixed(1)}" y="${(ey+12).toFixed(1)}" font-size="8.5" fill="#e65100">${detail}</text>`;
        };
        drawVykopAt(R1, angVyk + 0.15, 'Výkop (1)', '35×60 cm (z₁=0,60 m)');
        drawVykopAt(R2, angVyk,        'Výkop (2)', '35×80 cm (z₂=0,80 m)');
        drawVykopAt(R3, angVyk - 0.15, 'Výkop (3)', '35×100 cm (z₃=1,00 m)');
    } else {
        drawVykop(R1, 'Výkop (1)', '35×60 cm (z₁=0,60 m)');
        drawVykop(R2, 'Výkop (2)', '35×80 cm (z₂=0,80 m)');
    }
    // Summary line at bottom
    svg += `<text x="${cx}" y="${H-16}" text-anchor="middle" font-size="10" fill="#333">D₁ = ${f(D1)} m · D₂ = ${f(D2)} m${R3?' · D₃ = '+f(D3)+' m':''}</text>`;
    // Legend
    let legend = `<circle cx="12" cy="9" r="5" fill="none" stroke="#333" stroke-dasharray="5,3" stroke-width="1.5"/>
      <text x="21" y="13" font-size="8.5" fill="#444">Zemnící pás – čárkovaný</text>`;
    if (nRod > 0) legend += `<circle cx="12" cy="23" r="4.5" fill="#111"/>
      <text x="21" y="27" font-size="8.5" fill="#222">Tyčový zemnitč SR02 (${nRod}×)</text>`;
    if (entry.type === 'single_ring_strip') legend += `<line x1="7" y1="35" x2="19" y2="35" stroke="#2e7d32" stroke-width="2"/>
      <text x="23" y="39" font-size="8.5" fill="#2e7d32">Pásek FeZn 30×4 (1×)</text>`;
    if (entry.type === 'double_ring_strip') legend += `<line x1="7" y1="35" x2="19" y2="35" stroke="#2e7d32" stroke-width="2"/>
      <text x="23" y="39" font-size="8.5" fill="#2e7d32">Pásek FeZn 30×4</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:440px;background:#fff;border:1px solid #ccc;border-radius:6px;display:block;margin:0 auto;">
      ${svg}${legend}
    </svg>`;
}
