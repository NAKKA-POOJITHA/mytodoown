/* ==========================================
   QUESTLOG - INTERACTIVE GAME SYSTEM
   ========================================== */

// --- Default Game Classes & seeds ---
const HERO_CLASSES = ["Warrior", "Mage", "Rogue", "Cleric", "Paladin", "Ranger", "Sorcerer"];
const ADVENTURER_SEEDS = [
    "Felix", "Gideon", "Jasper", "Luna", "Nova", "Aria", "Leo", 
    "Chloe", "Milo", "Kaelen", "Freya", "Bane", "Valkyrie", "Eldrin"
];

// --- XP and Gold Reward Rules ---
const REWARD_TIERS = {
    trivial: { xp: 10, gold: 3, label: "Trivial" },
    common: { xp: 25, gold: 8, label: "Common" },
    heroic: { xp: 50, gold: 20, label: "Heroic" }
};

// --- Application State ---
let gameState = {
    heroName: "Sir Todo",
    heroClass: "Warrior",
    avatarSeed: "Felix",
    level: 1,
    xp: 0,
    gold: 0,
    quests: [],
    rewardText: "Treat myself to a favorite movie"
};

// --- DOM Elements ---
const victoryCanvas = document.getElementById("victoryCanvas");
const ctx = victoryCanvas.getContext("2d");

const avatarFrame = document.getElementById("avatarFrame");
const avatarImg = document.getElementById("avatarImg");
const heroNameInput = document.getElementById("heroNameInput");
const heroClassDisplay = document.getElementById("heroClassDisplay");
const levelDisplay = document.getElementById("levelDisplay");
const goldDisplay = document.getElementById("goldDisplay");
const xpProgressBar = document.getElementById("xpProgressBar");
const xpTextDisplay = document.getElementById("xpTextDisplay");

const rewardInput = document.getElementById("rewardInput");
const addQuestForm = document.getElementById("addQuestForm");
const questTextInput = document.getElementById("questTextInput");
const questList = document.getElementById("questList");
const emptyState = document.getElementById("emptyState");
const completionRatio = document.getElementById("completionRatio");

const rewardVault = document.getElementById("rewardVault");
const chestContainer = document.getElementById("chestContainer");
const chestGraphic = document.getElementById("chestGraphic");
const vaultStatusTitle = document.getElementById("vaultStatusTitle");
const vaultStatusDesc = document.getElementById("vaultStatusDesc");
const rewardRevealCard = document.getElementById("rewardRevealCard");
const unlockedRewardDisplay = document.getElementById("unlockedRewardDisplay");
const resetDayBtn = document.getElementById("resetDayBtn");

// --- Canvas Particle Engine Variables ---
let particles = [];
let animationFrameId = null;

// --- Initialize App ---
document.addEventListener("DOMContentLoaded", () => {
    loadGameState();
    setupEventListeners();
    resizeCanvas();
    renderAll();
});

// --- Setup Event Listeners ---
function setupEventListeners() {
    // Resize victory canvas on window resize
    window.addEventListener("resize", resizeCanvas);

    // Profile updates
    heroNameInput.addEventListener("input", (e) => {
        gameState.heroName = e.target.value;
        saveGameState();
    });

    avatarFrame.addEventListener("click", rotateHeroClassAndAvatar);

    // Reward Input sync
    rewardInput.addEventListener("input", (e) => {
        gameState.rewardText = e.target.value;
        saveGameState();
        if (isVaultUnlocked()) {
            unlockedRewardDisplay.textContent = gameState.rewardText || "A mysterious treasure...";
        }
    });

    // Form submit for new quests
    addQuestForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const questText = questTextInput.value.trim();
        const difficulty = document.querySelector('input[name="difficulty"]:checked').value;
        
        if (questText) {
            addQuest(questText, difficulty);
            questTextInput.value = "";
            questTextInput.focus();
        }
    });

    // Reset Day button (Rest at Tavern)
    resetDayBtn.addEventListener("click", restAtTavern);

    // Custom Chest Shake on Click (If Locked)
    chestContainer.addEventListener("click", () => {
        if (!isVaultUnlocked()) {
            // Trigger temporary CSS shake
            const svg = chestGraphic.querySelector(".chest-svg");
            svg.classList.remove("locked");
            void svg.offsetWidth; // Trigger reflow
            svg.classList.add("locked");
            
            // Add a temporary bump shake class
            chestContainer.style.animation = "chest-shake 0.4s ease";
            setTimeout(() => {
                chestContainer.style.animation = "";
            }, 400);
        }
    });
}

