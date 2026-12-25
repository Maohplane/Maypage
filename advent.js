(() => {
    "use strict";
    const root = document.querySelector("[data-advent-root]");
    const content = window.MayAdventContent;
    if (!root || !content) return;
    const forestIndex = content.chapters.findIndex((chapter) => chapter.id === "forest");
    const $ = (selector) => root.querySelector(selector);
    const storageKey = "may-advent-2026-v1";
    const dateFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" });
    const faces = { hello: 0, wink: 1, thinking: 2, surprised: 3, sad: 4, excited: 5, tender: 6, talking: 7 };
    const faceDescriptions = { hello: "El duende sonríe", wink: "El duende guiña un ojo", thinking: "El duende está pensando", surprised: "El duende está sorprendido", sad: "El duende te anima a volver a intentarlo", excited: "El duende está emocionado", tender: "El duende sonríe con cariño", talking: "El duende está hablando" };
    let state = { chapter: 0, clues: [false, false, false, false], claimed: [false, false, false, false], treeSolved: false, attempts: {}, welcomed: false, giftOrderVersion: content.giftOrderVersion };
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
        if (saved && typeof saved === "object") {
            state.chapter = Number.isInteger(saved.chapter) && saved.chapter >= 0 && saved.chapter < 4 ? saved.chapter : 0;
            for (const key of ["clues", "claimed"]) if (Array.isArray(saved[key])) state[key] = Array.from({ length: 4 }, (_, i) => saved[key][i] === true);
            state.treeSolved = saved.treeSolved === true;
            state.welcomed = saved.welcomed === true;
            if (saved.attempts && typeof saved.attempts === "object" && !Array.isArray(saved.attempts)) state.attempts = saved.attempts;
            if (saved.giftOrderVersion !== content.giftOrderVersion) {
                // Version 2 already stored LEGO before pajamas; older saves did not.
                if (saved.giftOrderVersion !== 2) {
                    [state.claimed[1], state.claimed[2]] = [state.claimed[2], state.claimed[1]];
                    [state.clues[1], state.clues[2]] = [state.clues[2], state.clues[1]];
                }
                // Keep the selected location as the window and field exchange positions.
                if (state.chapter === 1 || state.chapter === 2) state.chapter = 3 - state.chapter;
                if (!state.treeSolved && !state.claimed[forestIndex]) state.clues[forestIndex] = false;
                save();
            }
        }
    } catch { /* The adventure also works when storage is blocked. */ }
    function save() { try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {} }
    let calendarMinute, calendarDate;
    function dayKey() {
        const now = Date.now(), minute = Math.floor(now / 60000);
        if (minute !== calendarMinute) {
            const parts = Object.fromEntries(dateFormatter.formatToParts(now).map(({ type, value }) => [type, value]));
            calendarDate = `${parts.year}-${parts.month}-${parts.day}`;
            calendarMinute = minute;
        }
        return calendarDate;
    }
    function dateFor(day) { return `2026-12-${String(day).padStart(2, "0")}`; }
    function available(chapter) { return chapter.clueDay === null || dayKey() >= dateFor(chapter.clueDay); }
    // A gift's date must finish in Mexico City before its contents are revealed.
    function released(index) { return dayKey() > dateFor(content.chapters[index].day); }
    function giftOpeningMessage(chapter) {
        return `Este regalo se abre al terminar el ${chapter.day} de diciembre (00:00 del ${chapter.day + 1}, hora de Ciudad de México).`;
    }
    function setFace(face) {
        const index = faces[face] ?? 0;
        const portrait = $("[data-elf-portrait]");
        portrait.style.setProperty("--face-x", `${(index % 4) * 100 / 3}%`);
        portrait.style.setProperty("--face-y", index >= 4 ? "100%" : "0%");
        portrait.dataset.expression = face;
        portrait.setAttribute("aria-label", faceDescriptions[face] || faceDescriptions.hello);
    }
    const dialog = $("[data-advent-dialog]");
    const treeDialog = $("[data-tree-dialog]");
    const giftDialog = $("[data-gift-dialog]");
    const letterDialog = $("[data-advent-letter]");
    const locationDialog = $("[data-location-dialog]");
    const opening = $("[data-opening]");
    const openingStage = $("[data-opening-stage]");
    const cityImage = $(".advent-city-image");
    const citySizes = cityImage.sizes;
    let conversation = [], conversationIndex = 0, finishConversation = null, typeTimer = 0, typed = "", fullText = "";
    // Every visit starts with the effects on; pausing applies to this visit.
    let motionEnabled = true;
    function stopTyping() { window.clearInterval(typeTimer); typeTimer = 0; $("[data-elf-portrait]").classList.remove("is-talking"); }
    function finishTyping() {
        stopTyping(); typed = fullText; $("[data-dialog-text]").textContent = fullText;
        $("[data-dialog-next]").textContent = conversationIndex === conversation.length - 1 ? "Hasta ahorita" : "Continuar";
    }
    function renderBeat() {
        stopTyping();
        const [face, text] = conversation[conversationIndex];
        setFace(face); fullText = text; typed = "";
        $("[data-dialog-text]").textContent = "";
        $("[data-dialog-announcement]").textContent = text;
        $("[data-dialog-progress]").textContent = `${conversationIndex + 1} de ${conversation.length}`;
        if (!motionEnabled) { finishTyping(); return; }
        $("[data-dialog-next]").textContent = "Mostrar todo";
        $("[data-elf-portrait]").classList.add("is-talking");
        const letters = Array.from(text); let index = 0;
        typeTimer = window.setInterval(() => {
            typed += letters[index++] || "";
            $("[data-dialog-text]").textContent = typed;
            if (index >= letters.length) finishTyping();
        }, 22);
    }
    function speak(beats, onFinish = null, title = "Psst… May.") {
        if (treeDialog.open) treeDialog.close();
        conversation = beats; conversationIndex = 0; finishConversation = onFinish;
        $("#advent-dialog-title").textContent = title;
        if (!dialog.open) dialog.showModal();
        renderBeat();
    }
    $("[data-dialog-next]").addEventListener("click", () => {
        if (typeTimer) { finishTyping(); return; }
        if (conversationIndex < conversation.length - 1) { conversationIndex++; renderBeat(); return; }
        dialog.close();
        const callback = finishConversation; finishConversation = null;
        if (callback) callback();
        refresh();
    });
    $("[data-dialog-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => { stopTyping(); finishConversation = null; });
    // Capture the callback before closing, because close events are queued.
    // Nothing is marked as read when the conversation is dismissed early.
    function talk() {
        const chapter = content.chapters[state.chapter];
        const name = chapter.id === "forest" && state.treeSolved ? "forestClue" : chapter.id;
        speak(content.conversations[name], () => {
            if (chapter.id !== "forest" || state.treeSolved) state.clues[state.chapter] = true;
            state.welcomed = true; save(); refresh();
        });
    }
    function notice(text) { $("[data-advent-notice]").textContent = text; }
    function giftPosition(element, index) {
        const artIndex = content.chapters[index].giftArt;
        element.style.setProperty("--gift-x", artIndex % 2 ? "100%" : "0%");
        element.style.setProperty("--gift-y", artIndex >= 2 ? "100%" : "0%");
    }
    let giftImage;
    function prepareGiftImage() {
        if (!giftImage) {
            giftImage = new Image();
            giftImage.decoding = "async";
            giftImage.src = "assets/advent/gifts.webp";
        }
        return giftImage;
    }
    let pendingReveal = null;
    function finishOpening() {
        if (!opening.open || !pendingReveal) return;
        const reveal = pendingReveal;
        pendingReveal = null;
        opening.close();
        reveal();
    }
    function playOpening(kind, reveal) {
        if (opening.open) return;
        const isGift = kind === "gift";
        const source = locationDialog.open
            ? $(isGift ? '[data-action="gift"]' : '[data-action="stocking"]')
            : document.activeElement;
        const origin = source?.getBoundingClientRect();
        opening.dataset.kind = kind;
        $("#advent-opening-title").textContent = isGift ? "El regalo bajo el árbol" : "Una carta en la bota";
        $("[data-opening-skip]").textContent = isGift ? "Ver mi regalo" : "Leer mi carta";
        pendingReveal = reveal;
        opening.showModal();
        const stage = openingStage.getBoundingClientRect();
        if (origin && origin.bottom > 0 && origin.top < window.innerHeight) {
            openingStage.style.setProperty("--from-x", `${origin.left + origin.width / 2 - stage.left - stage.width / 2}px`);
            openingStage.style.setProperty("--from-y", `${origin.top + origin.height / 2 - stage.top - stage.height / 2}px`);
        } else {
            openingStage.style.removeProperty("--from-x");
            openingStage.style.removeProperty("--from-y");
        }
        const timeline = openingStage.getAnimations?.()[0];
        if (!timeline) { finishOpening(); return; }
        // On a cold connection, keep the wrapped box in view while the art arrives.
        if (isGift && !prepareGiftImage().complete && giftImage.decode) {
            const tracks = openingStage.getAnimations({ subtree: true });
            const wrappedAt = timeline.effect.getTiming().duration * .26;
            for (const track of tracks) { track.pause(); track.currentTime = wrappedAt; }
            const resume = () => {
                if (pendingReveal === reveal && opening.open) tracks.forEach((track) => track.play());
            };
            const timeout = window.setTimeout(resume, 1500);
            const ready = () => { window.clearTimeout(timeout); resume(); };
            giftImage.decode().then(ready, ready);
        }
        const complete = () => { if (pendingReveal === reveal) finishOpening(); };
        timeline.finished.then(complete, complete);
    }
    $("[data-opening-skip]").addEventListener("click", finishOpening);
    $("[data-opening-close]").addEventListener("click", () => { pendingReveal = null; opening.close(); });
    opening.addEventListener("cancel", () => { pendingReveal = null; });
    function revealGift(index, withOpening = true) {
        const chapter = content.chapters[index];
        if (!released(index)) {
            speak([["thinking", `${giftOpeningMessage(chapter)} La pista ya puede acompañarte mientras llega ese momento. ♡`]]);
            return;
        }
        if (!state.clues[index]) {
            speak([["wink", chapter.id === "forest" ? "Antes de abrir este regalo, hay un árbol que tenemos que encontrar. Solo una elección al día, ¿recuerdas?" : "Primero hay un pequeño secreto que quiero contarte. Ven a hablar conmigo. ♡"]]);
            return;
        }
        if (chapter.id === "apartment" && withOpening && motionEnabled) {
            playOpening("gift", () => revealGift(index, false));
            return;
        }
        state.claimed[index] = true; save(); renderShelf(); renderChapters(); renderActions();
        const art = $("[data-gift-art]"); giftPosition(art, index); art.setAttribute("aria-label", chapter.gift);
        $("#advent-gift-title").textContent = chapter.gift;
        giftDialog.toggleAttribute("data-final-gift", chapter.id === "apartment");
        giftDialog.showModal();
    }
    $("[data-gift-close]").addEventListener("click", () => giftDialog.close());
    $("[data-gift-done]").addEventListener("click", () => giftDialog.close());
    function renderShelf() {
        const shelf = $("[data-advent-shelf]");
        content.chapters.forEach((chapter, index) => {
            const claimed = state.claimed[index] && released(index);
            let button = shelf.children[index];
            if (!button) {
                button = document.createElement("button"); button.type = "button"; button.className = "advent-shelf-item";
                button.addEventListener("click", () => revealGift(index)); shelf.append(button);
            }
            const art = document.createElement("div"); art.setAttribute("aria-hidden", "true");
            art.className = claimed ? "advent-gift-art" : "advent-closed-gift";
            if (claimed) giftPosition(art, index); else art.textContent = String(chapter.day).padStart(2, "0");
            const title = document.createElement("strong"); title.textContent = claimed ? chapter.gift : `${chapter.day} de diciembre`;
            const status = document.createElement("small"); status.textContent = claimed ? "Ya es parte de nuestra Navidad" : released(index) && state.clues[index] ? "Tu regalo ya te está esperando" : "Un pequeño secreto";
            button.replaceChildren(art, title, status);
        });
        const count = `${state.claimed.filter((value, i) => value && released(i)).length} de 4`;
        $("[data-collection-count]").textContent = count;
        $("[data-shelf-count]").textContent = count;
    }
    function showStocking(withOpening = true) {
        if (dayKey() < dateFor(25)) { speak([["tender", "Esta bota guarda algo para el 25 de diciembre. Hasta entonces, su carta se queda calentita junto a la chimenea. ♡"]]); return; }
        if (withOpening && motionEnabled) {
            playOpening("letter", () => showStocking(false));
            return;
        }
        const reader = $("[data-advent-letter-copy]");
        const template = reader.querySelector("template");
        if (template) template.replaceWith(template.content);
        if (cityImage.currentSrc) reader.style.setProperty("--stamp-city", `url("${cityImage.currentSrc}")`);
        letterDialog.showModal();
        reader.scrollTop = 0;
    }
    $("[data-advent-letter-close]").addEventListener("click", () => letterDialog.close());
    let candidate = null;
    function openTrees() {
        candidate = null;
        const attempted = Number.isInteger(state.attempts[dayKey()]);
        const selected = state.attempts[dayKey()];
        const field = $("[data-tree-field]"); field.replaceChildren();
        field.dataset.overview = "false";
        $("[data-tree-zoom]").textContent = "Ver campo completo";
        content.trees.forEach(([x, y, label], index) => {
            const button = document.createElement("button"); button.type = "button"; button.className = "advent-tree-option"; button.dataset.tree = String(index);
            Object.assign(button.style, { left: `${x - 6}%`, top: `${y - 11}%`, width: "12%", height: "22%" });
            button.setAttribute("aria-label", `Árbol ${index + 1}: ${label}`);
            button.setAttribute("aria-pressed", String(attempted && selected === index));
            button.disabled = attempted || state.treeSolved;
            button.addEventListener("click", () => {
                candidate = index;
                field.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
                $("[data-tree-choice]").hidden = false;
                $("[data-tree-choice-text]").textContent = `Árbol ${index + 1}: ${label}. Será tu única elección de hoy.`;
            });
            field.append(button);
        });
        const flakes = document.createElement("div"); flakes.className = "advent-tree-snow"; flakes.setAttribute("aria-hidden", "true"); field.append(flakes);
        $("[data-tree-status]").textContent = state.treeSolved ? "Ya encontramos nuestro árbol. Su pista te espera con el duende." : attempted ? "Ya elegiste un árbol hoy. Mañana, a partir de las 00:00 de Ciudad de México, podrás elegir de nuevo." : "Un campo lleno de árboles y una sola elección al día. Muchos se parecen… mira bien antes de escoger.";
        $("[data-tree-choice]").hidden = true;
        treeDialog.showModal();
    }
    $("[data-tree-confirm]").addEventListener("click", () => {
        if (candidate === null || Number.isInteger(state.attempts[dayKey()]) || state.treeSolved) return;
        const selected = candidate; state.attempts[dayKey()] = selected;
        const correct = selected === content.correctTree;
        if (correct) { state.treeSolved = true; state.clues[forestIndex] = true; }
        save(); treeDialog.close(); refresh();
        if (correct) speak(content.conversations.forestClue);
        else speak([["sad", "Este árbol está precioso, pero no es el que vine a buscar…"], ["tender", "Mañana podremos mirar otra vez. Aquí te voy a estar esperando, cutie. Una elección al día, incluso después del 15. ♡"]]);
    });
    $("[data-tree-close]").addEventListener("click", () => treeDialog.close());
    $("[data-tree-zoom]").addEventListener("click", () => {
        const field = $("[data-tree-field]");
        const overview = field.dataset.overview !== "true";
        field.dataset.overview = String(overview);
        $("[data-tree-zoom]").textContent = overview ? "Acercar para escoger" : "Ver campo completo";
    });
    function handleAction(action) {
        if (action === "elf" || action === "cookie") talk();
        if (action === "tree") openTrees();
        if (action === "gift") revealGift(state.chapter);
        if (action === "stocking") showStocking();
    }
    const actions = Object.fromEntries(Array.from(root.querySelectorAll("[data-scene-action]"), (button) => {
        const action = button.dataset.sceneAction;
        button.addEventListener("click", () => handleAction(action));
        return [action, button];
    }));
    function renderActions() {
        const chapter = content.chapters[state.chapter];
        actions.elf.hidden = chapter.id === "window";
        actions.cookie.hidden = chapter.id !== "window";
        actions.tree.hidden = chapter.id !== "forest";
        actions.tree.textContent = state.treeSolved ? "Ver nuestro árbol" : "Escoger un árbol";
        actions.stocking.hidden = chapter.id !== "apartment";
        actions.gift.hidden = !state.clues[state.chapter] || !released(state.chapter);
        actions.gift.textContent = state.claimed[state.chapter] ? "Volver a ver mi regalo" : "Descubrir mi regalo";
        if (chapter.id === "apartment" && !actions.gift.hidden) prepareGiftImage();
        if (chapter.id === "forest" && !state.treeSolved && Number.isInteger(state.attempts[dayKey()])) notice("Ya hiciste tu elección de hoy. Mañana tendrás una nueva oportunidad. ♡");
        else if (!released(state.chapter)) notice(`Puedes seguir la pista desde ahora. ${giftOpeningMessage(content.chapters[state.chapter])}`);
        else notice("Toca al duende y explora los pequeños detalles. Esta Navidad está hecha para ti. ♡");
    }
    const hotspotData = {
        rooftop: [["elf", "Hablar con el duende de la azotea", 18, 7, 36, 69]],
        window: [["cookie", "Explorar las galletas de la ventana", 47, 59, 29, 17]],
        forest: [["tree", "Explorar los árboles", 0, 0, 100, 100]],
        apartment: [["elf", "Hablar con el duende junto al árbol", 40, 23, 32, 70], ["gift", "El regalo bajo el árbol", 25, 68, 17, 26], ["stocking", "La carta en la bota de la chimenea", 73, 26, 14, 34]]
    };
    const lightPositions = {
        rooftop: [[3,75],[13,79],[23,73],[33,79],[47,43],[66,28],[89,32]],
        window: [[10,18],[13,37],[10,57]],
        forest: [[1,18],[6,18],[12,17],[18,17],[25,16],[32,18],[40,17],[48,16],[56,17],[64,16],[72,16],[79,17],[86,18]],
        apartment: [[25,24],[27,34],[21,47],[32,40],[36,56],[28,67],[82,10],[87,9]]
    };
    function renderScene() {
        const chapter = content.chapters[state.chapter]; const scene = $("[data-advent-scene]");
        scene.dataset.scene = chapter.id; scene.setAttribute("aria-label", chapter.name);
        const sceneImage = $("[data-scene-image]");
        const images = { rooftop: "rooftop-full.webp", window: "window-full.webp", forest: "tree-field.webp", apartment: "apartment-full.webp" };
        const source = `assets/advent/${images[chapter.id]}`;
        if (sceneImage.getAttribute("src") !== source) sceneImage.src = source;
        $("[data-location-date]").textContent = `Regalo del ${chapter.day} de diciembre`;
        $("[data-location-title]").textContent = chapter.name; $("[data-location-copy]").textContent = chapter.description;
        const hotspots = $("[data-advent-hotspots]"); hotspots.replaceChildren();
        for (const [action, label, left, top, width, height] of hotspotData[chapter.id]) {
            const button = document.createElement("button"); button.type = "button"; button.className = "advent-hotspot"; button.dataset.action = action; button.setAttribute("aria-label", label);
            Object.assign(button.style, { left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` });
            button.addEventListener("click", () => handleAction(action)); hotspots.append(button);
        }
        const lights = $("[data-scene-lights]"); lights.replaceChildren();
        lightPositions[chapter.id].forEach(([left, top], index) => { const light = document.createElement("i"); light.style.left = `${left}%`; light.style.top = `${top}%`; light.style.setProperty("--light-delay", `${-index * .7}s`); lights.append(light); });
        renderActions();
    }
    const mapPlaces = {
        rooftop: { name: "Azotea", bounds: [12, 24, 18, 28] },
        window: { name: "Ventana", bounds: [33, 60, 15, 17] },
        forest: { name: "Granero", bounds: [79, 43, 18, 19] },
        apartment: { name: "En casa", bounds: [55, 71, 14, 23] }
    };
    function openChapter(index) {
        const chapter = content.chapters[index];
        if (!available(chapter)) {
            speak([["thinking", `Todavía estoy preparando este rincón. Ven a buscarme aquí a partir del ${chapter.clueDay} de diciembre. ♡`]]);
            return;
        }
        state.chapter = index; save(); renderScene();
        if (!locationDialog.open) locationDialog.showModal();
        root.dispatchEvent(new Event("advent:scene"));
        if (chapter.id === "forest") talk();
    }
    function renderChapters() {
        const places = $("[data-advent-chapters]");
        content.chapters.forEach((chapter, index) => {
            const place = mapPlaces[chapter.id];
            let button = places.children[index];
            if (!button) {
                button = document.createElement("button"); button.type = "button"; button.className = "advent-map-place"; button.dataset.chapter = chapter.id;
                button.setAttribute("aria-haspopup", "dialog");
                const [left, top, width, height] = place.bounds;
                Object.assign(button.style, { left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` });
                const tag = document.createElement("span"); tag.className = "advent-map-tag"; tag.setAttribute("aria-hidden", "true");
                const date = document.createElement("strong"); date.textContent = String(chapter.day).padStart(2, "0");
                const name = document.createElement("span"); name.textContent = place.name; tag.append(date, name); button.append(tag);
                button.addEventListener("click", () => openChapter(index)); places.append(button);
            }
            const unlocked = available(chapter);
            button.dataset.locked = String(!unlocked);
            button.setAttribute("aria-label", `${place.name}. Regalo del ${chapter.day} de diciembre. ${unlocked ? "Entrar" : `Disponible desde el ${chapter.clueDay} de diciembre`}`);
            const claimed = unlocked && state.claimed[index] && released(index);
            button.classList.toggle("is-claimed", claimed);
            button.classList.toggle("is-ready", unlocked && !claimed);
        });
    }
    $("[data-location-close]").addEventListener("click", () => locationDialog.close());
    locationDialog.addEventListener("close", () => root.dispatchEvent(new Event("advent:scene")));
    $("[data-map-zoom]").addEventListener("click", () => {
        const viewport = $("[data-map-viewport]");
        const zoom = viewport.dataset.zoom !== "on";
        const width = `${Math.min(1536, Math.max(1000, viewport.clientWidth * 1.35))}px`;
        viewport.style.setProperty("--map-zoom-width", width);
        cityImage.sizes = zoom ? width : citySizes;
        viewport.dataset.zoom = zoom ? "on" : "off";
        $("[data-map-zoom]").textContent = zoom ? "Ver ciudad completa" : "Acercar ciudad";
    });
    function refresh() {
        root.hidden = false;
        document.body.classList.add("advent-season-active");
        if (!available(content.chapters[state.chapter])) state.chapter = 0;
        renderChapters(); renderShelf();
        if (locationDialog.open) {
            if ($("[data-advent-scene]").dataset.scene === content.chapters[state.chapter].id) renderActions();
            else renderScene();
        }
        root.dispatchEvent(new Event("advent:render"));
    }
    let weatherIndex = 0;
    const weather = ["quiet", "flurries", "quiet", "gust", "flurries", "quiet"];
    window.setInterval(() => {
        if (root.hidden || document.hidden || !motionEnabled) return;
        const current = weather[++weatherIndex % weather.length];
        root.dataset.weather = current; $("[data-advent-scene]").dataset.weather = current;
    }, 11000);
    function setMotion(enabled) {
        motionEnabled = enabled; root.dataset.motion = enabled ? "on" : "off";
        $("[data-advent-motion]").setAttribute("aria-pressed", String(enabled)); $("[data-advent-motion]").textContent = enabled ? "Pausar movimiento" : "Activar movimiento";
        if (!enabled && typeTimer) finishTyping();
        if (!enabled && opening.open) finishOpening();
        root.dispatchEvent(new Event("advent:motion"));
    }
    $("[data-advent-motion]").addEventListener("click", () => setMotion(!motionEnabled));
    setMotion(motionEnabled);
    function greet() {
        if (state.welcomed || root.hidden || !document.body.classList.contains("site-entered")) return;
        state.welcomed = true; save();
    }
    document.addEventListener("maypage:december", () => { refresh(); greet(); });
    document.addEventListener("maypage:entered", greet);
    let lastDay = dayKey();
    window.setInterval(() => {
        const next = dayKey();
        if (next !== lastDay) {
            lastDay = next;
            const reopenField = treeDialog.open;
            if (reopenField) treeDialog.close();
            refresh();
            if (reopenField) openTrees();
            greet();
        }
    }, 1000);
    window.addEventListener("hashchange", greet);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
    refresh(); greet();
})();
