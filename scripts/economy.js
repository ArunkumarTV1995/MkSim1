import { getInventoryUsed, addItem, removeItem } from "./inventory.js";
import { getVendorById } from "./vendor.js";

export function createInitialState(vendors) {
  return {
    money: 100,
    inventoryCap: 30,
    inventory: {},
    vendors
  };
}

export function buyItem(state, vendorId, sellIndex, qty) {
  const vendor = getVendorById(state.vendors, vendorId);
  const item = vendor.sells[sellIndex];

  if (qty <= 0) return { error: "Invalid quantity" };
  if (item.stock < qty) return { error: "Not enough stock" };

  const invUsed = getInventoryUsed(state.inventory);
  if (invUsed + qty > state.inventoryCap) return { error: "Inventory full" };

  const cost = item.price * qty;
  if (state.money < cost) return { error: "Not enough money" };

  state.money -= cost;
  item.stock -= qty;
  addItem(state.inventory, item.name, qty);

  return { ok: true, message: `Bought ${qty} x ${item.name}` };
}

export function sellItem(state, vendorId, buyIndex, qty) {
  const vendor = getVendorById(state.vendors, vendorId);
  const item = vendor.buys[buyIndex];

  if (qty <= 0) return { error: "Invalid quantity" };

  const invQty = state.inventory[item.name] || 0;
  if (invQty < qty) return { error: "You don't have enough items" };

  if (item.needs < qty) return { error: "Vendor doesn't need that much" };

  const revenue = item.price * qty;

  state.money += revenue;
  removeItem(state.inventory, item.name, qty);
  item.needs -= qty;

  return { ok: true, message: `Sold ${qty} x ${item.name}` };
}

export function nextDay(state) {
  state.vendors.forEach(vendor => {

    vendor.sells.forEach(item => {
      const maxStock = item.maxStock || 30;
      const dailySupply = Math.ceil(maxStock / 3);
      item.stock = Math.min(item.stock + dailySupply, maxStock);

      const stockRatio = item.stock / maxStock;
      item.price = Math.max(1, Math.round(item.basePrice * (0.8 + (1 - stockRatio) * 0.4)));
    });

    vendor.buys.forEach(item => {
      const dailyDemand = item.dailyDemand || 2;
      const baselineDemand = item.baselineDemand || 5;
      const maxNeeds = baselineDemand * 3;

      item.needs = Math.min(item.needs + dailyDemand, maxNeeds);

      const demandPressure = Math.min(item.needs / baselineDemand, 2);
      item.price = Math.max(1, Math.round(item.basePrice * (0.75 + demandPressure * 0.5)));
    });

  });
}