// --- Game State Helpers ---
function loadGameState() {
    const saved = localStorage.getItem("questlog_state");
    if (saved) {
        try {
            gameState = { ...gameState, ...JSON.parse(saved) };
        } catch (e) {
            console.error("Failed to load saved state", e);
        }
    }
}

function saveGameState() {
    localStorage.setItem("questlog_state", JSON.stringify(gameState));
}

// --- Render Core Functions ---
// --- Render Core Functions ---
function renderAll() {
    // Render profile details
    heroNameInput.value = gameState.heroName;
    heroClassDisplay.textContent = gameState.heroClass;
    avatarImg.src = `https://api.dicebear.com/7.x/adventurer/svg?seed=${gameState.avatarSeed}`;
    updateHeaderStats();

    // Render Reward input state
    rewardInput.value = gameState.rewardText;

    // Render Quest Log
    renderQuestList();

    // Render Vault / Chest Status
    updateVaultStatus();
}

function updateHeaderStats() {
    levelDisplay.textContent = gameState.level;
    goldDisplay.textContent = gameState.gold;

    // Render XP
    const xpNeeded = getXpNeededForLevel(gameState.level);
    const xpPercent = Math.min(100, (gameState.xp / xpNeeded) * 100);
    xpProgressBar.style.width = `${xpPercent}%`;
    xpTextDisplay.textContent = `${gameState.xp} / ${xpNeeded} XP`;
}

function getXpNeededForLevel(lvl) {
    return lvl * 100;
}

// --- Rotate Avatar Class & Seed ---
function rotateHeroClassAndAvatar() {
    // Rotate class
    const currentClassIdx = HERO_CLASSES.indexOf(gameState.heroClass);
    const nextClassIdx = (currentClassIdx + 1) % HERO_CLASSES.length;
    gameState.heroClass = HERO_CLASSES[nextClassIdx];
    
    // Choose random avatar seed (excluding currently chosen seed to ensure visual change)
    let newSeed = gameState.avatarSeed;
    while (newSeed === gameState.avatarSeed) {
        newSeed = ADVENTURER_SEEDS[Math.floor(Math.random() * ADVENTURER_SEEDS.length)];
    }
    gameState.avatarSeed = newSeed;

    // Play visual pop on avatar click
    avatarFrame.style.transform = "scale(0.9)";
    setTimeout(() => {
        avatarFrame.style.transform = "";
        renderAll();
    }, 150);

    saveGameState();
}

// --- Quest Log logic ---
function renderQuestList() {
    questList.innerHTML = "";
    
    if (gameState.quests.length === 0) {
        emptyState.style.display = "flex";
        completionRatio.textContent = "0/0 Completed";
        return;
    }
    
    emptyState.style.display = "none";
    
    gameState.quests.forEach(quest => {
        const li = document.createElement("li");
        li.className = `quest-item ${quest.completed ? "completed" : ""}`;
        li.dataset.id = quest.id;
        
        const tier = REWARD_TIERS[quest.difficulty];
        
        li.innerHTML = `
            <div class="quest-item-left">
                <label class="checkbox-container">
                    <input type="checkbox" class="quest-check" ${quest.completed ? "checked" : ""}>
                    <div class="shield-checkbox">
                        <i class="fa-solid fa-check"></i>
                    </div>
                </label>
                <div class="quest-text-wrapper">
                    <span class="quest-title">${escapeHTML(quest.text)}</span>
                    <div class="quest-meta">
                        <span class="diff-badge ${quest.difficulty}">${tier.label}</span>
                        <span class="reward-info">
                            <i class="fa-solid fa-crown text-purple"></i> +${tier.xp} XP 
                            <i class="fa-solid fa-coins text-gold" style="margin-left: 4px;"></i> +${tier.gold} G
                        </span>
                    </div>
                </div>
            </div>
            <button class="btn-delete" title="Abandon Quest">
                <i class="fa-solid fa-skull"></i>
            </button>
        `;
        
        // Listeners for checking/deleting
        const checkbox = li.querySelector(".quest-check");
        checkbox.addEventListener("change", (e) => toggleQuestComplete(quest.id, e.target.checked, e));
        
        const deleteBtn = li.querySelector(".btn-delete");
        deleteBtn.addEventListener("click", () => deleteQuest(quest.id));
        
        questList.appendChild(li);
    });
    
    updateQuestRatio();
}

function updateQuestRatio() {
    const completedCount = gameState.quests.filter(q => q.completed).length;
    completionRatio.textContent = `${completedCount}/${gameState.quests.length} Completed`;
}

