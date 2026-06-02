import { createInitialState, buyItem, sellItem, nextDay } from "../scripts/economy.js";
import { getInventoryUsed } from "../scripts/inventory.js";
import { getPlayerContext, getVendorContext } from "../scripts/vendorContext.js";

const moneyEl = document.getElementById("money");
const invUsedEl = document.getElementById("invUsed");
const invCapEl = document.getElementById("invCap");
const vendorSelectEl = document.getElementById("vendorSelect");
const sellTableBody = document.getElementById("sellTableBody");
const buyTableBody = document.getElementById("buyTableBody");
const inventoryTableBody = document.getElementById("inventoryTableBody");
const logEl = document.getElementById("log");
const chatMessagesEl = document.getElementById("chatMessages");
const chatStatusEl = document.getElementById("chatStatus");
const chatFormEl = document.getElementById("chatForm");
const chatInputEl = document.getElementById("chatInput");
const chatSendBtnEl = document.getElementById("chatSendBtn");

let state = null;
/** @type {Record<string, Array<{role: string, content: string}>>} */
const vendorChats = {};
let chatBusy = false;

function getChatLog(vendorId) {
  if (!vendorChats[vendorId]) vendorChats[vendorId] = [];
  return vendorChats[vendorId];
}

function log(msg, type = "normal") {
  const div = document.createElement("div");
  if (type === "error") div.classList.add("error");
  if (type === "ok") div.classList.add("highlight");
  div.textContent = msg;
  logEl.prepend(div);
}

function updateTopBar() {
  moneyEl.textContent = state.money;
  invUsedEl.textContent = getInventoryUsed(state.inventory);
  invCapEl.textContent = state.inventoryCap;
}

function renderVendorsDropdown() {
  vendorSelectEl.innerHTML = "";
  state.vendors.forEach(v => {
    const opt = document.createElement("option");
    opt.value = v.id;
    opt.textContent = v.name;
    vendorSelectEl.appendChild(opt);
  });
}

function getCurrentVendor() {
  const id = vendorSelectEl.value;
  return state.vendors.find(v => v.id === id);
}

function renderVendorTables() {
  const vendor = getCurrentVendor();

  sellTableBody.innerHTML = "";
  vendor.sells.forEach((item, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.name}</td>
      <td>${item.price}</td>
      <td>${item.stock}</td>
      <td><input type="number" value="1" min="1" style="width:50px" id="sellQty${index}"></td>
      <td><button data-type="buy" data-index="${index}">Buy</button></td>
    `;
    sellTableBody.appendChild(tr);
  });

  buyTableBody.innerHTML = "";
  vendor.buys.forEach((item, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.name}</td>
      <td>${item.price}</td>
      <td>${item.needs}</td>
      <td><input type="number" value="1" min="1" style="width:50px" id="buyQty${index}"></td>
      <td><button data-type="sell" data-index="${index}">Sell</button></td>
    `;
    buyTableBody.appendChild(tr);
  });
}

function renderInventory() {
  inventoryTableBody.innerHTML = "";
  const entries = Object.entries(state.inventory).filter(([_, qty]) => qty > 0);

  if (entries.length === 0) {
    inventoryTableBody.innerHTML = `<tr><td colspan="2">Empty</td></tr>`;
    return;
  }

  entries.forEach(([name, qty]) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${name}</td><td>${qty}</td>`;
    inventoryTableBody.appendChild(tr);
  });
}

function appendChatMessage(role, text, vendorName = null) {
  const div = document.createElement("div");
  div.className = `chat-msg ${role}`;
  const label =
    role === "player" ? "You" : role === "vendor" ? vendorName || getCurrentVendor().name : "System";
  div.textContent = `${label}: ${text}`;
  chatMessagesEl.appendChild(div);
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

function renderChatLog(vendorId) {
  const vendor = state.vendors.find(v => v.id === vendorId);
  const vendorName = vendor?.name || "Vendor";
  chatMessagesEl.innerHTML = "";
  for (const msg of getChatLog(vendorId)) {
    const role = msg.role === "user" ? "player" : "vendor";
    appendChatMessage(role, msg.content, vendorName);
  }
}

function loadVendorChat() {
  const vendor = getCurrentVendor();
  if (!vendor) return;
  renderChatLog(vendor.id);
  if (getChatLog(vendor.id).length === 0) {
    sendVendorChat({ greeting: true });
  }
}

function setChatBusy(busy) {
  chatBusy = busy;
  chatInputEl.disabled = busy;
  chatSendBtnEl.disabled = busy;
}

async function checkOllamaStatus() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    if (data.ollama) {
      chatStatusEl.textContent = `AI ready (${data.models?.[0] || "model loaded"})`;
      chatStatusEl.className = "chat-status ok";
      return true;
    }
  } catch (_) {}
  chatStatusEl.textContent = "Ollama offline — start Ollama from Start menu";
  chatStatusEl.className = "chat-status warn";
  return false;
}

async function sendVendorChat({ greeting = false, userMessage = null } = {}) {
  if (chatBusy) return;
  const vendor = getCurrentVendor();
  if (!vendor) return;

  const log = getChatLog(vendor.id);

  if (userMessage) {
    log.push({ role: "user", content: userMessage });
    appendChatMessage("player", userMessage);
  }

  setChatBusy(true);

  try {
    const res = await fetch("/api/vendor/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendor: getVendorContext(vendor),
        player: getPlayerContext(state),
        messages: log,
        greeting
      })
    });

    const data = await res.json();
    if (!res.ok) {
      appendChatMessage("system", data.error || "Chat failed");
      return;
    }

    log.push({ role: "assistant", content: data.reply });
    appendChatMessage("vendor", data.reply);
  } catch {
    appendChatMessage("system", "Cannot reach game server. Run: npm start");
  } finally {
    setChatBusy(false);
  }
}

sellTableBody.addEventListener("click", e => {
  if (e.target.tagName !== "BUTTON") return;
  const index = parseInt(e.target.dataset.index, 10);
  const qty = parseInt(document.getElementById(`sellQty${index}`).value, 10) || 0;
  const res = buyItem(state, vendorSelectEl.value, index, qty);
  if (res.error) log(res.error, "error");
  else log(res.message, "ok");
  updateTopBar();
  renderVendorTables();
  renderInventory();
});

buyTableBody.addEventListener("click", e => {
  if (e.target.tagName !== "BUTTON") return;
  const index = parseInt(e.target.dataset.index, 10);
  const qty = parseInt(document.getElementById(`buyQty${index}`).value, 10) || 0;
  const res = sellItem(state, vendorSelectEl.value, index, qty);
  if (res.error) log(res.error, "error");
  else log(res.message, "ok");
  updateTopBar();
  renderVendorTables();
  renderInventory();
});

vendorSelectEl.addEventListener("change", () => {
  renderVendorTables();
  loadVendorChat();
});

chatFormEl.addEventListener("submit", e => {
  e.preventDefault();
  const text = chatInputEl.value.trim();
  if (!text) return;
  chatInputEl.value = "";
  sendVendorChat({ userMessage: text });
});

document.getElementById("nextDayBtn").onclick = () => {
  nextDay(state);
  updateTopBar();
  renderVendorTables();
  renderInventory();
  log("A new day has begun.");
};

async function init() {
  const res = await fetch("/data/vendors.json");
  const data = await res.json();
  state = createInitialState(data.vendors);

  renderVendorsDropdown();
  updateTopBar();
  renderVendorTables();
  renderInventory();
  log("Game started.");

  await checkOllamaStatus();
  loadVendorChat();
}

init();
