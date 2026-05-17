const allMaps = [
    "Ascent", "Breeze", "Lotus", "Split", "Pearl",
    "Haven", "Fracture", "Bind", "Abyss", "Corrode", "Sunset"
];

const defaultPool = [
    "Ascent", "Breeze", "Lotus", "Split", "Pearl", "Haven", "Fracture"
];

const agentsByClass = {
    Duelists:    ["jett", "raze", "reyna", "phoenix", "neon", "iso", "yoru", "waylay"],
    Controllers: ["astra", "brimstone", "clove", "harbor", "omen", "viper"],
    Initiators:  ["breach", "fade", "gekko", "kayo", "skye", "sova", "tejo"],
    Sentinels:   ["chamber", "cypher", "deadlock", "killjoy", "sage", "vyse", "miks", "veto"]
};

let mapPool   = JSON.parse(localStorage.getItem("mapPool")) || defaultPool;
let comps     = migrateComps(JSON.parse(localStorage.getItem("comps")) || {});
let bannedMap = localStorage.getItem("bannedMap") || "";
let currentMap  = null;
let activePlayer = 1;

// Migrate old array-format comps to player-keyed objects {1: agent, 2: agent, ...}
function migrateComps(raw) {
    const out = {};
    for (const [map, comp] of Object.entries(raw)) {
        if (Array.isArray(comp)) {
            const obj = {};
            comp.forEach((agent, i) => { if (agent) obj[i + 1] = agent; });
            out[map] = obj;
        } else {
            out[map] = comp || {};
        }
    }
    return out;
}

function capitalize(word) {
    return word.charAt(0).toUpperCase() + word.slice(1);
}

function saveComps() {
    localStorage.setItem("comps", JSON.stringify(comps));
}

// Returns index of first empty player slot (1-5), or 1 if all filled
function nextEmptySlot(comp) {
    for (let i = 1; i <= 5; i++) {
        if (!comp[i]) return i;
    }
    return 1;
}

// ── Page init ────────────────────────────────────────────────
if (document.getElementById("map-list"))            renderBuilder();
if (document.getElementById("saved-comps-container")) renderSavedComps();
if (document.getElementById("settings-maps"))       renderSettings();

