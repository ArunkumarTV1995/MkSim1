export function getVendorById(vendors, id) {
  return vendors.find(v => v.id === id);
}