function addQuest(text, difficulty) {
    const newQuest = {
        id: Date.now(),
        text: text,
        difficulty: difficulty,
        completed: false
    };
    
    gameState.quests.push(newQuest);
    saveGameState();
    renderAll();
    
    // Auto-scroll list to see new item
    const lastItem = questList.lastElementChild;
    if (lastItem) {
        lastItem.scrollIntoView({ behavior: "smooth" });
    }
}

function toggleQuestComplete(id, isCompleted, event) {
    const quest = gameState.quests.find(q => q.id === id);
    if (!quest) return;
    
    quest.completed = isCompleted;
    const tier = REWARD_TIERS[quest.difficulty];
    
    // Update the visual list item state immediately (smooth transitions)
    const questItem = document.querySelector(`.quest-item[data-id="${id}"]`);
    if (questItem) {
        if (isCompleted) {
            questItem.classList.add("completed");
        } else {
            questItem.classList.remove("completed");
        }
    }
    
    if (isCompleted) {
        // Gain rewards
        adjustStats(tier.xp, tier.gold);
        // Trigger floating rewards near the checkbox
        if (event && event.target) {
            triggerFloatingText(event.target, `+${tier.xp} XP`, "xp");
            setTimeout(() => {
                triggerFloatingText(event.target, `+${tier.gold} Gold`, "gold", 20);
            }, 250);
        }
    } else {
        // Lose rewards (anti-cheat logic)
        adjustStats(-tier.xp, -tier.gold);
        if (event && event.target) {
            triggerFloatingText(event.target, `-${tier.xp} XP`, "xp-loss");
        }
    }
    
    saveGameState();
    updateHeaderStats();
    updateQuestRatio();
    updateVaultStatus();
}

function deleteQuest(id) {
    const questIndex = gameState.quests.findIndex(q => q.id === id);
    if (questIndex === -1) return;
    
    const quest = gameState.quests[questIndex];
    
    // If completed, let's keep the gold/XP already earned, but remove quest
    gameState.quests.splice(questIndex, 1);
    saveGameState();
    renderAll();
}

function adjustStats(xpDelta, goldDelta) {
    // Add gold, keep positive
    gameState.gold = Math.max(0, gameState.gold + goldDelta);
    
    // Adjust XP
    gameState.xp += xpDelta;
    
    // Handle level ups
    let xpNeeded = getXpNeededForLevel(gameState.level);
    while (gameState.xp >= xpNeeded) {
        gameState.xp -= xpNeeded;
        gameState.level++;
        xpNeeded = getXpNeededForLevel(gameState.level);
        triggerLevelUpOverlay();
    }
    
    // Keep XP positive (if user unchecked something, don't drop level, just keep XP at min 0)
    if (gameState.xp < 0) {
        gameState.xp = 0;
    }
}

// --- Vault / Reward Unlock Mechanism ---
function isVaultUnlocked() {
    return gameState.quests.length > 0 && gameState.quests.every(q => q.completed);
}

function updateVaultStatus() {
    const unlocked = isVaultUnlocked();
    const svg = chestGraphic.querySelector(".chest-svg");
    
    if (unlocked) {
        // Adjust SVG classes
        svg.classList.remove("locked");
        svg.classList.add("unlocked");
        rewardVault.classList.add("vault-unlocked");
        
        // Adjust details frame
        vaultStatusTitle.style.display = "none";
        vaultStatusDesc.style.display = "none";
        rewardRevealCard.style.display = "flex";
        
        // Update reward label
        unlockedRewardDisplay.textContent = gameState.rewardText || "A mysterious treasure...";
        
        // Trigger particle celebration if we just completed it!
        // (Use a simple state checker so it doesn't loop infinitely on every re-render)
        if (!rewardVault.dataset.celebrated || rewardVault.dataset.celebrated === "false") {
            rewardVault.dataset.celebrated = "true";
            triggerConfettiExplosion();
        }
    } else {
        svg.classList.remove("unlocked");
        svg.classList.add("locked");
        rewardVault.classList.remove("vault-unlocked");
        
        vaultStatusTitle.style.display = "block";
        vaultStatusDesc.style.display = "block";
        rewardRevealCard.style.display = "none";
        
        rewardVault.dataset.celebrated = "false";
    }
}

// --- Rest at Tavern (Start New Day) ---
function restAtTavern() {
    // Real daily logging behavior: keep incomplete quests, clear complete quests
    const completedQuests = gameState.quests.filter(q => q.completed);
    
    if (completedQuests.length === 0) {
        alert("You haven't completed any quests yet today! Rest is only earned after victory.");
        return;
    }
    
    const confirmRest = confirm(`Resting at the tavern will archive your ${completedQuests.length} completed quest(s) and start a new day. Proceed?`);
    if (confirmRest) {
        // Keep incomplete quests
        gameState.quests = gameState.quests.filter(q => !q.completed);
        saveGameState();
        renderAll();
        
        // Trigger small fade-in/reset animations
        rewardVault.style.transform = "scale(0.95)";
        setTimeout(() => {
            rewardVault.style.transform = "";
        }, 200);
    }
}

