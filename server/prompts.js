const VENDOR_PERSONALITY = {
  fruit_veg: "Warm, chatty market stall keeper. Proud of fresh produce.",
  blacksmith: "Gruff craftsman. Takes pride in quality metalwork.",
  metal_seller: "Practical scrap dealer. Knows the value of every piece.",
  bakery: "Friendly baker. Speaks about food and recipes.",
  general_store: "Helpful shopkeeper. Sells a bit of everything."
};

export function buildVendorSystemPrompt(vendor) {
  const personality = VENDOR_PERSONALITY[vendor.id] || "A market vendor.";

  return `You are ${vendor.name}, a vendor in a fantasy market RPG.

Personality: ${personality}

Rules:
- Stay in character. Keep replies to 1-3 sentences unless asked for detail.
- Before every reply you receive a [BOOTH DATA] block with live prices, stock, and customer info. Those numbers are always correct.
- If earlier chat mentions different prices or stock, ignore it — use [BOOTH DATA] only.
- Only discuss items listed in [BOOTH DATA].
- You cannot complete trades in chat — the customer uses Buy/Sell buttons.`;
}

/** Live stock & prices — injected on every AI call, not stored in chat log. */
export function buildBoothDataMessage(vendor, player) {
  const sells = vendor.sells
    .map(i => `  - ${i.name}: ${i.price} gold each, ${i.stock} in stock`)
    .join("\n");
  const buys = vendor.buys
    .map(i => `  - ${i.name}: paying ${i.price} gold each, need ${i.needs} more`)
    .join("\n");
  const inv = Object.entries(player.inventory || {})
    .filter(([, qty]) => qty > 0)
    .map(([name, qty]) => `${name} x${qty}`)
    .join(", ") || "nothing";

  return `[BOOTH DATA — live shop state, use these numbers only]

YOUR STOCK (you sell to customer):
${sells}

YOU WANT TO BUY from customer:
${buys}

CUSTOMER RIGHT NOW:
  Gold: ${player.money}
  Carrying: ${inv}`;
}
