const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreElement = document.getElementById("score");
const robinStatus = document.getElementById("robin-status");

const tileSize = 40;
let score = 0;
let gameOver = false;
let audioInitialized = false;

// Web Audio API Synth Engine for Dark Gotham Music
let audioCtx;
function startGothamMusic() {
    if (audioInitialized) return;
    audioInitialized = true;
    
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    let tempo = 140; 
    let noteLength = 60 / tempo;

    // Dark, somber, but rhythmic bassline loop
    const bassline = [55, 55, 55, 55, 48, 48, 52, 52]; 
    let currentStep = 0;

    setInterval(() => {
        if (gameOver) return;
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        
        osc.type = 'sawtooth';
        // Convert MIDI note to frequency
        osc.frequency.setValueAtTime(440 * Math.pow(2, (bassline[currentStep] - 69) / 12), audioCtx.currentTime);
        
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + noteLength - 0.05);
        
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.start();
        osc.stop(audioCtx.currentTime + noteLength);
        
        currentStep = (currentStep + 1) % bassline.length;
    }, noteLength * 1000);
}

// 1 = Wall, 0 = Joker, 2 = Phone
const map = [
    [1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,1,0,0,0,0,1],
    [1,0,1,0,1,0,1,1,0,1],
    [1,0,1,0,2,0,0,1,0,1],
    [1,0,1,1,1,1,0,1,0,1],
    [1,0,0,0,0,1,0,0,0,1],
    [1,1,1,0,0,1,1,1,0,1],
    [1,0,0,0,0,2,0,1,0,1],
    [1,0,1,1,0,1,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1]
];

const bat = {
    x: 1 * tileSize,
    y: 1 * tileSize,
    dx: 0,
    dy: 0,
    emoji: "🦇"
};

const policeCars = [
    { x: 8 * tileSize, y: 1 * tileSize, isDisabled: false, disableTimer: 0, emoji: "🚨" },
    { x: 8 * tileSize, y: 8 * tileSize, isDisabled: false, disableTimer: 0, emoji: "🚓" }
];

let totalJokers = 0;
for (let r = 0; r < map.length; r++) {
    for (let c = 0; c < map[r].length; c++) {
        if (map[r][c] === 0) totalJokers++;
    }
}

// Input & Audio Trigger
window.addEventListener("keydown", e => {
    if (!audioInitialized) startGothamMusic();
    if (gameOver) return;
    
    let nextDx = 0;
    let nextDy = 0;

    if (e.key === "ArrowUp")    { nextDx = 0;  nextDy = -tileSize; }
    if (e.key === "ArrowDown")  { nextDx = 0;  nextDy = tileSize;  }
    if (e.key === "ArrowLeft")  { nextDx = -tileSize; nextDy = 0;  }
    if (e.key === "ArrowRight") { nextDx = tileSize;  nextDy = 0;  }

    let nextX = bat.x + nextDx;
    let nextY = bat.y + nextDy;
    let gridX = Math.floor(nextX / tileSize);
    let gridY = Math.floor(nextY / tileSize);

    if (map[gridY] && map[gridY][gridX] !== 1) {
        bat.dx = nextDx;
        bat.dy = nextDy;
    }
});

function moveBat() {
    let nextX = bat.x + bat.dx;
    let nextY = bat.y + bat.dy;
    let gridX = Math.floor(nextX / tileSize);
    let gridY = Math.floor(nextY / tileSize);

    if (map[gridY] && map[gridY][gridX] !== 1) {
        bat.x = nextX;
        bat.y = nextY;
    }

    // Eat Joker 🃏
    if (map[gridY] && map[gridY][gridX] === 0) {
        map[gridY][gridX] = -1; 
        score += 10;
        scoreElement.textContent = score;
        
        if (score === totalJokers * 10) {
            endGame(true);
        }
    }

    // Collect Phone 📱 (Summon Robin)
    if (map[gridY] && map[gridY][gridX] === 2) {
        map[gridY][gridX] = -1; 
        summonRobin();
    }
}