// ── Builder ──────────────────────────────────────────────────
function renderBuilder() {
    const mapList      = document.getElementById("map-list");
    const banSelect    = document.getElementById("ban-select");
    const agentSections = document.getElementById("agent-sections");

    // Map buttons
    mapList.innerHTML = "";
    mapPool.forEach(map => {
        const btn = document.createElement("button");
        btn.classList.add("map-btn");
        btn.innerText = map;
        btn.addEventListener("click", () => {
            currentMap = map;
            document.querySelectorAll(".map-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            document.getElementById("current-map").innerText = map;
            activePlayer = nextEmptySlot(comps[currentMap] || {});
            renderPlayerSlots();
            updateBorders();
        });
        mapList.appendChild(btn);
    });

    // Ban dropdown
    banSelect.innerHTML = `<option value="">None</option>`;
    mapPool.forEach(map => {
        const opt = document.createElement("option");
        opt.value = map;
        opt.innerText = map;
        if (map === bannedMap) opt.selected = true;
        banSelect.appendChild(opt);
    });
    banSelect.addEventListener("change", () => {
        bannedMap = banSelect.value;
        localStorage.setItem("bannedMap", bannedMap);
    });

    // Agent grid
    agentSections.innerHTML = "";
    Object.entries(agentsByClass).forEach(([role, agents]) => {
        const section = document.createElement("div");
        section.classList.add("agent-section");
        section.innerHTML = `<h2>${role}</h2><div class="agent-grid"></div>`;
        const grid = section.querySelector(".agent-grid");

        agents.forEach(agent => {
            const card = document.createElement("div");
            card.classList.add("agent-card");
            card.dataset.agent = agent;
            card.innerHTML = `
                <img src="agents/${agent}.png" alt="${capitalize(agent)}">
                <div class="agent-name">${capitalize(agent)}</div>
            `;
            card.addEventListener("click", () => handleAgentClick(agent));
            grid.appendChild(card);
        });

        agentSections.appendChild(section);
    });

    // Show empty player slots on load
    renderPlayerSlots();
}

function handleAgentClick(agent) {
    if (!currentMap) {
        alert("Select a map first");
        return;
    }

    const comp = comps[currentMap] || {};

    if (comp[activePlayer] === agent) {
        // Clicking the same agent on the active slot removes it
        delete comp[activePlayer];
    } else {
        // Remove this agent from any other slot it might already occupy
        for (const p in comp) {
            if (comp[p] === agent) delete comp[p];
        }
        comp[activePlayer] = agent;
        // Auto-advance to next empty slot
        activePlayer = nextEmptySlot(comp);
    }

    comps[currentMap] = comp;
    saveComps();
    renderPlayerSlots();
    updateBorders();
}

// Render 5 player slot cards
function renderPlayerSlots() {
    const container = document.getElementById("player-slots");
    if (!container) return;

    container.innerHTML = "";
    const comp = currentMap ? (comps[currentMap] || {}) : {};

    for (let i = 1; i <= 5; i++) {
        const slot = document.createElement("div");
        slot.classList.add("player-slot");
        if (i === activePlayer) slot.classList.add("active");

        const agent = comp[i];
        slot.innerHTML = `
            <div class="player-num">P${i}</div>
            ${agent
                ? `<img src="agents/${agent}.png" alt="${capitalize(agent)}">
                   <div class="player-agent-name">${capitalize(agent)}</div>`
                : `<div class="player-empty">—</div>`
            }
        `;

        slot.addEventListener("click", () => {
            activePlayer = i;
            document.querySelectorAll(".player-slot").forEach(s => s.classList.remove("active"));
            slot.classList.add("active");
        });

        container.appendChild(slot);
    }
}

function updateBorders() {
    const comp = currentMap ? (comps[currentMap] || {}) : {};
    const assigned = new Set(Object.values(comp));
    document.querySelectorAll(".agent-card").forEach(card => {
        card.classList.toggle("selected", assigned.has(card.dataset.agent));
    });
}

// ── Saved Comps ──────────────────────────────────────────────
function renderSavedComps() {
    const container = document.getElementById("saved-comps-container");

    mapPool.forEach(map => {
        const comp = comps[map] || {};
        const card = document.createElement("div");
        card.classList.add("saved-comp");

        let agentsHtml = "";
        for (let i = 1; i <= 5; i++) {
            const agent = comp[i];
            agentsHtml += `
                <div class="saved-player">
                    <div class="saved-player-num">P${i}</div>
                    ${agent
                        ? `<img src="agents/${agent}.png" alt="${capitalize(agent)}">
                           <div class="saved-agent-name">${capitalize(agent)}</div>`
                        : `<div class="saved-empty">—</div>`
                    }
                </div>
            `;
        }

        card.innerHTML = `
            <h2>${map}${map === bannedMap ? ' <span class="banned-label">(BANNED)</span>' : ''}</h2>
            <div class="saved-agents">${agentsHtml}</div>
        `;

        container.appendChild(card);
    });
}

// ── Settings ─────────────────────────────────────────────────
function renderSettings() {
    const container = document.getElementById("settings-maps");

    allMaps.forEach(map => {
        const div = document.createElement("div");
        div.classList.add("setting-map");
        const checked = mapPool.includes(map) ? "checked" : "";
        div.innerHTML = `
            <input type="checkbox" ${checked} id="${map}">
            <label for="${map}">${map}</label>
        `;
        const checkbox = div.querySelector("input");
        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                mapPool.push(map);
            } else {
                mapPool = mapPool.filter(m => m !== map);
            }
            localStorage.setItem("mapPool", JSON.stringify(mapPool));
        });
        container.appendChild(div);
    });
}