// --- Custom Floating Gains Animation in JS ---
function triggerFloatingText(targetEl, text, type, yOffset = 0) {
    const rect = targetEl.getBoundingClientRect();
    const x = rect.left + rect.width / 2 + window.scrollX;
    const y = rect.top + window.scrollY - 10 - yOffset;
    
    const span = document.createElement("span");
    span.className = `floating-gain ${type}`;
    span.textContent = text;
    span.style.left = `${x}px`;
    span.style.top = `${y}px`;
    
    // Override color values based on custom types
    if (type === "gold") {
        span.classList.add("gold");
    } else if (type === "xp-loss") {
        span.style.color = "var(--color-danger)";
        span.style.textShadow = "0 0 6px rgba(255, 71, 126, 0.8)";
    }
    
    document.body.appendChild(span);
    
    // Automatically clean up after animation completes
    setTimeout(() => {
        span.remove();
    }, 1000);
}

// --- Level Up visual pop ---
function triggerLevelUpOverlay() {
    // Play level up sound (visual only for now)
    const originalBorder = avatarFrame.style.boxShadow;
    avatarFrame.style.boxShadow = "0 0 35px var(--color-gold), inset 0 0 20px var(--color-gold)";
    avatarFrame.style.transform = "scale(1.2) rotate(15deg)";
    
    // Floating level up text
    triggerFloatingText(avatarFrame, "LEVEL UP!", "gold");
    
    setTimeout(() => {
        avatarFrame.style.boxShadow = originalBorder;
        avatarFrame.style.transform = "";
    }, 800);
}

// --- Canvas Confetti Particle Engine ---
function resizeCanvas() {
    victoryCanvas.width = window.innerWidth;
    victoryCanvas.height = window.innerHeight;
}

class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 6 + 4;
        
        // Spread outward from the source
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 8 + 4;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed - (Math.random() * 5 + 3); // upward bias
        
        this.gravity = 0.22;
        this.friction = 0.97;
        this.alpha = 1;
        this.decay = Math.random() * 0.015 + 0.01;
        
        // Fun RPG themed colors
        const colors = [
            "rgba(255, 215, 0, ",  // Gold
            "rgba(0, 245, 212, ",  // Turquoise
            "rgba(157, 78, 223, ", // Purple
            "rgba(243, 240, 255, "  // White
        ];
        this.colorPrefix = colors[Math.floor(Math.random() * colors.length)];
        this.rotation = Math.random() * 360;
        this.rotationSpeed = Math.random() * 10 - 5;
    }
    
    update() {
        this.vx *= this.friction;
        this.vy *= this.friction;
        this.vy += this.gravity;
        this.x += this.vx;
        this.y += this.vy;
        this.alpha -= this.decay;
        this.rotation += this.rotationSpeed;
    }
    
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation * Math.PI / 180);
        ctx.fillStyle = this.colorPrefix + this.alpha + ")";
        
        // Draw star or square
        ctx.beginPath();
        if (Math.random() > 0.5) {
            // Square/Confetti piece
            ctx.fillRect(-this.size/2, -this.size/2, this.size, this.size);
        } else {
            // Draw diamond
            ctx.moveTo(0, -this.size);
            ctx.lineTo(this.size, 0);
            ctx.lineTo(0, this.size);
            ctx.lineTo(-this.size, 0);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }
}

function triggerConfettiExplosion() {
    // Get chest position in viewport space to fire confetti from
    const rect = chestContainer.getBoundingClientRect();
    const sourceX = rect.left + rect.width / 2;
    const sourceY = rect.top + rect.height / 2;
    
    // Spawn particles
    for (let i = 0; i < 180; i++) {
        particles.push(new Particle(sourceX, sourceY));
    }
    
    // Start animation loop if not running
    if (!animationFrameId) {
        animateParticles();
    }
}

function animateParticles() {
    ctx.clearRect(0, 0, victoryCanvas.width, victoryCanvas.height);
    
    // Filter and update active particles
    particles = particles.filter(p => p.alpha > 0);
    
    particles.forEach(p => {
        p.update();
        p.draw();
    });
    
    if (particles.length > 0) {
        animationFrameId = requestAnimationFrame(animateParticles);
    } else {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
        ctx.clearRect(0, 0, victoryCanvas.width, victoryCanvas.height);
    }
}

// --- Security Helper ---
function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}