function summonRobin() {
    // Find an active cop to disable
    let targetCop = policeCars.find(car => !car.isDisabled);
    // If both are already active or disabled, just pick the first one
    if (!targetCop) targetCop = policeCars[0]; 

    targetCop.isDisabled = true;
    targetCop.disableTimer = 10; // 10 seconds
    robinStatus.textContent = "ROBIN ACTIVE: COP BUSTED!";
    robinStatus.style.color = "#00ff00";

    let countdown = setInterval(() => {
        if (gameOver) {
            clearInterval(countdown);
            return;
        }
        targetCop.disableTimer--;
        if (targetCop.disableTimer <= 0) {
            targetCop.isDisabled = false;
            robinStatus.textContent = "ROBIN ASSIST: READY";
            robinStatus.style.color = "#ffaa00";
            clearInterval(countdown);
        } else {
            robinStatus.textContent = `ROBIN ACTIVE: (${targetCop.disableTimer}s left)`;
        }
    }, 1000);
}

function movePolice() {
    policeCars.forEach(car => {
        if (car.isDisabled) return; // Skip movement if Robin took them down

        const directions = [
            {x: 0, y: -tileSize}, {x: 0, y: tileSize},
            {x: -tileSize, y: 0}, {x: tileSize, y: 0}
        ];
        
        let validMoves = [];
        directions.forEach(dir => {
            let nextX = car.x + dir.x;
            let nextY = car.y + dir.y;
            let gridX = Math.floor(nextX / tileSize);
            let gridY = Math.floor(nextY / tileSize);
            
            if (map[gridY] && map[gridY][gridX] !== 1) {
                validMoves.push(dir);
            }
        });
        
        if (validMoves.length > 0) {
            let chosen = validMoves[Math.floor(Math.random() * validMoves.length)];
            car.x += chosen.x;
            car.y += chosen.y;
        }

        // Check Collision with Bat
        if (car.x === bat.x && car.y === bat.y) {
            endGame(false);
        }
    });
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Map
    for (let r = 0; r < map.length; r++) {
        for (let c = 0; c < map[r].length; c++) {
            if (map[r][c] === 1) {
                // Polluted, grimy concrete blocks
                ctx.fillStyle = "#1a1313"; 
                ctx.fillRect(c * tileSize, r * tileSize, tileSize, tileSize);
                ctx.strokeStyle = "#2b0000";
                ctx.strokeRect(c * tileSize, r * tileSize, tileSize, tileSize);
            } else if (map[r][c] === 0) {
                ctx.font = "20px Arial";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("🃏", c * tileSize + tileSize/2, r * tileSize + tileSize/2);
            } else if (map[r][c] === 2) {
                ctx.font = "20px Arial";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("📱", c * tileSize + tileSize/2, r * tileSize + tileSize/2);
            }
        }
    }

    // Draw Bat
    ctx.font = "26px Arial";
    ctx.fillText(bat.emoji, bat.x + tileSize/2, bat.y + tileSize/2);

    // Draw Police
    policeCars.forEach(car => {
        if (car.isDisabled) {
            // Robin dynamic: draw a green bird emoji over the knocked out cop
            ctx.font = "24px Arial";
            ctx.fillText("🦅", car.x + tileSize/2, car.y + tileSize/2);
        } else {
            ctx.font = "26px Arial";
            ctx.fillText(car.emoji, car.x + tileSize/2, car.y + tileSize/2);
        }
    });
}

function endGame(win) {
    gameOver = true;
    
    ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.fillStyle = win ? "#00ffaa" : "#ff0000";
    ctx.font = "24px 'Courier New'";
    ctx.textAlign = "center";
    
    if (win) {
        ctx.fillText("Gotham is safe", canvas.width / 2, canvas.height / 2 - 15);
        ctx.fillText("for now...", canvas.width / 2, canvas.height / 2 + 15);
    } else {
        ctx.fillText("BUSTED!", canvas.width / 2, canvas.height / 2);
    }
}

// Control Ticks
const gameLoopInterval = setInterval(() => {
    moveBat();
    draw();
}, 200);

const policeLoopInterval = setInterval(() => {
    if(!gameOver) {
        movePolice();
    }
}, 350);