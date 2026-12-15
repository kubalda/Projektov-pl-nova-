document.addEventListener('DOMContentLoaded', () => {
    let currentUser = sessionStorage.getItem('planner_user') || 'Vojta';
    let STORAGE_KEY = `notion_project_planner_v5_${currentUser}`;

    const OFFICE_PHASES = ['DPZ - Dokumentace', 'DPZ - Výkresy', 'DOZ - Dokumentace', 'DOZ - Výkresy'];
    const STANDARD_PHASES = ['POV', 'BOZP', 'DIO', 'DPS - Dokumentace', 'DPS - Výkresy', 'CD', 'Rozpočet', 'Stanovisko'];
    
    // FIREBASE INITIALIZATION
    const firebaseConfig = {
      projectId: "projekt-manager-94b6c",
      appId: "1:224441498852:web:dddfd5f0aa711d3af440f1",
      storageBucket: "projekt-manager-94b6c.firebasestorage.app",
      apiKey: "AIzaSyBuV4PpFoy4vfsChUJXbpcNUU8F67-3X-k",
      authDomain: "projekt-manager-94b6c.firebaseapp.com",
      messagingSenderId: "224441498852"
    };
    
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
    const db = firebase.firestore();

    // PWA: Firestore si drží kopii dat v zařízení, takže aplikace funguje i bez připojení
    // a změny provedené offline se odešlou po připojení.
    db.enablePersistence({ synchronizeTabs: true }).catch(err => {
        console.warn('[SYNC] Offline paměť Firestore není k dispozici:', err && err.code);
    });
    
    // Flag pro zablokování zápisu během načítání z Firestore
    let firestoreReady = false;
    let savePending = false;

    const lunchCheckboxes = document.querySelectorAll('.lunch-vote');
    if (sessionStorage.getItem('planner_logged_in') === 'true') {
        db.collection('lunch_votes').onSnapshot(snapshot => {
            const votesByFood = { vinice: [], cina: [], mexiko: [], burger: [], domov: [] };
            snapshot.forEach(doc => {
                const data = doc.data();
                if (data.food && data.user) {
                    if (!votesByFood[data.food]) votesByFood[data.food] = [];
                    votesByFood[data.food].push(data.user);
                }
            });
            
            ['vinice', 'cina', 'mexiko', 'burger', 'domov'].forEach(foodId => {
                const display = document.getElementById(`votes-${foodId}`);
                if (display) {
                    const voters = votesByFood[foodId];
                    display.textContent = voters.length > 0 ? 'Hlasuje: ' + voters.join(', ') : 'Zatím nikdo.';
                }
                const cb = document.querySelector(`.lunch-vote[data-food="${foodId}"]`);
                if (cb) {
                    cb.checked = votesByFood[foodId].includes(currentUser);
                }
            });
        });
        
        lunchCheckboxes.forEach(cb => {
            cb.addEventListener('change', async (e) => {
                const foodId = e.target.dataset.food;
                const docId = `${currentUser}_${foodId}`;
                if (e.target.checked) {
                    await db.collection('lunch_votes').doc(docId).set({ user: currentUser, food: foodId });
                } else {
                    await db.collection('lunch_votes').doc(docId).delete();
                }
            });
        });
    }

    // AUTH LOGIC (Mock)
    const appContainer = document.querySelector('.app-container');
    if (appContainer) appContainer.style.display = 'none';

    const authOverlay = document.getElementById('auth-overlay');
    const loginBtn = document.getElementById('login-btn');
    const loginEmailInput = document.getElementById('login-email');
    const loginPassInput = document.getElementById('login-pass');
    const authError = document.getElementById('auth-error');
    const logoutBtn = document.getElementById('logout-btn');

    if (loginBtn && authOverlay) {
        // Kontrola jestli už je přihlášen v této relaci
        if (sessionStorage.getItem('planner_logged_in') === 'true') {
            authOverlay.classList.add('hidden');
            if (appContainer) appContainer.style.display = '';
            
            // Přidání vizuálního odznaku přihlášeného uživatele
            const headerTitle = document.querySelector('.header-top h1');
            if (headerTitle && !document.getElementById('user-badge')) {
                const badge = document.createElement('div');
                badge.id = 'user-badge';
                badge.style = "margin-top: 0.5rem; font-size: 0.85rem; color: #fff; background: var(--accent-color); padding: 4px 12px; border-radius: 12px; display: inline-flex; align-items: center; gap: 0.5rem; box-shadow: 0 2px 10px rgba(0,0,0,0.2);";
                badge.innerHTML = `👤<span>Přihlášen jako: <strong>${currentUser}</strong></span>`;
                headerTitle.parentNode.insertBefore(badge, headerTitle.nextSibling);
            }
        }

        loginBtn.addEventListener('click', () => {
            const user = loginEmailInput.value.trim();
            const pass = loginPassInput.value.trim();
            
            if ((user === 'Vojta' && pass === 'projekt') || (user === 'Ondra' && pass === 'projekt1') || (user === 'Dan' && pass === 'projekt2') || (user === 'Michal' && pass === 'projekt4')) {
                authError.textContent = '';
                authOverlay.innerHTML = `<div style="color:white; font-size:1.5rem; text-align:center;">Přihlašuji uživatele ${user}...<br><small style="font-size:0.8rem; color:#888;">Načítám oddělené projekty</small></div>`;
                sessionStorage.setItem('planner_logged_in', 'true');
                sessionStorage.setItem('planner_user', user);
                // Force a full clean layout redraw
                window.location.href = window.location.pathname + '?login=' + user + '&t=' + Date.now();
            } else {
                authError.textContent = 'Nesprávné jméno nebo heslo.';
            }
        });
        
        // Enter pro přihlášení
        const handleEnter = (e) => {
            if (e.key === 'Enter') loginBtn.click();
        };
        if (loginEmailInput) loginEmailInput.addEventListener('keypress', handleEnter);
        if (loginPassInput) loginPassInput.addEventListener('keypress', handleEnter);
    }
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            sessionStorage.removeItem('planner_logged_in');
            sessionStorage.removeItem('planner_user');
            window.location.href = window.location.pathname; // Hard reset URL
        });
    }
    
    // Globals
    let projects = [];

    // AUTO-ARCHIVER LOGIC
    function checkAutoArchive() {
        const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
        const now = Date.now();
        let modified = false;

        // Stav „Dokončeno“ už neexistuje: hotové projekty jdou rovnou do Archivu (starší data se převedou)
        projects.forEach(p => {
            if (p.status === 'done') {
                p.status = 'archive';
                if (!p.completedAt) p.completedAt = now;
                modified = true;
            }
        });
        if (modified) saveProjects();
    }

    let currentViewStatus = 'board';
    let currentTimelineYear = new Date().getFullYear();
    let selectedListViewProjectId = null;
    let currentModalProject = null;

    // Elements
    const addBtn = document.getElementById('add-project-btn');
    const addFastTaskBtn = document.getElementById('add-fast-task-btn');
    const modal = document.getElementById('project-modal');
    const closeBtn = document.getElementById('close-modal-btn');
    const form = document.getElementById('project-form');
    const deleteBtn = document.getElementById('delete-project-btn');
    
    const inputId = document.getElementById('project-id');
    const inputStatus = document.getElementById('project-status');
    const inputName = document.getElementById('project-name');
    const inputAssignee = document.getElementById('project-assignee');
    const inputDeadline = document.getElementById('project-deadline');
    const inputBlocker = document.getElementById('project-blocker');
    const inputDodatek = document.getElementById('project-dodatek');
    const inputNotes = document.getElementById('project-notes');
    let currentProjectRequiresOffice = true;
    
    const phasesContainer = document.getElementById('phases-container');
    const customTasksContainer = document.getElementById('modal-custom-tasks');
    const newCustomTaskInput = document.getElementById('modal-new-ct-input');
    const addCustomTaskBtn = document.getElementById('modal-add-ct-btn');
    
    const modalContactsList = document.getElementById('project-contacts-list');
    const newContactName = document.getElementById('new-contact-name');
    const newContactPhone = document.getElementById('new-contact-phone');
    const newContactEmail = document.getElementById('new-contact-email');
    const addContactBtn = document.getElementById('add-contact-btn');
    
    const progressBarFill = document.getElementById('modal-progress-fill');
    const progressText = document.getElementById('modal-progress-text');
    
    const boardView = document.getElementById('board-view');
    const listView = document.getElementById('list-view');
    
    const fastTaskModal = document.getElementById('fast-task-modal');
    const closeFastTaskBtn = document.getElementById('close-fast-task-btn');
    const fastTaskForm = document.getElementById('fast-task-form');
    const fastTaskTextInput = document.getElementById('fast-task-text');
    const fastTaskProjectSelect = document.getElementById('fast-task-project');
    
    const newProjectModal = document.getElementById('new-project-modal');
    const closeNewProjectBtn = document.getElementById('close-new-project-btn');
    const newProjectForm = document.getElementById('new-project-form');
    const newProjectTitleInput = document.getElementById('new-project-title');
    const newProjectOfficeCheckbox = document.getElementById('new-project-office');

    const lunchHubBtn = document.getElementById('lunch-hub-btn');
    const lunchModal = document.getElementById('lunch-hub-modal');
    const closeLunchBtn = document.getElementById('close-lunch-btn');
    const chinaBtn = document.getElementById('china-gallery-btn');
    const chinaModal = document.getElementById('china-gallery-modal');
    const closeChinaBtn = document.getElementById('close-china-btn');

    const navButtons = document.querySelectorAll('.top-nav .nav-btn');
    const customTasksSort = document.getElementById('custom-tasks-sort');

    if (customTasksSort) {
        customTasksSort.addEventListener('change', () => {
            if(currentViewStatus === 'board') renderAllCustomTasks();
        });
    }

    // =============================================
    // FIRESTORE REAL-TIME SYNC PRO PROJEKTY
    // =============================================
    const VOJTA_DEMO_DATA = [
        { id: 'p1', title: 'Papírny u Tišnova', status: 'todo', assignee: 'Lucka', blocker: 'Žadatel', dodatek: 'K poslání', deadline: '2025-08-29', notes: 'Čekáme až se nám ozve jednatel', phases: [], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p2', title: 'Mírovka', status: 'office', assignee: 'Lucka', blocker: '', dodatek: '', deadline: '2026-04-13', notes: 'Na úřadě od 30.10. Bez zahájení', phases: ['DPZ - Dokumentace', 'POV'], requiresOffice: true, customTasks: [ { id: 'c1', text: 'Zavolat na úřad.', done: false }], contacts: [{id: 'con1', name: 'Ing. Novák', phone: '777123456', email: 'novak@example.com'}] },
        { id: 'p3', title: 'Špindlerův Mlýn', status: 'todo', assignee: 'Pavla', blocker: '', dodatek: '', deadline: '2026-04-21', notes: 'Nejspíš nechává vyhnít půjde asi na vyvlastnění. Dodatek na 2 ro...', phases: [], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p4', title: 'HK, Bří Štefanů 985', status: 'expropriation', assignee: 'Lucka', blocker: 'ČEZ', dodatek: '', deadline: '2026-05-10', notes: 'Vyvlastnění', phases: ['DPZ - Dokumentace'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p5', title: 'Přerov, Olkraj, JZ obchva', status: 'todo', assignee: 'Janalík', blocker: '', dodatek: '', deadline: '2026-05-16', notes: '', phases: [], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p6', title: 'Jamné n/O', status: 'todo', assignee: 'Adél', blocker: '', dodatek: '', deadline: '2026-05-25', notes: 'Poslali jsme na ŽP', phases: ['DPZ - Dokumentace'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p7', title: 'Lidl v Pardubicích', status: 'todo', assignee: 'Lucka', blocker: '', dodatek: '', deadline: '2026-06-01', notes: '', phases: [], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p8', title: 'Olomouc', status: 'contracts', assignee: 'Lucka', blocker: '', dodatek: '', deadline: '2026-06-12', notes: '', phases: ['DPZ - Dokumentace', 'POV', 'DPS - Výkresy'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p9', title: 'Pardubice p.č 708/33', status: 'contracts', assignee: 'Lucka', blocker: '', dodatek: '', deadline: '2026-07-10', notes: '', phases: ['DPZ - Dokumentace'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p10', title: 'Možděnice', status: 'todo', assignee: 'Pavla', blocker: '', dodatek: '', deadline: '2026-07-27', notes: '', phases: ['POV', 'DPS - Výkresy', 'DIO'], requiresOffice: false, customTasks: [], contacts: [] },
        { id: 'p11', title: 'HK, Bratří Štefanů č.p.110', status: 'expropriation', assignee: 'Lucka', blocker: 'ČEZ', dodatek: '', deadline: '2026-08-15', notes: 'Vyvlastnění', phases: ['DPZ - Dokumentace', 'DIO'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p12', title: 'Litomyšl', status: 'contracts', assignee: 'Lucka', blocker: '', dodatek: '', deadline: '2026-09-15', notes: 'Čekáme na vyjádření cezu', phases: ['DPZ - Dokumentace', 'DPS - Dokumentace'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p13', title: 'Ostrava Poruba', status: 'contracts', assignee: 'Janalík', blocker: '', dodatek: '', deadline: '2026-09-15', notes: '', phases: ['DPZ - Dokumentace'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p14', title: 'VO Mírovka', status: 'contracts', assignee: 'Lucka', blocker: 'Žadatel', dodatek: '', deadline: '2026-11-27', notes: 'Čekáme na optipování rozvaděče VO', phases: ['DPZ - Dokumentace'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p15', title: 'Pec pod sněžkou č.p.29', status: 'office', assignee: 'Pavla', blocker: '', dodatek: '', deadline: '2027-01-01', notes: '', phases: ['DPZ - Dokumentace', 'POV'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p16', title: 'HK Labe', status: 'contracts', assignee: 'Pavla', blocker: 'Žadatel', dodatek: '', deadline: '2027-02-12', notes: 'Poslat dodatek na 2/2027', phases: ['DPZ - Dokumentace'], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p17', title: 'RK, Borohrádek', status: 'todo', assignee: 'Pavla', blocker: 'Žadatel', dodatek: '', deadline: '2027-04-01', notes: 'Bude provedeno s realizací mostu v roce 2031', phases: [], requiresOffice: true, customTasks: [], contacts: [] },
        { id: 'p18', title: 'Světlá n/ Sázavou Leština', status: 'office', assignee: 'Pavla', blocker: '', dodatek: 'Penále', deadline: '', notes: 'čekáme na vyjádření vak', phases: ['DPZ - Dokumentace', 'DPS - Výkresy'], requiresOffice: true, customTasks: [], contacts: [] }
    ];

    // Firestore document reference pro projekty aktuálního uživatele
    const userProjectsRef = db.collection('user_projects').doc(currentUser);

    // Jednorázová migrace localStorage -> Firestore
    function migrateLocalStorageToFirestore() {
        const localData = localStorage.getItem(STORAGE_KEY);
        if (localData) {
            try {
                const localProjects = JSON.parse(localData);
                if (localProjects && localProjects.length > 0) {
                    // Uložíme do Firestore a smažeme z localStorage
                    userProjectsRef.set({ projects: localProjects }, { merge: true }).then(() => {
                        localStorage.removeItem(STORAGE_KEY);
                        console.log(`[SYNC] Migrace ${localProjects.length} projektů z localStorage do Firestore pro ${currentUser}`);
                    });
                    return true; // Migrace proběhla
                }
            } catch(e) {
                console.error('[SYNC] Chyba při migraci:', e);
            }
        }
        return false; // Žádná data k migraci
    }

    // Píše uživatel právě do textového pole (detail projektu / modální okno)?
    let pendingRemoteDoc = null;
    function isUserEditing() {
        const a = document.activeElement;
        if (!a) return false;
        const textual = a.tagName === 'TEXTAREA' ||
            (a.tagName === 'INPUT' && !['checkbox', 'radio', 'file', 'button', 'submit'].includes(a.type));
        return textual && !!(a.closest('#lv-detail-panel') || a.closest('.modal'));
    }
    // Po opuštění pole doplnit změnu, která mezitím přišla z jiného zařízení
    document.addEventListener('focusout', () => {
        setTimeout(() => {
            if (pendingRemoteDoc && !isUserEditing()) handleProjectsSnapshot(pendingRemoteDoc);
        }, 0);
    });

    // Real-time listener - synchronizuje projekty ze serveru na VŠECHNA zařízení
    if (sessionStorage.getItem('planner_logged_in') === 'true') {
        // Nejdřív zkusíme migrovat localStorage data
        migrateLocalStorageToFirestore();

        // Nastavíme real-time listener
        userProjectsRef.onSnapshot(doc => handleProjectsSnapshot(doc), err => {
            console.error('[SYNC] Chyba Firestore listeneru:', err);
            // Fallback na localStorage pokud Firestore selže
            projects = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
            firestoreReady = true;
            checkAutoArchive();
            refreshActiveView();
        });
    } else {
        // Nepřihlášen - načteme z localStorage jako fallback
        projects = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
        firestoreReady = true;
    }

    function handleProjectsSnapshot(doc) {
            // Offline a v zařízení zatím nic uložené není: nevíme, co je v cloudu.
            // Nic neseedujeme a zápis zůstává zablokovaný (firestoreReady = false),
            // aby se po připojení nepřepsala skutečná data prázdným polem.
            if (!doc.exists && doc.metadata.fromCache) {
                console.log('[SYNC] Offline a bez místní kopie – čekám na připojení');
                return;
            }
            // Ozvěna vlastního zápisu: data už v aplikaci máme, nepřekreslovat
            // (překreslení bralo kurzor z rozepsaného textu po každém písmenu).
            if (firestoreReady && doc.metadata.hasPendingWrites) return;
            // Změna z jiného zařízení, zatímco uživatel píše: překreslit až po dopsání
            if (firestoreReady && isUserEditing()) {
                pendingRemoteDoc = doc;
                return;
            }
            pendingRemoteDoc = null;
            if (doc.exists && doc.data().projects) {
                projects = doc.data().projects;
                console.log(`[SYNC] Načteno ${projects.length} projektů z cloudu pro ${currentUser}`);
            } else {
                // Žádná data v cloudu - pro Vojtu seedujeme demo data
                if (currentUser === 'Vojta') {
                    projects = [...VOJTA_DEMO_DATA];
                    userProjectsRef.set({ projects: projects });
                    console.log('[SYNC] Seed Vojtových demo dat do Firestore');
                } else {
                    projects = [];
                    console.log(`[SYNC] Žádná data pro ${currentUser}, prázdná nástěnka`);
                }
            }
            firestoreReady = true;
            checkAutoArchive();
            refreshActiveView();
            // Zobrazit DANGER modal jen jednou při prvním načtení
            if (!window._dangerChecked) {
                window._dangerChecked = true;
                checkDangerProjects();
            }
    }

    // Inicializace pohledu
    renderBoard();
    
    // ---- Navigace (Přepínání záložek) ----
    navButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            navButtons.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            
            const view = e.target.dataset.view;
            currentViewStatus = view;
            selectedListViewProjectId = null; // Zrušit výběr při přepnutí panelu
            
            const portalsView = document.getElementById('portals-view');
            const timelineView = document.getElementById('timeline-view');
            
            if(view === 'board') {
                boardView.classList.remove('hidden');
                listView.classList.add('hidden');
                if(portalsView) portalsView.classList.add('hidden');
                if(timelineView) timelineView.classList.add('hidden');
                renderBoard();
            } else if(view === 'portals') {
                boardView.classList.add('hidden');
                listView.classList.add('hidden');
                if(timelineView) timelineView.classList.add('hidden');
                if(portalsView) portalsView.classList.remove('hidden');
            } else if(view === 'timeline') {
                boardView.classList.add('hidden');
                listView.classList.add('hidden');
                if(portalsView) portalsView.classList.add('hidden');
                if(timelineView) timelineView.classList.remove('hidden');
                renderTimeline();
            } else {
                boardView.classList.add('hidden');
                if(portalsView) portalsView.classList.add('hidden');
                if(timelineView) timelineView.classList.add('hidden');
                listView.classList.remove('hidden');
                renderListView(view);
            }
        });
    });

    // ---- Programy z Portálů v jednom okně ----
    // Každý program je samostatná stránka (kalkulacka/, vnejsi-vlivy/, trafostanice/) a dá se upravovat zvlášť;
    // tady se jen otevře v rámečku uvnitř Projekt Manageru. Rámeček zůstává načtený, takže při přepínání
    // se nic neztratí. Programy si přes window.pmShell nechají od Projekt Manageru uložit soubory (PDF).
    const inClaude = !!(window.claude && typeof window.claude.use === 'function');
    let dlCapP = null;
    const getDl = () => dlCapP || (dlCapP = inClaude ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null));
    if (inClaude) getDl();
    window.pmShell = {
        pdfOnly: inClaude, // na claude.ai nefunguje tisk – programy ukládají rovnou PDF
        async saveFile(name, blob) {
            if (inClaude) {
                const d = await getDl();
                if (!d) throw new Error('Ukládání souborů není povolené');
                // soubor přichází z rámečku programu (jiný „svět“ JavaScriptu) – převést na Blob tohoto okna
                const data = new Blob([await new Response(blob).arrayBuffer()], { type: blob.type || 'application/octet-stream' });
                return d.save({ filename: name, data });
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
        },
        open: (name) => openApp(name),
    };
    const APPS = { 'kalkulacka': 'kalkulacka/index.html', 'vnejsi-vlivy': 'vnejsi-vlivy/index.html', 'trafostanice': 'trafostanice/index.html' };
    const appView = document.getElementById('app-view');
    const appFrames = document.getElementById('app-frames');
    const appFrame = {};
    function openApp(name) {
        if (!APPS[name]) return closeApp();
        if (!appFrame[name]) {
            const f = document.createElement('iframe');
            f.src = APPS[name];
            f.title = name;
            f.className = 'app-frame';
            appFrames.appendChild(f);
            appFrame[name] = f;
        }
        Object.entries(appFrame).forEach(([k, f]) => f.classList.toggle('hidden', k !== name));
        appView.querySelectorAll('.app-bar .nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.app === name));
        appView.classList.remove('hidden');
        document.body.classList.add('app-open');
        try { history.replaceState(null, '', '#' + name); } catch (e) { /* nevadí */ }
    }
    function closeApp() {
        appView.classList.add('hidden');
        document.body.classList.remove('app-open');
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* nevadí */ }
    }
    appView.querySelectorAll('.app-bar .nav-btn').forEach((b) => b.addEventListener('click', () => openApp(b.dataset.app)));
    document.querySelectorAll('.portal-card[data-app]').forEach((card) => card.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; // otevřít zvlášť jde dál
        e.preventDefault();
        openApp(card.dataset.app);
    }));
    if (APPS[location.hash.slice(1)] && sessionStorage.getItem('planner_logged_in') === 'true') openApp(location.hash.slice(1));

    // ---- Eventy Timeline ----
    const prevYearBtn = document.getElementById('prev-year-btn');
    const nextYearBtn = document.getElementById('next-year-btn');
    if(prevYearBtn && nextYearBtn) {
        prevYearBtn.addEventListener('click', () => { currentTimelineYear--; renderTimeline(); });
        nextYearBtn.addEventListener('click', () => { currentTimelineYear++; renderTimeline(); });
    }

    function renderTimeline() {
        const display = document.getElementById('timeline-year-display');
        const container = document.getElementById('chart-container-inner');
        if(!display || !container) return;
        
        display.textContent = currentTimelineYear;
        
        const months = ['Led', 'Úno', 'Bře', 'Dub', 'Kvě', 'Čvn', 'Čvc', 'Srp', 'Zář', 'Říj', 'Lis', 'Pro'];
        const counts = new Array(12).fill(0);
        const monthProjects = Array.from({ length: 12 }, () => []);
        
        projects.forEach(p => {
            if(p.deadline && p.status !== 'done' && p.status !== 'archive') {
                const d = new Date(p.deadline);
                if(!isNaN(d.getTime()) && d.getFullYear() === currentTimelineYear) {
                    counts[d.getMonth()]++;
                    monthProjects[d.getMonth()].push(p);
                }
            }
        });
        monthProjects.forEach(list => list.sort((a, b) => new Date(a.deadline) - new Date(b.deadline)));
        
        container.innerHTML = '';

        // Každý projekt = jeden čtvereček stejné velikosti; víc projektů v měsíci = čtverečky nad sebou
        counts.forEach((count, index) => {
            // Barevné semaforové mapování
            let fill = 'rgba(88,166,255,0.7)';
            let borderColor = 'rgba(88,166,255,1)';
            let glow = 'rgba(88,166,255,0.4)';
            let valueColor = '#fff';

            if (count >= 5) {
                fill = 'rgba(248,81,73,0.7)';
                borderColor = 'rgba(248,81,73,1)';
                glow = 'rgba(248,81,73,0.5)';
                valueColor = '#ff7b72';
            } else if (count >= 3) {
                fill = 'rgba(210,153,34,0.7)';
                borderColor = 'rgba(210,153,34,1)';
                glow = 'rgba(210,153,34,0.4)';
                valueColor = '#e3b341';
            }

            let blocksHTML = '';
            // každý čtvereček = jeden projekt; klik ho otevře
            monthProjects[index].forEach(p => {
                const label = `${p.title} – ${new Date(p.deadline).toLocaleDateString('cs-CZ')}`;
                blocksHTML += `<div class="tl-block" role="button" tabindex="0" data-pid="${escapeHtml(p.id)}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}" style="background:${fill}; border-color:${borderColor}; box-shadow:0 0 8px ${glow} inset;"></div>`;
            });

            const wrapper = document.createElement('div');
            wrapper.className = 'chart-bar-wrapper';
            wrapper.innerHTML = `
                <div class="tl-stack">
                    ${count > 0 ? `<div class="tl-count" style="color:${valueColor}; border-color:${borderColor};">${count}</div>` : ''}
                    ${blocksHTML}
                </div>
                <div class="chart-label">${months[index]}</div>
            `;
            container.appendChild(wrapper);
        });

        // Pie Chart rendering
        const pieContainer = document.getElementById('status-pie-chart');
        const pieLegend = document.getElementById('status-pie-legend');
        if (pieContainer && pieLegend) {
            let statusCounts = { todo: 0, contracts: 0, office: 0, expropriation: 0, paused: 0 };
            projects.forEach(p => {
                if (statusCounts[p.status] !== undefined) statusCounts[p.status]++;
            });
            const totalStatus = Object.values(statusCounts).reduce((a,b)=>a+b, 0);
            
            const colors = {
                todo: 'var(--col-todo-hex)',
                contracts: 'var(--col-contracts-hex)',
                office: 'var(--col-office-hex)',
                expropriation: 'var(--col-expr-hex)',
                paused: 'var(--col-paused-hex)'
            };
            const labels = {
                todo: '⏳ K udělání',
                contracts: '📄 Smlouvy',
                office: '🏛️ Úřad',
                expropriation: '⚖️ Vyvlastnění',
                paused: '⏸️ Pozastaveno'
            };
            
            if (totalStatus === 0) {
                pieContainer.style.background = '#333';
                pieLegend.innerHTML = '<div style="color:var(--text-secondary); text-align:center;">Žádná data</div>';
            } else {
                let gradientString = [];
                let legendHtml = '';
                let currentAngle = 0;
                
                Object.keys(statusCounts).forEach(key => {
                    const count = statusCounts[key];
                    if (count > 0) {
                        const percentage = (count / totalStatus) * 100;
                        gradientString.push(`${colors[key]} ${currentAngle}% ${currentAngle + percentage}%`);
                        currentAngle += percentage;
                        
                        legendHtml += `<div style="display:flex; justify-content:space-between; align-items:center;">
                            <div style="display:flex; align-items:center; gap:0.5rem;">
                                <div style="width:12px; height:12px; border-radius:3px; background:${colors[key]};"></div>
                                <span>${labels[key]}</span>
                            </div>
                            <strong>${count}</strong>
                        </div>`;
                    }
                });
                
                pieContainer.style.background = `conic-gradient(${gradientString.join(', ')})`;
                pieLegend.innerHTML = legendHtml;
            }
        }

        // ---- Seznam projektů pod grafy ----
        const projectListEl = document.getElementById('timeline-projects-list');
        if (projectListEl) {
            const sortedProjects = [...projects]
                .filter(p => p.status !== 'archive')
                .sort((a, b) => {
                    if (!a.deadline) return 1;
                    if (!b.deadline) return -1;
                    return new Date(a.deadline) - new Date(b.deadline);
                });

            if (sortedProjects.length === 0) {
                projectListEl.innerHTML = '<p style="color:var(--text-secondary);text-align:center;padding:2rem;">Žádné projekty.</p>';
            } else {
                const statusLabels = { todo: '⏳ K udělání', contracts: '📄 Smlouvy', office: '🏛️ Úřad', expropriation: '⚖️ Vyvlastnění', paused: '⏸️ Pozastaveno', done: '✅ Dokončeno' };
                const statusColors = { todo: 'var(--col-todo-hex)', contracts: 'var(--col-contracts-hex)', office: 'var(--col-office-hex)', expropriation: 'var(--col-expr-hex)', paused: 'var(--col-paused-hex)', done: 'var(--col-done-hex)' };

                const rows = sortedProjects.map(p => {
                    // Výpočet dokončenosti
                    const allPhases = p.requiresOffice ? [...OFFICE_PHASES, ...STANDARD_PHASES] : [...STANDARD_PHASES];
                    const checkedPhases = (p.phases || []).length;
                    const checkedTasks = (p.customTasks || []).filter(t => t.done).length;
                    const totalTasks = (p.customTasks || []).length;
                    const total = allPhases.length + totalTasks;
                    const checked = checkedPhases + checkedTasks;
                    const pct = total === 0 ? 0 : Math.round((checked / total) * 100);

                    // Barva progress baru
                    let barColor = 'var(--accent-color)';
                    if (pct >= 100) barColor = 'var(--col-done-hex)';
                    else if (pct >= 50) barColor = '#e3b341';

                    // Deadline formát + barva
                    let deadlineHtml = '<span style="color:var(--text-secondary)">–</span>';
                    if (p.deadline) {
                        const d = new Date(p.deadline);
                        const diffDays = Math.ceil((d - new Date()) / (1000*60*60*24));
                        const color = diffDays < 0 ? '#f85149' : diffDays <= 14 ? '#e3b341' : '#2ea043';
                        const formatted = d.toLocaleDateString('cs-CZ', { day:'2-digit', month:'2-digit', year:'numeric' });
                        deadlineHtml = `<span style="color:${color}; font-weight:600;">📅 ${formatted}</span>`;
                    }

                    // Stav badge
                    const statusColor = statusColors[p.status] || '#8b949e';
                    const statusLabel = statusLabels[p.status] || p.status;

                    // Blokuje badge
                    const blockerHtml = p.blocker
                        ? `<span class="tag blocker" style="font-size:0.75rem;">🔒 ${p.blocker}</span>`
                        : '';

                    // Dodatek badge
                    const dodatekHtml = p.dodatek
                        ? `<span class="tag dodatek" style="font-size:0.75rem;">📎 ${p.dodatek}</span>`
                        : '';

                    return `
                    <div class="tl-project-row" role="button" tabindex="0" data-pid="${escapeHtml(p.id)}" title="Otevřít projekt">
                        <div class="tl-col-name">
                            <span class="tl-status-dot" style="background:${statusColor};" title="${statusLabel}"></span>
                            <span class="tl-project-title">${escapeHtml(p.title)}</span>
                        </div>
                        <div class="tl-col-deadline">${deadlineHtml}</div>
                        <div class="tl-col-badges">${dodatekHtml}${blockerHtml}</div>
                        <div class="tl-col-progress">
                            <div class="progress-bar-bg" style="margin-bottom:0.3rem;">
                                <div class="progress-bar-fill" style="width:${pct}%; background:${barColor}; transition: width 0.6s ease;"></div>
                            </div>
                            <span class="progress-text">${checked}/${total} fází (${pct}%)</span>
                        </div>
                    </div>`;
                }).join('');

                projectListEl.innerHTML = `
                    <div style="border-top: 2px solid rgba(255,255,255,0.08); padding-top: 2rem;">
                        <h3 style="color:#fff; margin-bottom:1.2rem; font-size:1.1rem; letter-spacing:0.3px;">📋 Seznam projektů</h3>
                        <div class="tl-projects-header">
                            <span>Projekt</span><span>Deadline</span><span>Příznaky</span><span>Fáze dokumentace</span>
                        </div>
                        <div class="tl-projects-body">${rows}</div>
                    </div>`;
            }
        }
    }

    // ---- Časová osa: klik na čtvereček nebo řádek projektu otevře projekt ----
    function openFromTimeline(e) {
        const el = e.target.closest('[data-pid]');
        if (!el) return;
        if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
        if (e.type === 'keydown') e.preventDefault();
        const project = projects.find(p => p.id === el.dataset.pid);
        if (project) openModal(project);
    }
    ['chart-container-inner', 'timeline-projects-list'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.addEventListener('click', openFromTimeline); el.addEventListener('keydown', openFromTimeline); }
    });

    // ---- Eventy Oběd Hub ----
    if (lunchHubBtn) {
        lunchHubBtn.addEventListener('click', () => lunchModal.classList.remove('hidden'));
        closeLunchBtn.addEventListener('click', () => lunchModal.classList.add('hidden'));
        lunchModal.addEventListener('click', (e) => { if(e.target === lunchModal) lunchModal.classList.add('hidden'); });
    }
    if (chinaBtn) {
        chinaBtn.addEventListener('click', () => chinaModal.classList.remove('hidden'));
        closeChinaBtn.addEventListener('click', () => chinaModal.classList.add('hidden'));
        chinaModal.addEventListener('click', (e) => { if(e.target === chinaModal) chinaModal.classList.add('hidden'); });
    }

    // ---- Eventy Fast Task ----
    if (addFastTaskBtn) {
        addFastTaskBtn.addEventListener('click', () => {
            fastTaskTextInput.value = '';
            fastTaskProjectSelect.innerHTML = '<option value="">-- Vyberte projekt --</option>';
            projects.forEach(p => {
                if(p.status !== 'archive') { // Jen aktivní projekty
                    const opt = document.createElement('option');
                    opt.value = p.id;
                    opt.textContent = p.title;
                    fastTaskProjectSelect.appendChild(opt);
                }
            });
            fastTaskModal.classList.remove('hidden');
            fastTaskTextInput.focus();
        });
    }
    
    if (closeFastTaskBtn) {
        closeFastTaskBtn.addEventListener('click', () => {
            fastTaskModal.classList.add('hidden');
        });
    }
    
    if (fastTaskModal) {
        fastTaskModal.addEventListener('click', (e) => {
            if(e.target === fastTaskModal) fastTaskModal.classList.add('hidden');
        });
    }

    if (fastTaskForm) {
        fastTaskForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const text = fastTaskTextInput.value.trim();
            const projId = fastTaskProjectSelect.value;
            if(!text || !projId) return;
            
            const targetProj = projects.find(p => p.id === projId);
            if(targetProj) {
                if(!targetProj.customTasks) targetProj.customTasks = [];
                targetProj.customTasks.push({ id: 'ct_' + Date.now(), text: text, done: false });
                saveProjects();
                refreshActiveView();
            }
            fastTaskModal.classList.add('hidden');
        });
    }

    // ---- Eventy New Project ----
    if (addBtn) {
        addBtn.addEventListener('click', () => {
            newProjectTitleInput.value = '';
            newProjectOfficeCheckbox.checked = true;
            newProjectModal.classList.remove('hidden');
            newProjectTitleInput.focus();
        });
    }

    if (closeNewProjectBtn) {
        closeNewProjectBtn.addEventListener('click', () => {
            newProjectModal.classList.add('hidden');
        });
    }

    if (newProjectModal) {
        newProjectModal.addEventListener('click', (e) => {
            if(e.target === newProjectModal) newProjectModal.classList.add('hidden');
        });
    }

    let tempNewProjectData = null;

    if (newProjectForm) {
        newProjectForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const title = newProjectTitleInput.value.trim();
            const reqOffice = newProjectOfficeCheckbox.checked;
            if(!title) return;
            
            tempNewProjectData = { title, reqOffice };
            newProjectModal.classList.add('hidden');
            
            const step2Modal = document.getElementById('new-project-step2-modal');
            if(step2Modal) {
                document.getElementById('step2-assignee').value = '';
                document.getElementById('step2-deadline').value = '';
                step2Modal.classList.remove('hidden');
            }
        });
    }

    const step2Form = document.getElementById('new-project-step2-form');
    const closeStep2Btn = document.getElementById('close-step2-btn');
    const step2Modal = document.getElementById('new-project-step2-modal');
    
    if (step2Form) {
        step2Form.addEventListener('submit', (e) => {
            e.preventDefault();
            if(tempNewProjectData) {
                const assignee = document.getElementById('step2-assignee').value;
                const deadline = document.getElementById('step2-deadline').value;
                
                const newProject = {
                    id: 'proj_' + Date.now(),
                    title: tempNewProjectData.title,
                    status: 'todo',
                    assignee: assignee, deadline: deadline, blocker: '', dodatek: '', notes: '',
                    phases: [], customTasks: [], contacts: [],
                    requiresOffice: tempNewProjectData.reqOffice
                };
                projects.push(newProject);
                saveProjects();
                refreshActiveView();
            }
            tempNewProjectData = null;
            step2Modal.classList.add('hidden');
        });
    }
    
    if (closeStep2Btn) {
        closeStep2Btn.addEventListener('click', () => {
            step2Modal.classList.add('hidden');
            tempNewProjectData = null;
        });
    }
    if (step2Modal) {
        step2Modal.addEventListener('click', (e) => {
            if(e.target === step2Modal) {
                step2Modal.classList.add('hidden');
                tempNewProjectData = null;
            }
        });
    }

    // ---- Eventy (Modální okno Projektu velký form) ----
    closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if(e.target === modal) closeModal(); });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        saveModalForm();
        closeModal();
    });

    deleteBtn.addEventListener('click', () => {
        if(confirm('Opravdu chcete projekt smazat?')) {
            projects = projects.filter(p => p.id !== inputId.value);
            saveProjects();
            refreshActiveView();
            closeModal();
        }
    });

    // Přidání custom tasku v modálu
    addCustomTaskBtn.addEventListener('click', addModalCustomTask);
    newCustomTaskInput.addEventListener('keypress', (e) => { if(e.key === 'Enter'){ e.preventDefault(); addModalCustomTask(); }});

    function addModalCustomTask() {
        const text = newCustomTaskInput.value.trim();
        if(!text || !currentModalProject) return;
        currentModalProject.customTasks.push({ id: 'ct_'+Date.now(), text: text, done: false });
        newCustomTaskInput.value = '';
        renderModalCustomTasks();
        updateModalProgress();
        saveModalForm(); // Uložit změnu
    }

    function renderModalCustomTasks() {
        if(!customTasksContainer || !currentModalProject) return;
        customTasksContainer.innerHTML = '';
        (currentModalProject.customTasks || []).forEach(task => {
            const div = document.createElement('div');
            div.className = `custom-task-item ${task.done ? 'completed' : ''}`;
            div.innerHTML = `
                <input type="checkbox" ${task.done ? 'checked' : ''} data-id="${task.id}">
                <span>${escapeHtml(task.text)}</span>
                <button type="button" class="delete-custom-task-btn" data-id="${task.id}">&times;</button>
            `;
            // Events
            div.querySelector('input').addEventListener('change', (e) => {
                task.done = e.target.checked;
                renderModalCustomTasks();
                updateModalProgress();
                saveModalForm(); // Uložit změnu
            });
            div.querySelector('button').addEventListener('click', () => {
                currentModalProject.customTasks = currentModalProject.customTasks.filter(t => t.id !== task.id);
                renderModalCustomTasks();
                updateModalProgress();
                saveModalForm(); // Uložit změnu
            });
            customTasksContainer.appendChild(div);
        });
    }

    function renderModalCheckboxes(requiresOffice) {
        phasesContainer.innerHTML = '';
        let phasesToRender = requiresOffice ? [...OFFICE_PHASES, ...STANDARD_PHASES] : [...STANDARD_PHASES];
        
        phasesToRender.forEach(phase => {
            const lbl = document.createElement('label');
            lbl.className = 'checkbox-label';
            lbl.innerHTML = `<input type="checkbox" name="phase" value="${phase}"> ${phase}`;
            lbl.querySelector('input').addEventListener('change', updateModalProgress);
            phasesContainer.appendChild(lbl);
        });
    }

    // nový termín v okně projektu → Dodatek se vynuluje
    if (inputDeadline && inputDodatek) {
        inputDeadline.addEventListener('change', () => {
            if (currentModalProject && inputDeadline.value !== (currentModalProject.deadline || '')) inputDodatek.value = '';
        });
    }

    function openModal(project = null) {
        currentModalProject = project ? JSON.parse(JSON.stringify(project)) : { id: 'proj_'+Date.now(), title: '', status: 'todo', assignee: '', blocker: '', dodatek: '', deadline: '', notes: '', phases: [], requiresOffice: true, customTasks: [], contacts: [] };

        document.getElementById('modal-title').textContent = project ? 'Detail Projektu' : 'Nový Projekt';
        inputId.value = currentModalProject.id;
        inputName.value = currentModalProject.title || '';
        if(inputStatus) inputStatus.value = currentModalProject.status || 'todo';
        inputAssignee.value = currentModalProject.assignee || '';
        inputDeadline.value = currentModalProject.deadline || '';
        inputBlocker.value = currentModalProject.blocker || '';
        inputDodatek.value = currentModalProject.dodatek || '';
        inputNotes.value = currentModalProject.notes || '';
        currentProjectRequiresOffice = currentModalProject.requiresOffice !== undefined ? currentModalProject.requiresOffice : true;
        
        renderModalCheckboxes(currentProjectRequiresOffice);
        
        const projectPhases = currentModalProject.phases || [];
        phasesContainer.querySelectorAll('input').forEach(cb => { cb.checked = projectPhases.includes(cb.value); });
        
        // Custom úkoly a Kontakty - inicializace pole pokud chybí
        if(!currentModalProject.customTasks) currentModalProject.customTasks = [];
        if(!currentModalProject.contacts) currentModalProject.contacts = [];
        if(!currentModalProject.attachments) currentModalProject.attachments = [];
        renderModalCustomTasks();
        renderModalContacts();
        renderModalAttachments();

        if (project) {
            deleteBtn.classList.remove('hidden');
        } else {
            form.reset();
            inputId.value = ''; // Clear ID for new project
            deleteBtn.classList.add('hidden');
        }
        
        updateModalProgress();
        modal.classList.remove('hidden');
        if(!project) inputName.focus();
    }

    function closeModal() { 
        modal.classList.add('hidden'); 
        currentModalProject = null; // Clear current project on close
    }

    function saveModalForm() {
        if (!currentModalProject) return; // Should not happen if modal is open

        const selectedPhases = Array.from(phasesContainer.querySelectorAll('input:checked')).map(cb => cb.value);

        currentModalProject.title = inputName.value.trim() || 'Bez názvu';
        currentModalProject.assignee = inputAssignee.value;
        currentModalProject.deadline = inputDeadline.value;
        currentModalProject.blocker = inputBlocker.value;
        currentModalProject.dodatek = inputDodatek.value;
        currentModalProject.notes = inputNotes.value.trim();
        currentModalProject.phases = selectedPhases;
        currentModalProject.requiresOffice = currentProjectRequiresOffice;
        if(inputStatus) currentModalProject.status = inputStatus.value;
        // customTasks and contacts are updated directly in currentModalProject by their render functions

        const existingIndex = projects.findIndex(p => p.id === currentModalProject.id);
        if(existingIndex >= 0) {
            projects[existingIndex] = currentModalProject;
        } else {
            projects.push(currentModalProject);
        }

        saveProjects();
        refreshActiveView();
    }

    function updateModalProgress() {
        if (!currentModalProject) return;

        const phaseCbs = Array.from(phasesContainer.querySelectorAll('input'));
        const checkedPhases = phaseCbs.filter(cb => cb.checked).length;
        const totalPhases = phaseCbs.length;
        
        const checkedCustomTasks = (currentModalProject.customTasks || []).filter(t => t.done).length;
        const totalCustomTasks = (currentModalProject.customTasks || []).length;
        
        const total = totalPhases + totalCustomTasks;
        const checked = checkedPhases + checkedCustomTasks;
        const percentage = total === 0 ? 0 : Math.round((checked / total) * 100);
        
        progressBarFill.style.width = `${percentage}%`;
        progressText.textContent = `${checked}/${total} Hotovo (${percentage}%)`;
    }

    // --- Kontakty (Modal) ---
    addContactBtn.addEventListener('click', () => {
        const name = newContactName.value.trim();
        if(name && currentModalProject) {
            if(!currentModalProject.contacts) currentModalProject.contacts = [];
            currentModalProject.contacts.push({
                id: 'c_' + Date.now(),
                name: name,
                phone: newContactPhone.value.trim(),
                email: newContactEmail.value.trim()
            });
            newContactName.value = '';
            newContactPhone.value = '';
            newContactEmail.value = '';
            renderModalContacts();
            saveModalForm(); // Propagace změny a uložení
        }
    });

    function renderModalContacts() {
        if(!modalContactsList || !currentModalProject) return;
        modalContactsList.innerHTML = '';
        (currentModalProject.contacts || []).forEach(c => {
            const div = document.createElement('div');
            div.className = 'contact-item';
            div.innerHTML = `
                <strong>${escapeHtml(c.name)}</strong>
                ${c.phone ? `<div>📞 ${escapeHtml(c.phone)}</div>` : ''}
                ${c.email ? `<div>✉️ <a href="mailto:${escapeHtml(c.email)}" style="color:var(--accent-color);">${escapeHtml(c.email)}</a></div>` : ''}
                <div style="display:flex;gap:4px;margin-top:4px;">
                    <button type="button" class="edit-contact-btn" data-cid="${c.id}" title="Upravit kontakt" style="background:rgba(88,166,255,0.15);border:1px solid rgba(88,166,255,0.4);color:#58a6ff;border-radius:4px;padding:2px 8px;font-size:11px;cursor:pointer;">✏️ Upravit</button>
                    <button type="button" class="delete-contact-btn" data-cid="${c.id}" title="Smazat kontakt" style="background:rgba(248,81,73,0.1);border:1px solid rgba(248,81,73,0.3);color:#f85149;border-radius:4px;padding:2px 8px;font-size:11px;cursor:pointer;">✕</button>
                </div>
            `;
            modalContactsList.appendChild(div);
        });

        modalContactsList.querySelectorAll('.edit-contact-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const cid = btn.dataset.cid;
                const contact = (currentModalProject.contacts || []).find(x => x.id === cid);
                if (!contact) return;
                // Pre-fill form
                newContactName.value = contact.name;
                newContactPhone.value = contact.phone || '';
                newContactEmail.value = contact.email || '';
                // Remove old entry (will be re-added on click "Přiřadit kontakt")
                currentModalProject.contacts = currentModalProject.contacts.filter(x => x.id !== cid);
                // Change button text temporarily
                addContactBtn.textContent = 'Uložit změny';
                addContactBtn.style.background = 'rgba(88,166,255,0.3)';
                newContactName.focus();
                renderModalContacts();
                saveModalForm();
            });
        });

        // Reset add button state
        addContactBtn.textContent = 'Přiřadit kontakt';
        addContactBtn.style.background = '';

        modalContactsList.querySelectorAll('.delete-contact-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                currentModalProject.contacts = currentModalProject.contacts.filter(con => con.id !== btn.dataset.cid);
                renderModalContacts();
                saveModalForm();
            });
        });
    }


    function renderModalAttachments() {
        const list = document.getElementById('modal-attachments-list');
        if(!list || !currentModalProject) return;
        list.innerHTML = '';
        (currentModalProject.attachments || []).forEach(a => {
            const div = document.createElement('div');
            div.className = 'tag';
            div.style.cssText = "background: rgba(88,166,255,0.1); padding: 0.4rem 0.8rem; border: 1px solid rgba(88,166,255,0.3); font-size: 0.8rem; display: flex; gap: 0.5rem; align-items: center;";
            div.innerHTML = `📄 ${escapeHtml(a.name)} <button type="button" class="delete-att-btn" data-aid="${a.id}" style="background:none; border:none; color:#f85149; cursor:pointer;">&times;</button>`;
            list.appendChild(div);
        });
        list.querySelectorAll('.delete-att-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                currentModalProject.attachments = currentModalProject.attachments.filter(att => att.id !== btn.dataset.aid);
                renderModalAttachments();
                saveModalForm();
            });
        });
    }

    const mDropzone = document.getElementById('attachments-dropzone');
    const mFileInput = document.getElementById('modal-file-input');
    if (mDropzone) {
        mDropzone.addEventListener('click', () => mFileInput.click());
        mDropzone.addEventListener('dragover', (e) => { e.preventDefault(); mDropzone.classList.add('drag-over'); });
        mDropzone.addEventListener('dragleave', () => mDropzone.classList.remove('drag-over'));
        mDropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            mDropzone.classList.remove('drag-over');
            handleModalFiles(e.dataTransfer.files);
        });
        mFileInput.addEventListener('change', (e) => handleModalFiles(e.target.files));
    }
    
    function handleModalFiles(files) {
        if (!files || !files.length || !currentModalProject) return;
        if (!currentModalProject.attachments) currentModalProject.attachments = [];
        Array.from(files).forEach(file => {
            currentModalProject.attachments.push({ id: 'a_'+Date.now()+Math.floor(Math.random()*1000), name: file.name });
        });
        renderModalAttachments();
        saveModalForm();
    }

    // ---- Funkce pro Drag & Drop z Nástěnky ----
    document.querySelectorAll('.task-list').forEach(list => {
        list.addEventListener('dragover', (e) => {
            e.preventDefault();
            const draggingCard = document.querySelector('.dragging');
            if(draggingCard) {
                list.classList.add('drag-over');
                const afterElement = getDragAfterElement(list, e.clientY);
                if (!afterElement) list.appendChild(draggingCard);
                else list.insertBefore(draggingCard, afterElement);
            }
        });
        list.addEventListener('dragleave', () => list.classList.remove('drag-over'));
        list.addEventListener('drop', (e) => {
            e.preventDefault();
            list.classList.remove('drag-over');
            const draggingCard = document.querySelector('.dragging');
            if(draggingCard) {
                const projId = draggingCard.dataset.id;
                const newStatus = list.parentElement.dataset.status;
                // na seznam „Všechny úkoly“ se projekt přetáhnout nedá
                if (!['todo', 'contracts', 'office', 'expropriation', 'paused'].includes(newStatus)) { renderBoard(); return; }
                const p = projects.find(x => x.id === projId);
                if(p) { p.status = newStatus; saveProjects(); renderBoard(); }
            }
        });
    });

    // ---- Renderovací Obaly ----
    function refreshActiveView() {
        if(currentViewStatus === 'board') renderBoard();
        else if(currentViewStatus === 'portals') {}
        else if(currentViewStatus === 'timeline') renderTimeline();
        else renderListView(currentViewStatus);
    }

    function saveProjects() {
        // Datum archivace: nastaví se při přesunu do Archivu (jakoukoli cestou), při vrácení zpět se maže.
        const nowTs = Date.now();
        projects.forEach(p => {
            if (p.status === 'archive') { if (!p.completedAt) p.completedAt = nowTs; }
            else if (p.completedAt) delete p.completedAt;
        });
        // Uložit do Firestore (cloud sync) + localStorage jako zálohu
        localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
        if (sessionStorage.getItem('planner_logged_in') === 'true' && firestoreReady) {
            userProjectsRef.set({ projects: projects }).catch(err => {
                console.error('[SYNC] Chyba při ukládání do Firestore:', err);
            });
        }
    }

    // 1. KANBAN BOARD RENDER
    function renderBoard() {
        document.querySelectorAll('.task-list').forEach(list => list.innerHTML = '');
        
        projects.forEach(project => {
            const list = document.getElementById(`${project.status}-list`);
            if(!list) return;

            const card = document.createElement('div');
            card.className = 'task-card';
            card.draggable = true;
            card.dataset.id = project.id;
            
            let tagsHtml = '<div class="tags">';
            if(project.assignee) tagsHtml += `<span class="tag assignee">${escapeHtml(project.assignee)}</span>`;
            if(project.dodatek) tagsHtml += `<span class="tag dodatek">${escapeHtml(project.dodatek)}</span>`;
            if(project.blocker) tagsHtml += `<span class="tag blocker">${escapeHtml(project.blocker)}</span>`;
            if(project.requiresOffice === false) tagsHtml += `<span class="tag req-office" style="background: rgba(255,255,255,0.05); color:#8b949e; border: 1px dotted #8b949e;">Mimo úřad</span>`;
            tagsHtml += '</div>';

            const completedNodes = (project.phases || []).length + (project.customTasks || []).filter(t=>t.done).length;
            const phasesToRender = project.requiresOffice !== false ? [...OFFICE_PHASES, ...STANDARD_PHASES] : [...STANDARD_PHASES];
            const totalNodes = phasesToRender.length + (project.customTasks || []).length;
            const percentage = totalNodes === 0 ? 0 : Math.round((completedNodes / totalNodes) * 100);

            let dlHtml = '';
            if(project.deadline) dlHtml = `<div class="card-deadline"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> ${escapeHtml(project.deadline)}</div>`;

            const reHealthHtml = getReHealthIndicatorHTML(project.deadline, project.dodatek);

            card.innerHTML = `
                ${tagsHtml}
                <h3>${escapeHtml(project.title)}</h3>
                ${dlHtml}
                ${reHealthHtml}
                <div class="card-progress">
                    <div class="progress-bar-bg" style="height: 4px; margin-bottom: 2px;"><div class="progress-bar-fill" style="width: ${percentage}%"></div></div>
                    <div style="font-size: 0.7rem; color: var(--text-secondary); text-align: right;">${completedNodes}/${totalNodes}</div>
                </div>
            `;

            card.addEventListener('click', () => openModal(project));
            card.addEventListener('dragstart', () => card.classList.add('dragging'));
            card.addEventListener('dragend', () => card.classList.remove('dragging'));

            list.appendChild(card);
        });

        // Counts
        document.querySelectorAll('.column').forEach(col => {
            const status = col.dataset.status;
            const countEl = col.querySelector('.task-count');
            if (countEl) countEl.textContent = projects.filter(p => p.status === status).length;
        });

        renderAllCustomTasks();
    }

    function renderAllCustomTasks() {
        const list = document.getElementById('all-custom-tasks-list');
        const sortSelect = document.getElementById('custom-tasks-sort');
        if(!list || !sortSelect) return;
        
        list.innerHTML = '';
        const sortType = sortSelect.value;
        
        let allTasks = [];
        projects.forEach(p => {
            if(p.status !== 'archive' && p.customTasks && p.customTasks.length > 0) {
                p.customTasks.filter(ct => !ct.done).forEach(ct => {
                    allTasks.push({
                        ...ct,
                        projectId: p.id,
                        projectTitle: p.title
                    });
                });
            }
        });
        
        if(sortType === 'project') {
            allTasks.sort((a,b) => a.projectTitle.localeCompare(b.projectTitle));
        } else if (sortType === 'oldest') {
            const getTime = (id) => parseInt(id.replace('ct_', '')) || 0;
            allTasks.sort((a,b) => getTime(a.id) - getTime(b.id));
        }

        allTasks.forEach(task => {
            const card = document.createElement('div');
            card.className = 'global-custom-task-card';
            
            card.innerHTML = `
                <div class="gctc-top">
                    <input type="checkbox" ${task.done ? 'checked' : ''} data-pid="${task.projectId}" data-tid="${task.id}" class="gctc-cb">
                    <span class="gctc-text ${task.done ? 'done' : ''}">${escapeHtml(task.text)}</span>
                </div>
                <div class="gctc-bottom">
                    <span class="tag" style="background: rgba(255,255,255,0.05); color:#8b949e; cursor:pointer;" title="Otevřít projekt">${escapeHtml(task.projectTitle)}</span>
                </div>
            `;
            
            // Proklikl na štítku projektu, aby se otevřel modal
            const projectTag = card.querySelector('.tag');
            projectTag.addEventListener('click', () => {
                const p = projects.find(proj => proj.id === task.projectId);
                if(p) openModal(p);
            });
            
            // Checkbox event
            const cb = card.querySelector('.gctc-cb');
            cb.addEventListener('change', (e) => {
                const p = projects.find(proj => proj.id === task.projectId);
                if(p) {
                    const ct = p.customTasks.find(t => t.id === task.id);
                    if(ct) {
                        ct.done = e.target.checked;
                        saveProjects();
                        refreshActiveView();
                    }
                }
            });
            
            list.appendChild(card);
        });
        
        if(allTasks.length === 0) {
            list.innerHTML = '<div style="color:var(--text-secondary); font-size:0.85rem; text-align:center; padding:1rem;">Žádné úkoly.</div>';
        }
    }

    // 2. EXPANDED LIST VIEW RENDER (Master-Detail)
    function renderListView(status) {
        const container = document.getElementById('lv-cards-container');
        const detailPanel = document.getElementById('lv-detail-panel');
        if(!container || !detailPanel) return;

        container.innerHTML = '';
        detailPanel.innerHTML = '';
        const filtered = projects.filter(p => p.status === status);
        
        if (filtered.length === 0) {
            container.innerHTML = `<div style="width:100%; text-align:center; padding: 4rem; color: var(--text-secondary);">V tomto stavu teď nejsou postavené žádné projekty.</div>`;
            container.classList.remove('split-mode');
            detailPanel.classList.remove('visible');
            return;
        }

        filtered.forEach(project => {
            const card = document.createElement('div');
            card.className = 'task-card';
            // Zvýraznění aktivní karty
            if(selectedListViewProjectId === project.id) {
                card.style.borderColor = 'var(--accent-color)';
                card.style.boxShadow = '0 0 10px rgba(88, 166, 255, 0.2)';
                card.style.background = 'rgba(88, 166, 255, 0.05)';
            }
            // Zamezení nadměrné flexibility pro single karty bez mode
            card.style.flex = container.classList.contains('split-mode') ? 'none' : '0 0 250px';
            if(!container.classList.contains('split-mode')) card.style.minWidth = '250px';
            
            let tagsHtml = '<div class="tags">';
            if(project.assignee) tagsHtml += `<span class="tag assignee">${escapeHtml(project.assignee)}</span>`;
            if(project.dodatek) tagsHtml += `<span class="tag dodatek">${escapeHtml(project.dodatek)}</span>`;
            if(project.blocker) tagsHtml += `<span class="tag blocker">${escapeHtml(project.blocker)}</span>`;
            if(project.requiresOffice === false) tagsHtml += `<span class="tag req-office" style="background: rgba(255,255,255,0.05); color:#8b949e; border: 1px dotted #8b949e;">Mimo úřad</span>`;
            tagsHtml += '</div>';

            const completedNodes = (project.phases || []).length + (project.customTasks || []).filter(t=>t.done).length;
            const phasesToRender = project.requiresOffice !== false ? [...OFFICE_PHASES, ...STANDARD_PHASES] : [...STANDARD_PHASES];
            const totalNodes = phasesToRender.length + (project.customTasks || []).length;
            const percentage = totalNodes === 0 ? 0 : Math.round((completedNodes / totalNodes) * 100);

            let dlHtml = '';
            if(project.deadline) dlHtml = `<div class="card-deadline"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> ${escapeHtml(project.deadline)}</div>`;

            const reHealthHtml = getReHealthIndicatorHTML(project.deadline, project.dodatek);

            card.innerHTML = `
                ${tagsHtml}
                <h3>${escapeHtml(project.title)}</h3>
                ${dlHtml}
                ${reHealthHtml}
                <div class="card-progress">
                    <div class="progress-bar-bg" style="height: 4px; margin-bottom: 2px;"><div class="progress-bar-fill" style="width: ${percentage}%"></div></div>
                    <div style="font-size: 0.7rem; color: var(--text-secondary); text-align: right;">${completedNodes}/${totalNodes}</div>
                </div>
            `;

            card.addEventListener('click', () => {
                selectedListViewProjectId = selectedListViewProjectId === project.id ? null : project.id;
                renderListView(currentViewStatus);
            });

            container.appendChild(card);
        });

        // Split mode rendering
        if(selectedListViewProjectId) {
            const selectedProject = filtered.find(p => p.id === selectedListViewProjectId);
            if(selectedProject) {
                container.classList.add('split-mode');
                // Přepsat flex po zjištění splitu
                Array.from(container.children).forEach(child => child.style.flex = 'none');
                detailPanel.classList.add('visible');
                renderExpandedCard(detailPanel, selectedProject);
            } else {
                selectedListViewProjectId = null;
                container.classList.remove('split-mode');
                detailPanel.classList.remove('visible');
            }
        } else {
            container.classList.remove('split-mode');
            detailPanel.classList.remove('visible');
        }
    }

    function renderExpandedCard(parentDOM, project) {
        const cardWrapper = document.createElement('div');
        cardWrapper.className = 'expanded-card';
        cardWrapper.dataset.id = project.id;

        const selOption = (val, target) => val === target ? 'selected' : '';
        const phasesToRender = project.requiresOffice !== false ? [...OFFICE_PHASES, ...STANDARD_PHASES] : [...STANDARD_PHASES];
        let checkBoxesHtml = phasesToRender.map(ph => `
            <label class="checkbox-label">
                <input type="checkbox" name="lv-phase-${project.id}" value="${ph}" ${(project.phases||[]).includes(ph) ? 'checked':''}> ${ph}
            </label>
        `).join('');

        let customTasksHtml = (project.customTasks||[]).map(t => `
            <div class="custom-task-item ${t.done ? 'completed' : ''}">
                <input type="checkbox" data-tid="${t.id}" ${t.done ? 'checked' : ''} class="lv-ct-check">
                <span>${escapeHtml(t.text)}</span>
                <button type="button" class="delete-custom-task-btn lv-ct-del" data-tid="${t.id}">&times;</button>
            </div>
        `).join('');

        let contactsHtml = (project.contacts||[]).map(c => `
            <div class="contact-item">
                <strong>${escapeHtml(c.name)}</strong>
                ${c.phone ? `<div>📞 ${escapeHtml(c.phone)}</div>` : ''}
                ${c.email ? `<div>✉️ <a href="mailto:${escapeHtml(c.email)}" style="color:var(--accent-color);">${escapeHtml(c.email)}</a></div>` : ''}
                <button type="button" class="delete-contact-btn lv-c-del" data-cid="${c.id}">&times;</button>
            </div>
        `).join('');

        let tagsHtml = '';
        if(project.requiresOffice === false) tagsHtml += `<span class="tag" style="background:#333;color:#888;">Mimo úřad</span>`;

        const selStatus = (val) => val === project.status ? 'selected' : '';

        cardWrapper.innerHTML = `
            <div class="expanded-card-header">
                <div style="display:flex; align-items:center; gap: 1rem;">
                    <h2 style="margin: 0;">${escapeHtml(project.title)}</h2>
                    <select class="auto-save-input" data-field="status" style="width: auto; background: rgba(0,0,0,0.3); border: 1px solid var(--accent-color); padding: 0.3rem 0.8rem; border-radius: 6px; color: #fff; font-size: 0.85rem; cursor: pointer;">
                        <option value="todo" ${selStatus('todo')}>⏳ K udělání</option>
                        <option value="contracts" ${selStatus('contracts')}>📄 Smlouvy</option>
                        <option value="office" ${selStatus('office')}>🏛️ Úřad</option>
                        <option value="expropriation" ${selStatus('expropriation')}>⚖️ Vyvlastnění</option>
                        <option value="paused" ${selStatus('paused')}>⏸️ Pozastaveno</option>
                        <option value="archive" ${selStatus('archive')}>🗃️ Archiv</option>
                    </select>
                </div>
                <div class="tags" style="display:flex; align-items:center; gap:0.5rem; justify-content: space-between; margin-bottom: 0;">
                    ${tagsHtml}
                    ${getReHealthIndicatorHTML(project.deadline, project.dodatek)}
                </div>
                <button type="button" class="close-btn" style="font-size: 1.5rem;" title="Zavřít detail">&times;</button>
            </div>
            
            <div class="form-grid four-cols" style="gap:1rem;">
                <!-- Sl 1 -->
                <div class="form-col">
                    <div class="form-group row">
                        <div class="half">
                            <label>Technik</label>
                            <select class="auto-save-input" data-field="assignee">
                                <option value="">-- Nelze --</option>
                                <option value="Lucka" ${selOption('Lucka', project.assignee)}>Lucka</option>
                                <option value="Pavla" ${selOption('Pavla', project.assignee)}>Pavla</option>
                                <option value="Adél" ${selOption('Adél', project.assignee)}>Adél</option>
                                <option value="Janalík" ${selOption('Janalík', project.assignee)}>Janalík</option>
                            </select>
                        </div>
                        <div class="half">
                            <label>Deadline</label>
                            <input type="date" class="auto-save-input" data-field="deadline" value="${project.deadline||''}">
                        </div>
                    </div>
                    <div class="form-group row">
                        <div class="half">
                            <label>Blokuje</label>
                            <select class="auto-save-input" data-field="blocker">
                                <option value="">-- Nic --</option>
                                <option value="Žadatel" ${selOption('Žadatel', project.blocker)}>Žadatel</option>
                                <option value="MPV" ${selOption('MPV', project.blocker)}>MPV</option>
                                <option value="ČEZ" ${selOption('ČEZ', project.blocker)}>ČEZ</option>
                                <option value="Úřad" ${selOption('Úřad', project.blocker)}>Úřad</option>
                                <option value="Majitel" ${selOption('Majitel', project.blocker)}>Majitel</option>
                            </select>
                        </div>
                        <div class="half">
                            <label>Dodatek</label>
                            <select class="auto-save-input" data-field="dodatek">
                                <option value="">-- Nelze --</option>
                                <option value="K poslání" ${selOption('K poslání', project.dodatek)}>K poslání</option>
                                <option value="Vyřizuje se" ${selOption('Vyřizuje se', project.dodatek)}>Vyřizuje se</option>
                                <option value="Penále" ${selOption('Penále', project.dodatek)}>Penále</option>
                            </select>
                        </div>
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <label>Poznámky</label>
                        <textarea class="auto-save-input" data-field="notes" rows="4">${project.notes||''}</textarea>
                    </div>
                </div>
                
                <!-- Sl 2 -->
                <div class="form-col checklists">
                    <h3>Fáze (Základní)</h3>
                    <div class="progress-bar-bg" style="height: 4px; margin-bottom: 0.8rem;">
                        <div class="progress-bar-fill lv-progress-bar" style="width: 0%;"></div>
                    </div>
                    <div class="checkbox-grid">
                        ${checkBoxesHtml}
                    </div>
                </div>

                <!-- Sl 3 -->
                <div class="form-col custom-tasks">
                    <h3>Jednorázové úkoly</h3>
                    <div class="custom-task-input-group">
                        <input type="text" class="lv-new-ct-input" placeholder="Nový úkol...">
                        <button type="button" class="primary-btn square-btn lv-add-ct-btn">+</button>
                    </div>
                    <div class="custom-tasks-list">
                        ${customTasksHtml}
                    </div>
                </div>

                <!-- Sl 4 -->
                <div class="form-col contacts">
                    <h3>Kontakty</h3>
                    <div class="contact-input-group">
                        <input type="text" class="lv-new-c-name" placeholder="Jméno (např. Jan Novák)">
                        <input type="text" class="lv-new-c-phone" placeholder="Telefon">
                        <input type="text" class="lv-new-c-email" placeholder="E-mail">
                        <button type="button" class="primary-btn lv-add-c-btn" style="width: 100%; margin-top: 0.5rem; padding: 0.4rem;">Přiřadit kontakt</button>
                    </div>
                    <div class="contacts-list">
                        ${contactsHtml}
                    </div>
                </div>
            </div>
            
            <div class="attachments-section" style="margin-top: 1.5rem; border-top: 1px solid var(--glass-border); padding-top: 1rem;">
                <h3>Přílohy</h3>
                <div class="lv-attachments-dropzone dropzone" style="border: 2px dashed rgba(88, 166, 255, 0.4); border-radius: 8px; padding: 1.5rem; text-align: center; color: var(--text-secondary); cursor: pointer; transition: 0.3s; background: rgba(0,0,0,0.2);">
                    <span>📁 Přetáhněte soubory sem (klikněte)</span>
                    <input type="file" class="lv-file-input" multiple style="display: none;">
                </div>
                <div class="lv-attachments-list" style="margin-top: 1rem; display: flex; flex-wrap: wrap; gap: 0.5rem;">
                    ${(project.attachments||[]).map(a => `<div class="tag" style="background: rgba(88,166,255,0.1); padding: 0.4rem 0.8rem; border: 1px solid rgba(88,166,255,0.3); font-size: 0.8rem; display: flex; gap: 0.5rem; align-items: center;">📄 ${escapeHtml(a.name)} <button type="button" class="lv-att-del" data-aid="${a.id}" style="background:none; border:none; color:#f85149; cursor:pointer;">&times;</button></div>`).join('')}
                </div>
            </div>
        `;
        
        parentDOM.appendChild(cardWrapper);
        updateLvProgress(cardWrapper, project);

        // Zavřít detail X
        cardWrapper.querySelector('.close-btn').addEventListener('click', () => {
             selectedListViewProjectId = null;
             renderListView(currentViewStatus);
        });
        
        // Auto Save Events
        cardWrapper.querySelectorAll('.auto-save-input').forEach(el => {
            el.addEventListener('change', (e) => {
                // nový termín → Dodatek se vynuluje
                if (e.target.dataset.field === 'deadline') {
                    const cur = projects.find(p => p.id === project.id);
                    const dod = cardWrapper.querySelector('[data-field="dodatek"]');
                    if (cur && dod && e.target.value !== (cur.deadline || '')) dod.value = '';
                }
                lvAutoSave(cardWrapper, project.id);
                if(e.target.dataset.field === 'status' && currentViewStatus !== 'board') {
                    if(currentViewStatus !== e.target.value) {
                         selectedListViewProjectId = null;
                         renderListView(currentViewStatus);
                    }
                }
            });
            if(el.tagName === 'TEXTAREA') {
                // Uložit až po krátké pauze v psaní (ne po každém písmenu); při opuštění pole uloží 'change'
                let typingTimer = null;
                el.addEventListener('input', () => {
                    clearTimeout(typingTimer);
                    typingTimer = setTimeout(() => lvAutoSave(cardWrapper, project.id), 700);
                });
                el.addEventListener('change', () => clearTimeout(typingTimer));
            }
        });
        cardWrapper.querySelectorAll(`input[name="lv-phase-${project.id}"]`).forEach(cb => {
            cb.addEventListener('change', () => lvAutoSave(cardWrapper, project.id));
        });

        // Custom Tasks Eventy
        const btnAdd = cardWrapper.querySelector('.lv-add-ct-btn');
        const inpAdd = cardWrapper.querySelector('.lv-new-ct-input');
        const handleLvCtAdd = () => {
            const text = inpAdd.value.trim();
            if(text) {
                if(!project.customTasks) project.customTasks = [];
                project.customTasks.push({ id:'ct_'+Date.now(), text, done:false });
                saveProjects();
                renderListView(currentViewStatus); 
            }
        };
        btnAdd.addEventListener('click', handleLvCtAdd);
        inpAdd.addEventListener('keypress', (e) => { if(e.key==='Enter') handleLvCtAdd(); });

        cardWrapper.querySelectorAll('.lv-ct-check').forEach(cb => {
            cb.addEventListener('change', (e) => {
                const ctFound = project.customTasks.find(t=>t.id === cb.dataset.tid);
                if(ctFound) ctFound.done = cb.checked;
                saveProjects();
                cb.parentElement.classList.toggle('completed', cb.checked);
                updateLvProgress(cardWrapper, project);
                renderListView(currentViewStatus);
            });
        });

        cardWrapper.querySelectorAll('.lv-ct-del').forEach(btn => {
            btn.addEventListener('click', () => {
                project.customTasks = project.customTasks.filter(t=>t.id !== btn.dataset.tid);
                saveProjects();
                renderListView(currentViewStatus);
            });
        });

        // Attachments Eventy (List View)
        const lvDropzone = cardWrapper.querySelector('.lv-attachments-dropzone');
        const lvFileInput = cardWrapper.querySelector('.lv-file-input');
        if (lvDropzone && lvFileInput) {
            lvDropzone.addEventListener('click', () => lvFileInput.click());
            lvDropzone.addEventListener('dragover', (e) => { e.preventDefault(); lvDropzone.classList.add('drag-over'); });
            lvDropzone.addEventListener('dragleave', () => lvDropzone.classList.remove('drag-over'));
            lvDropzone.addEventListener('drop', (e) => {
                e.preventDefault();
                lvDropzone.classList.remove('drag-over');
                handleLvFiles(e.dataTransfer.files);
            });
            lvFileInput.addEventListener('change', (e) => handleLvFiles(e.target.files));
        }
        function handleLvFiles(files) {
            if (!files || !files.length) return;
            if (!project.attachments) project.attachments = [];
            Array.from(files).forEach(file => {
                project.attachments.push({ id: 'a_'+Date.now()+Math.floor(Math.random()*1000), name: file.name });
            });
            saveProjects();
            renderListView(currentViewStatus);
        }
        
        cardWrapper.querySelectorAll('.lv-att-del').forEach(btn => {
            btn.addEventListener('click', () => {
                project.attachments = project.attachments.filter(a => a.id !== btn.dataset.aid);
                saveProjects();
                renderListView(currentViewStatus);
            });
        });

        // Kontakty Eventy uvnitř ListView
        const btnAddC = cardWrapper.querySelector('.lv-add-c-btn');
        const inpName = cardWrapper.querySelector('.lv-new-c-name');
        const inpPhone = cardWrapper.querySelector('.lv-new-c-phone');
        const inpEmail = cardWrapper.querySelector('.lv-new-c-email');
        
        btnAddC.addEventListener('click', () => {
            const name = inpName.value.trim();
            if(name) {
                if(!project.contacts) project.contacts = [];
                project.contacts.push({
                    id: 'c_' + Date.now(),
                    name: name,
                    phone: inpPhone.value.trim(),
                    email: inpEmail.value.trim()
                });
                saveProjects();
                renderListView(currentViewStatus);
            }
        });

        cardWrapper.querySelectorAll('.lv-c-del').forEach(btn => {
            btn.addEventListener('click', () => {
                project.contacts = project.contacts.filter(c=>c.id !== btn.dataset.cid);
                saveProjects();
                renderListView(currentViewStatus);
            });
        });
    }

    function lvAutoSave(cardDom, projectId) {
        const pIndex = projects.findIndex(p => p.id === projectId);
        if(pIndex === -1) return;
        
        const statusField = cardDom.querySelector('[data-field="status"]');
        if(statusField) projects[pIndex].status = statusField.value;

        projects[pIndex].assignee = cardDom.querySelector('[data-field="assignee"]').value;
        projects[pIndex].deadline = cardDom.querySelector('[data-field="deadline"]').value;
        projects[pIndex].blocker = cardDom.querySelector('[data-field="blocker"]').value;
        projects[pIndex].dodatek = cardDom.querySelector('[data-field="dodatek"]').value;
        projects[pIndex].notes = cardDom.querySelector('[data-field="notes"]').value;

        const phaseChecked = Array.from(cardDom.querySelectorAll(`input[name="lv-phase-${projectId}"]:checked`)).map(c=>c.value);
        projects[pIndex].phases = phaseChecked;

        saveProjects();
        updateLvProgress(cardDom, projects[pIndex]);
    }

    function updateLvProgress(cardDom, project) {
        const totalPhP = project.requiresOffice !== false ? OFFICE_PHASES.length + STANDARD_PHASES.length : STANDARD_PHASES.length;
        const totalNodes = totalPhP + (project.customTasks || []).length;
        const compNodes = (project.phases || []).length + (project.customTasks || []).filter(t=>t.done).length;
        const perc = totalNodes === 0 ? 0 : Math.round((compNodes/totalNodes)*100);
        
        cardDom.querySelector('.lv-progress-bar').style.width = `${perc}%`;
    }

    function escapeHtml(str) {
        if(!str) return '';
        const d = document.createElement('div'); d.textContent = str; return d.innerHTML;
    }

    function getDragAfterElement(container, y) {
        const drags = [...container.querySelectorAll('.task-card:not(.dragging)')];
        return drags.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            if (offset < 0 && offset > closest.offset) return { offset, element: child };
            return closest;
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    function getReHealthIndicatorHTML(deadlineStr, dodatekStr) {
        if (!deadlineStr) return ''; 
        const pDate = new Date(deadlineStr);
        if (isNaN(pDate.getTime())) return '';
        
        const today = new Date();
        today.setHours(0,0,0,0);
        pDate.setHours(0,0,0,0);
        
        const diffTime = pDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        // Default: V pořádku (> 60 days)
        let status = 'fine';  let color = '#2ea043'; let text = 'V POŘÁDKU';
        let svgPoints = "0,10 10,10 15,2 20,18 25,10 40,10 45,2 50,18 55,10 100,10";
        
        if (diffDays < 0) {
            status = 'death'; color = '#880000'; text = 'PO TERMÍNU';
            svgPoints = "0,10 100,10"; // Rovná čára - flatline
        } else if (diffDays <= 14) {
            status = 'danger'; color = '#ff1111'; text = 'NEBEZPEČÍ';
        } else if (diffDays <= 60) {
            status = 'caution'; color = '#d29922'; text = 'POZOR';
        }
        
        return `
            <div class="re-health-indicator ${status}" title="Zbývá dnů: ${diffDays}">
                <svg viewBox="0 0 100 20" class="mini-ekg-svg">
                    <polyline points="${svgPoints}" fill="none" stroke="${color}" stroke-width="1.5" class="mini-ekg-line ${status}" />
                </svg>
                <span style="color: ${color};">${text}</span>
            </div>
        `;
    }

    // ---------------------------------------------------------
    // Ninja Oběd
    // ---------------------------------------------------------
    function updateLunchCheck() {
        const ninjaOverlay = document.getElementById('ninja-lunch-overlay');
        if(!ninjaOverlay) return;

        const now = new Date();
        const endMinutes = 10 * 60 + 45; // 10:45
        let currentMinutes = now.getHours() * 60 + now.getMinutes();
        
        // Ninja logic
        if (currentMinutes === endMinutes || (currentMinutes > endMinutes && currentMinutes <= endMinutes + 45)) {
            const todayStr = now.toISOString().split('T')[0];
            const lastLunch = localStorage.getItem('last_ninja_lunch');
            if (lastLunch !== todayStr) {
                ninjaOverlay.classList.remove('hidden');
                localStorage.setItem('last_ninja_lunch', todayStr);
            }
        }
    }
    
    // Event listener pro zavření ninja overlaye
    const ninjaDismiss = document.getElementById('ninja-dismiss-btn');
    if (ninjaDismiss) {
        ninjaDismiss.addEventListener('click', () => {
            document.getElementById('ninja-lunch-overlay').classList.add('hidden');
        });
    }

    // Klik na obrázek želvy otevře rovnou Kam na oběd
    const ninjaImg = document.getElementById('ninja-lunch-img');
    const hubBtn = document.getElementById('lunch-hub-btn');
    if (ninjaImg && hubBtn) {
        ninjaImg.addEventListener('click', () => {
            document.getElementById('ninja-lunch-overlay').classList.add('hidden');
            hubBtn.click();
        });
    }

    setInterval(updateLunchCheck, 60000);
    setTimeout(updateLunchCheck, 1000);

    // ---------------------------------------------------------
    // DANGER CHECK (Resident Evil Health Bar)
    // ---------------------------------------------------------
    function checkDangerProjects() {
        const today = new Date();
        today.setHours(0,0,0,0);
        const targetDate = new Date(today);
        targetDate.setDate(today.getDate() + 14);

        const dangerList = projects.filter(p => {
            if(!p.deadline || p.status === 'archive' || p.status === 'paused') return false; 
            
            const pDate = new Date(p.deadline);
            if (isNaN(pDate.getTime())) return false; // Ochrana proti neplatným datům
            
            pDate.setHours(0,0,0,0);
            
            // 1) Projekt je roven DNEŠKU nebo je starší PO termínu -> VŽDY ZOBRAZIT
            if(pDate.getTime() <= today.getTime()) return true;
            
            // 2) Projekt má termín za 1 AŽ 14 dnů -> Zobrazit pokud nemá "Vyřizuje se"
            if(pDate.getTime() <= targetDate.getTime() && p.dodatek !== 'Vyřizuje se') return true;
            
            return false;
        });

        if(dangerList.length > 0) {
            const dangerModal = document.getElementById('danger-modal');
            const ul = document.getElementById('danger-projects-list');
            if(dangerModal && ul) {
                ul.innerHTML = dangerList.map(p => `<li><strong>${escapeHtml(p.title)}</strong> (Projekt je na pokraji termínu: ${p.deadline})</li>`).join('');
                dangerModal.classList.remove('hidden');
            }
        }
    }

    const closeDangerBtn = document.getElementById('close-danger-btn');
    if(closeDangerBtn) {
        closeDangerBtn.addEventListener('click', () => {
            document.getElementById('danger-modal').classList.add('hidden');
        });
    }

    // checkDangerProjects se nyní volá z onSnapshot callbacku po načtení dat z Firestore

});
