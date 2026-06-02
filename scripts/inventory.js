export function getInventoryUsed(inventory) {
  return Object.values(inventory).reduce((a, b) => a + b, 0);
}

export function addItem(inventory, name, qty) {
  inventory[name] = (inventory[name] || 0) + qty;
}

export function removeItem(inventory, name, qty) {
  const current = inventory[name] || 0;
  inventory[name] = Math.max(0, current - qty);
}
