// ================================
// WEBSOCKET SETUP (for cross-device sync)
// ================================

let ws = null;

function getWebSocketURL() {
  // 자동으로 현재 호스트에 맞는 WebSocket URL 생성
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
    
    ws.onclose = () => {
      console.log("❌ WebSocket disconnected, reconnecting in 3s...");
      setTimeout(connectWebSocket, 3000);
    };
    
    ws.onerror = (err) => {
      console.log("WebSocket error - server might not be running");
    };
  } catch (err) {
    console.log("WebSocket connection failed");
  }
}

connectWebSocket();

function sendMessage(data) {
  channel.postMessage(data);
  
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

// ================================
// BROADCAST CHANNEL SETUP
// ================================

const channel = new BroadcastChannel("scroll-sync");
console.log("✅ reader.js loaded");

// ================================
// PEXELS API
// ================================

const PEXELS_API_KEY = 'TLLeLxrtU5TjZQD95ZY11e7vC09ElfHxx7sneU0IGdwjQaNIBEzC1dIW';

const termSearchQueries = {
  frames: 'film frames cinema',
  stillness: 'calm still water',
  scroll: 'digital screen technology',
  power: 'electricity energy',
  blur: 'motion blur abstract',
  filter: 'digital filter technology',
  pause: 'peaceful quiet moment',
  resistance: 'protest resistance',
  attention: 'focus eye attention',
  gaze: 'eye looking stare',
  motion: 'movement speed blur',
  slow: 'slow motion peaceful',
  time: 'clock time watch',
  eyes: 'human eye close up',
  city: 'city urban night',
  screens: 'computer screens monitor'
};

async function fetchPexelsImage(term) {
  const query = termSearchQueries[term] || term;
  
  try {
    const response = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=30`,
      {
        headers: {
          'Authorization': PEXELS_API_KEY
        }
      }
    );
    
    const data = await response.json();
    if (data.photos && data.photos.length > 0) {
      const randomIndex = Math.floor(Math.random() * data.photos.length);
      return data.photos[randomIndex].src.small;
    }
  } catch (err) {
    console.log('Pexels API error:', err);
  }
  
  return null;
}

// ================================
// FLOATING IMAGES
// ================================

let floatingImages = [];
const MAX_FLOATING_IMAGES = 6;
const IMAGE_GAP = 30;

let usedPositions = [];

function createFloatingImage() {
  const img = document.createElement("img");
  img.className = "glossary-floating-img";
  document.body.appendChild(img);
  return img;
}

function isOverlapping(x, y, size) {
  for (const pos of usedPositions) {
    const dx = Math.abs(x - pos.x);
    const dy = Math.abs(y - pos.y);
    if (dx < (size + pos.size) / 2 + IMAGE_GAP && 
        dy < (size + pos.size) / 2 + IMAGE_GAP) {
      return true;
    }
  }
  return false;
}

function findNonOverlappingPosition(centerX, centerY, size) {
  const maxAttempts = 50;
  const minDistance = 50;
  const maxDistance = 150;
  
  for (let i = 0; i < maxAttempts; i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = minDistance + Math.random() * (maxDistance - minDistance);
    
    let x = centerX + Math.cos(angle) * distance - size / 2;
    let y = centerY + Math.sin(angle) * distance - size / 2;
    
    if (x < 10) x = 10;
    if (x + size > window.innerWidth - 10) x = window.innerWidth - size - 10;
    if (y < 60) y = 60;
    if (y + size > window.innerHeight - 10) y = window.innerHeight - size - 10;
    
    if (!isOverlapping(x + size/2, y + size/2, size)) {
      return { x, y };
    }
  }
  
  return null;
}

async function showFloatingImages(term, centerX, centerY) {
  const imgUrl = await fetchPexelsImage(term);
  if (!imgUrl) return;
  
  const size = 100 + Math.random() * 40;
  
  const pos = findNonOverlappingPosition(centerX, centerY, size);
  if (!pos) return;
  
  const img = createFloatingImage();
  img.src = imgUrl;
  
  img.style.left = pos.x + "px";
  img.style.top = pos.y + "px";
  img.style.width = size + "px";
  img.style.height = size + "px";
  img.style.transform = 'scale(1)';
  
  usedPositions.push({ x: pos.x + size/2, y: pos.y + size/2, size: size });
  
  setTimeout(() => {
    img.classList.add("visible");
  }, Math.random() * 50);
  
  floatingImages.push(img);
  
  if (floatingImages.length > MAX_FLOATING_IMAGES) {
    const oldImg = floatingImages.shift();
    usedPositions.shift();
    oldImg.classList.remove("visible");
    setTimeout(() => oldImg.remove(), 300);
  }
}

function hideAllFloatingImages() {
  floatingImages.forEach(img => {
    img.classList.remove("visible");
    setTimeout(() => img.remove(), 300);
  });
  floatingImages = [];
  usedPositions = [];
}

// ================================
// DOM READY
// ================================

document.addEventListener("DOMContentLoaded", () => {
  
  const glossaryTerms = document.querySelectorAll(".glossary-term");
  console.log("📌 Found glossary terms:", glossaryTerms.length);

  glossaryTerms.forEach((term) => {
    term.addEventListener("mouseenter", (e) => {
      if (term.closest('a:not(.glossary-term)')) return;
      
      const termName = term.dataset.term;
      console.log("🔍 Hover on:", termName);
      
      showFloatingImages(termName, e.clientX, e.clientY);
      
      const rect = term.getBoundingClientRect();
      const posX = (rect.left + rect.width / 2) / window.innerWidth;
      const posY = (rect.top + rect.height / 2) / window.innerHeight;

      sendMessage({
        type: "glossary-scan",
        posX: posX,
        posY: posY,
        term: termName,
        timestamp: Date.now()
      });
    });
    
    term.addEventListener("mousemove", (e) => {
      if (term.closest('a:not(.glossary-term)')) return;
      
      const termName = term.dataset.term;
      if (Math.random() < 0.05) {
        showFloatingImages(termName, e.clientX, e.clientY);
      }
    });
    
    term.addEventListener("mouseleave", () => {
      setTimeout(() => {
        hideAllFloatingImages();
      }, 1500);
    });
  });

  const clickBoxes = document.querySelectorAll(".click-detail-box");

  clickBoxes.forEach((box) => {
    box.addEventListener("click", (e) => {
      const detailId = box.dataset.detail;
      const detailContent = document.getElementById(`detail-${detailId}`);
      
      if (detailContent) {
        detailContent.classList.toggle("visible");
        const icon = box.querySelector(".click-icon");
        if (icon) {
          icon.textContent = detailContent.classList.contains("visible") ? "−" : "+";
        }
      }
      
      // 클릭 메시지도 보내기 (원 표시용)
      sendMessage({
        type: "click",
        posX: e.clientX / window.innerWidth,
        posY: e.clientY / window.innerHeight,
        timestamp: Date.now()
      });
    });
  });

  console.log("✅ All event listeners attached");
});

// ================================
// SCROLL TRACKING
// ================================

let lastScrollY = window.scrollY;

window.addEventListener("scroll", () => {
  const deltaY = window.scrollY - lastScrollY;
  const scrollPercent = window.scrollY / (document.body.scrollHeight - window.innerHeight);
  const posX = window.lastMouseX !== undefined ? window.lastMouseX / window.innerWidth : 0.5;

  sendMessage({
    type: "scroll",
    deltaY: deltaY,
    posX: posX,
    scrollPercent: scrollPercent,
    timestamp: Date.now()
  });

  lastScrollY = window.scrollY;
});

window.addEventListener("mousemove", (e) => {
  window.lastMouseX = e.clientX;
});

// ================================
// CLICK TRACKING
// ================================

document.addEventListener("click", (e) => {
  sendMessage({
    type: "click",
    posX: e.clientX / window.innerWidth,
    posY: e.clientY / window.innerHeight,
    timestamp: Date.now()
  });
});

document.addEventListener("touchend", (e) => {
  if (e.changedTouches.length > 0) {
    const touch = e.changedTouches[0];
    sendMessage({
      type: "click",
      posX: touch.clientX / window.innerWidth,
      posY: touch.clientY / window.innerHeight,
      timestamp: Date.now()
    });
  }
});

// ================================
// ZOOM TRACKING
// ================================

let initialPinchDistance = null;

document.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) {
    initialPinchDistance = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
  }
});

document.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2 && initialPinchDistance !== null) {
    const currentDistance = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );

    const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2;

    sendMessage({
      type: "zoom",
      posX: centerX / window.innerWidth,
      posY: centerY / window.innerHeight,
      scale: currentDistance / initialPinchDistance,
      timestamp: Date.now()
    });

    initialPinchDistance = currentDistance;
  }
});

document.addEventListener("touchend", () => {
  initialPinchDistance = null;
});

document.addEventListener("wheel", (e) => {
  if (e.ctrlKey) {
    e.preventDefault();
    sendMessage({
      type: "zoom",
      posX: e.clientX / window.innerWidth,
      posY: e.clientY / window.innerHeight,
      scale: e.deltaY > 0 ? 0.9 : 1.1,
      timestamp: Date.now()
    });
  }
}, { passive: false });

// ================================
// CONNECTION STATUS
// ================================

channel.onmessage = (event) => {
  if (event.data.type === "connected") {
    console.log("📡 Connected to timestamp display");
  }
};

channel.postMessage({ type: "ping" });
