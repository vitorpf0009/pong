
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const playerScoreEl = document.getElementById("playerScore");
const cpuScoreEl = document.getElementById("cpuScore");
const playerPositionEl = document.getElementById("playerPosition");
const cpuPositionEl = document.getElementById("cpuPosition");
const mqttStatusEl = document.getElementById("mqttStatus");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const paddle = { width: 12, height: 100, x: 25, y: HEIGHT / 2 - 50, speed: 420 };
const cpu    = { width: 12, height: 100, x: WIDTH - 37, y: HEIGHT / 2 - 50, speed: 300 };
const ball   = { x: WIDTH / 2, y: HEIGHT / 2, size: 12, speedX: 300, speedY: 180 };

let playerScore = 0;
let cpuScore = 0;
let running = false;

// Posições vindas do ESP32 (0–1), null = não conectado
let esp32Player = null;
let esp32Cpu = null;

// --- Teclado (fallback) ---
const keys = {};
window.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;
    if (["ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
});
window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });

// --- MQTT ---
let mqttClient = null;

document.getElementById("mqttConnect").onclick = () => {
    const url = document.getElementById("brokerUrl").value.trim();
    if (mqttClient) {
        mqttClient.end(true);
        mqttClient = null;
    }
    connectMQTT(url);
};

function connectMQTT(url) {
    mqttStatusEl.textContent = "Conectando...";
    mqttStatusEl.style.color = "#f0c040";

    mqttClient = mqtt.connect(url);

    mqttClient.on("connect", () => {
        mqttStatusEl.textContent = "Conectado";
        mqttStatusEl.style.color = "#39ff88";
        mqttClient.subscribe("pong/player");
        mqttClient.subscribe("pong/cpu");
    });

    mqttClient.on("message", (topic, message) => {
        // ESP32 publica valor ADC 0–4095
        const raw = parseInt(message.toString());
        if (isNaN(raw)) return;
        const normalized = Math.max(0, Math.min(1, raw / 4095));

        if (topic === "pong/player") {
            esp32Player = normalized;
            playerPositionEl.textContent = `${Math.round(normalized * 100)}%`;
        } else if (topic === "pong/cpu") {
            esp32Cpu = normalized;
            cpuPositionEl.textContent = `${Math.round(normalized * 100)}%`;
        }
    });

    mqttClient.on("error", () => {
        mqttStatusEl.textContent = "Erro";
        mqttStatusEl.style.color = "#ff4444";
    });

    mqttClient.on("close", () => {
        mqttStatusEl.textContent = "Desconectado";
        mqttStatusEl.style.color = "";
        esp32Player = null;
        esp32Cpu = null;
    });
}

// --- Jogo ---
document.getElementById("startButton").onclick = () => {
    if (playerScore >= 5 || cpuScore >= 5) {
        playerScore = 0;
        cpuScore = 0;
        updateScore();
        resetBall();
    }
    running = true;
};

document.getElementById("pauseButton").onclick = () => { running = false; };

function updateScore() {
    playerScoreEl.textContent = playerScore;
    cpuScoreEl.textContent = cpuScore;
}

function resetBall(direction = 1) {
    ball.x = WIDTH / 2;
    ball.y = HEIGHT / 2;
    ball.speedX = 300 * direction;
    ball.speedY = (Math.random() * 240) - 120;
}

function movePlayer(dt) {
    if (esp32Player !== null) {
        // Potenciômetro define posição absoluta
        paddle.y = esp32Player * (HEIGHT - paddle.height);
    } else {
        if (keys["w"] || keys["arrowup"])   paddle.y -= paddle.speed * dt;
        if (keys["s"] || keys["arrowdown"]) paddle.y += paddle.speed * dt;
    }
    paddle.y = Math.max(0, Math.min(HEIGHT - paddle.height, paddle.y));
}

function moveCPU(dt) {
    if (esp32Cpu !== null) {
        // Potenciômetro define posição absoluta
        cpu.y = esp32Cpu * (HEIGHT - cpu.height);
    } else {
        if (cpu.y + cpu.height / 2 < ball.y) cpu.y += cpu.speed * dt;
        else                                  cpu.y -= cpu.speed * dt;
    }
    cpu.y = Math.max(0, Math.min(HEIGHT - cpu.height, cpu.y));
}

function update(dt) {
    if (!running) return;

    movePlayer(dt);
    moveCPU(dt);

    ball.x += ball.speedX * dt;
    ball.y += ball.speedY * dt;

    if (ball.y <= 0 || ball.y + ball.size >= HEIGHT) ball.speedY *= -1;

    if (
        ball.x <= paddle.x + paddle.width &&
        ball.x + ball.size >= paddle.x &&
        ball.y + ball.size >= paddle.y &&
        ball.y <= paddle.y + paddle.height &&
        ball.speedX < 0
    ) ball.speedX *= -1.05;

    if (
        ball.x + ball.size >= cpu.x &&
        ball.x <= cpu.x + cpu.width &&
        ball.y + ball.size >= cpu.y &&
        ball.y <= cpu.y + cpu.height &&
        ball.speedX > 0
    ) ball.speedX *= -1.05;

    if (ball.x + ball.size < 0) {
        cpuScore++;
        updateScore();
        running = false;
        if (cpuScore < 5) resetBall(-1);
    }

    if (ball.x > WIDTH) {
        playerScore++;
        updateScore();
        running = false;
        if (playerScore < 5) resetBall(1);
    }

    if (playerScore >= 5 || cpuScore >= 5) running = false;
}

function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = "#46515b";
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2, 0);
    ctx.lineTo(WIDTH / 2, HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#39ff88";
    ctx.fillRect(paddle.x, paddle.y, paddle.width, paddle.height);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cpu.x, cpu.y, cpu.width, cpu.height);

    ctx.fillStyle = "#39ff88";
    ctx.fillRect(ball.x, ball.y, ball.size, ball.size);

    if (!running) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "24px Arial";
        ctx.textAlign = "center";
        const msg = playerScore >= 5 ? "Você venceu!" : cpuScore >= 5 ? "CPU venceu!" : "Pressione Iniciar";
        ctx.fillText(msg, WIDTH / 2, HEIGHT / 2 - 30);
    }
}

let lastTime = 0;
function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(gameLoop);
}

resetBall();
requestAnimationFrame(gameLoop);
