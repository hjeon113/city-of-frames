// ================================
// WEBSOCKET SETUP
// ================================

let ws = null;

function getWebSocketURL() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}`;
}

const WS_URL = getWebSocketURL();

function connectWebSocket() {
  try {
    ws = new WebSocket(WS_URL);
    
    ws.onopen = () => {
      console.log("✅ WebSocket connected to", WS_URL);
    };
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      handleMessage(data);
    };
    
    ws.onclose = () => {
      console.log("❌ WebSocket disconnected, reconnecting in 3s...");
      setTimeout(connectWebSocket, 3000);
    };
    
    ws.onerror = () => {
      console.log("WebSocket error - server might not be running");
    };
  } catch (err) {
    console.log("WebSocket connection failed");
  }
}

connectWebSocket();

// ================================
// BROADCAST CHANNEL SETUP
// ================================

const channel = new BroadcastChannel("scroll-sync");

channel.onmessage = (event) => {
  handleMessage(event.data);
};

// ================================
// MESSAGE HANDLER
// ================================

function handleMessage(data) {
  if (data.type === "glossary-scan") {
    drawSlitscan(data.posX);
    slitscanCount++;
    setConnected();
  } else if (data.type === "click") {
    handleClick(data.posX, data.posY);
    clickCount++;
    setConnected();
  } else if (data.type === "scroll") {
    drawScrollLine(data.posX, data.scrollPercent);
    scrollLineCount++;
    setConnected();
  } else if (data.type === "zoom") {
    handleZoom(data.posX, data.posY);
    zoomCount++;
    setConnected();
  }
}

// ================================
// STATE VARIABLES
// ================================

let totalStamps = 0;
let connected = false;

const RECEIPT_WIDTH = 500;
let receiptX;

let receiptCanvas;
let slitscanCanvas;
let canvasHeight;
const CANVAS_EXTEND = 2000;

let scrollOffset = 0;
const SCROLL_SPEED = 0.5;

let currentStampY = 0;
const STAMP_SPACING = 50;

let scrollLineCount = 0;
let zoomCount = 0;
let clickCount = 0;
let slitscanCount = 0;

let lastScrollX = null;
let lastScrollY = null;

// ================================
// HELPERS
// ================================

function setConnected() {
  if (!connected) {
    connected = true;
  }
}

function screenToCanvas(screenX, screenY) {
  let canvasX = receiptX + screenX * RECEIPT_WIDTH;
  let canvasY = canvasHeight - height + (screenY * height) - scrollOffset;
  return { x: canvasX, y: canvasY };
}

// ================================
// INTERACTION HANDLERS
// ================================

function handleClick(posX, posY) {
  let pos = screenToCanvas(posX, posY);
  
  receiptCanvas.push();
  receiptCanvas.fill(20);
  receiptCanvas.noStroke();
  receiptCanvas.circle(pos.x, pos.y, 14);
  receiptCanvas.pop();
}

function handleZoom(posX, posY) {
  let pos = screenToCanvas(posX, posY);
  
  // 랜덤 오프셋으로 겹치지 않게
  let offsetX = (Math.random() - 0.5) * 100;
  let offsetY = (Math.random() - 0.5) * 60;
  
  receiptCanvas.push();
  receiptCanvas.noFill();
  receiptCanvas.stroke(20);
  receiptCanvas.strokeWeight(2);
  receiptCanvas.circle(pos.x + offsetX, pos.y + offsetY, 30);
  receiptCanvas.strokeWeight(1);
  receiptCanvas.circle(pos.x + offsetX, pos.y + offsetY, 18);
  receiptCanvas.pop();
}

function drawScrollLine(posX, scrollPercent) {
  let pos = screenToCanvas(posX, scrollPercent);

  if (lastScrollX !== null && lastScrollY !== null) {
    receiptCanvas.push();
    receiptCanvas.stroke(20);
    receiptCanvas.strokeWeight(2.5);
    receiptCanvas.line(lastScrollX, lastScrollY, pos.x, pos.y);
    receiptCanvas.pop();
  }

  lastScrollX = pos.x;
  lastScrollY = pos.y;
}

function drawSlitscan(posX) {
  let x = receiptX + posX * RECEIPT_WIDTH;
  let centerY = currentStampY;
  
  // 네모 하나 그리기 (호버할 때마다 하나씩)
  let size = 25 + Math.random() * 20; // 25~45 사이즈
  let offsetX = (Math.random() - 0.5) * 80;
  let offsetY = (Math.random() - 0.5) * 40;
  
  receiptCanvas.push();
  receiptCanvas.noFill();
  receiptCanvas.stroke(30);
  receiptCanvas.strokeWeight(1.5);
  receiptCanvas.rect(x + offsetX - size/2, centerY + offsetY - size/2, size, size);
  receiptCanvas.pop();
}

// ================================
// P5.JS SETUP & DRAW
// ================================

function setup() {
  let canvas = createCanvas(windowWidth, windowHeight);
  canvas.parent("canvas-container");
  textFont("Google Sans Flex");

  receiptX = (width - RECEIPT_WIDTH) / 2;
  canvasHeight = height * 5;

  receiptCanvas = createGraphics(width, canvasHeight);
  slitscanCanvas = createGraphics(width, height);
  
  receiptCanvas.background(255);
  slitscanCanvas.clear();
  
  drawReceiptBorder();
  currentStampY = canvasHeight - 50;
  
  // Add first timestamp immediately
  addTimeStamp();
  
  // Then add timestamp every second
  setInterval(() => {
    addTimeStamp();
  }, 1000);
}

function drawReceiptBorder() {
  receiptCanvas.stroke(200);
  receiptCanvas.strokeWeight(1);
  receiptCanvas.noFill();
  receiptCanvas.rect(receiptX, 0, RECEIPT_WIDTH, canvasHeight);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  receiptX = (width - RECEIPT_WIDTH) / 2;
  
  let oldSlitscan = slitscanCanvas;
  slitscanCanvas = createGraphics(width, height);
  slitscanCanvas.image(oldSlitscan, 0, 0);
}

function draw() {
  background(255);
  
  scrollOffset += SCROLL_SPEED;
  
  if (scrollOffset > canvasHeight - height * 2) {
    extendCanvas();
  }
  
  let sourceY = canvasHeight - height - scrollOffset;
  if (sourceY < 0) sourceY = 0;
  
  copy(receiptCanvas, 0, sourceY, width, height, 0, 0, width, height);
  
  stroke(180);
  strokeWeight(1);
  noFill();
  rect(receiptX, 0, RECEIPT_WIDTH, height);

  updateStats();
}

function extendCanvas() {
  let newHeight = canvasHeight + CANVAS_EXTEND;
  let newCanvas = createGraphics(width, newHeight);
  newCanvas.background(255);
  newCanvas.image(receiptCanvas, 0, CANVAS_EXTEND);
  
  receiptCanvas = newCanvas;
  canvasHeight = newHeight;
  currentStampY += CANVAS_EXTEND;
  
  if (lastScrollY !== null) {
    lastScrollY += CANVAS_EXTEND;
  }
  
  drawReceiptBorder();
}

// ================================
// TIMESTAMP
// ================================

function addTimeStamp() {
  let now = new Date();
  let t = formatTimestamp(now);

  currentStampY -= STAMP_SPACING;
  
  receiptCanvas.push();
  receiptCanvas.stroke(30);
  receiptCanvas.strokeWeight(1);
  receiptCanvas.line(receiptX, currentStampY, receiptX + 12, currentStampY);
  
  receiptCanvas.noStroke();
  receiptCanvas.fill(30);
  receiptCanvas.textFont("Google Sans Flex");
  receiptCanvas.textSize(11);
  receiptCanvas.textAlign(LEFT, CENTER);
  receiptCanvas.text(t, receiptX + 18, currentStampY);
  receiptCanvas.pop();

  totalStamps++;
}

function formatTimestamp(now) {
  let hour = nf(now.getHours(), 2);
  let minute = nf(now.getMinutes(), 2);
  let second = nf(now.getSeconds(), 2);
  let ms = nf(now.getMilliseconds(), 3);
  return `${hour}:${minute}:${second}.${ms}`;
}

// ================================
// STATS
// ================================

function updateStats() {
  document.getElementById("count").textContent = totalStamps;
  document.getElementById("total").textContent = Math.floor(scrollOffset);
  
  const scrollEl = document.getElementById("scroll-count");
  const zoomEl = document.getElementById("zoom-count");
  const clickEl = document.getElementById("click-count");
  const slitEl = document.getElementById("slit-count");
  
  if (scrollEl) scrollEl.textContent = scrollLineCount;
  if (zoomEl) zoomEl.textContent = zoomCount;
  if (clickEl) clickEl.textContent = clickCount;
  if (slitEl) slitEl.textContent = slitscanCount;
}

// ================================
// DIRECT INTERACTION
// ================================

function mousePressed() {
  let posX = (mouseX - receiptX) / RECEIPT_WIDTH;
  let posY = mouseY / height;
  if (posX >= 0 && posX <= 1) {
    handleClick(posX, posY);
  }
  return false;
}

function touchEnded() {
  if (touches.length > 0) {
    let posX = (touches[0].x - receiptX) / RECEIPT_WIDTH;
    let posY = touches[0].y / height;
    if (posX >= 0 && posX <= 1) {
      handleClick(posX, posY);
    }
  }
  return false;
}
