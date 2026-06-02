export function getPlayerContext(state) {
  return {
    money: state.money,
    inventory: { ...state.inventory }
  };
}

export function getVendorContext(vendor) {
  return {
    id: vendor.id,
    name: vendor.name,
    sells: vendor.sells.map(i => ({
      name: i.name,
      price: i.price,
      stock: i.stock
    })),
    buys: vendor.buys.map(i => ({
      name: i.name,
      price: i.price,
      needs: i.needs
    }))
  };
}
