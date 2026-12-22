const itemUnits = [
  ["None", ""],
  ["BAGS", "Bag"],
  ["BOTTLES", "Btl"],
  ["BOX", "Box"],
  ["BUNDLES", "Bdl"],
  ["CANS", "Can"],
  ["CARTONS", "Ctn"],
  ["CUBIC METER", "Mtq"],
  ["DAY", "Day"],
  ["DOZENS", "Dzh"],
  ["GRAMMES", "Gm"],
  ["HOUR", "Hur"],
  ["KILOGRAMS", "Kg"],
  ["KILOMETER", "Kmt"],
  ["LITRE", "Ltr"],
  ["METERS", "Mtr"],
  ["MILLILITRE", "Ml"],
  ["NUMBERS", "Nos"],
  ["PACKS", "Pac"],
  ["PAIRS", "Prs"],
  ["PIECES", "Pcs"],
  ["QUINTAL", "Qtl"],
  ["ROLLS", "Rol"],
  ["SERVICE", "Ser"],
  ["SET", "Set"],
  ["SQUARE FEET", "Sqf"],
  ["SQUARE METERS", "Sqm"],
  ["TABLETS", "Tbs"],
  ["TON / METRIC TON", "Ton"],
  ["UNIT", "Unit"],
];
let itemData = (() => {
    try {
      return DataService.get("vyaparflow_items", JSON.parse("[]"));
    } catch {
      return [];
    }
  })(),
  itemCategories = (() => {
    try {
      return DataService.get(
        "vyaparflow_item_categories",
        JSON.parse('["General","Garments","Accessories","Raw Materials","Finished Goods"]'),
      );
    } catch {
      return ["General", "Garments", "Accessories", "Raw Materials", "Finished Goods"];
    }
  })(),
  editingItemId = null,
  itemType = "Product",
  selectedBaseUnit = "None",
  selectedSecondaryUnit = "None",
  unitFactor = 1,
  wholesaleCount = 0,
  stockAdjustments = (() => {
    try {
      return DataService.get("vyaparflow_stock_adjustments", JSON.parse("[]"));
    } catch {
      return [];
    }
  })(),
  pendingItemImage = "";
function persistItems() {
  DataService.set("vyaparflow_items", itemData);
  DataService.set("vyaparflow_item_categories", itemCategories);
  DataService.set("vyaparflow_stock_adjustments", stockAdjustments);
}
function renderItemCategories() {
  const s = document.getElementById("itCategory");
  if (s)
    s.innerHTML =
      '<option value="">Select Category</option>' +
      itemCategories.map((c) => `<option>${escapeHtml(c)}</option>`).join("");
}
function openItemsPage(page = "items") {
  document.getElementById("dashboard").style.display = "none";
  document.getElementById("partiesPage").classList.remove("active");
  document.getElementById("whatsappPage").classList.remove("active");
  document.getElementById("batchWorkspace").classList.remove("active");
  document.getElementById("saleEntry").classList.remove("active");
  document.getElementById("purchaseEntry").classList.remove("active");
  document.getElementById("itemEditor").classList.remove("active");
  const ws = document.getElementById("itemsWorkspace");
  ws.classList.add("active");
  document.querySelectorAll(".i-page").forEach((p) => p.classList.remove("active"));
  const map = {
    items: "itemsListPage",
    categories: "itemCategoriesPage",
    "stock-summary": "stockSummaryPage",
    "low-stock": "lowStockPage",
    "stock-adjustments": "stockAdjustmentsPage",
  };
  const id = map[page] || map.items;
  document.getElementById(id).classList.add("active");
  window.activeItemPage = page;
  renderItemsPage(page);
}
function renderItemsPage(page) {
  const el = document.getElementById(
    {
      items: "itemsListPage",
      categories: "itemCategoriesPage",
      "stock-summary": "stockSummaryPage",
      "low-stock": "lowStockPage",
      "stock-adjustments": "stockAdjustmentsPage",
    }[page] || "itemsListPage",
  );
  if (page === "categories") {
    el.innerHTML = `<div class="i-head"><h1>Item Categories</h1><div class="i-actions"><button class="i-primary" onclick="addItemCategory()">＋ Add Category</button></div></div><div class="i-content"><table class="i-table"><thead><tr><th>#</th><th>Category Name</th><th>Items</th><th>Actions</th></tr></thead><tbody>${itemCategories.map((c, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(c)}</td><td>${itemData.filter((x) => x.category === c).length}</td><td><button class="i-ghost" onclick="renameItemCategory(${i})">Edit</button> <button class="i-ghost" onclick="deleteItemCategory(${i})">Delete</button></td></tr>`).join("")}</tbody></table></div>`;
    return;
  }
  if (page === "stock-adjustments") {
    el.innerHTML = `<div class="i-head"><h1>Stock Adjustment</h1><div class="i-actions"><button class="i-primary" onclick="openStockAdjustment()">＋ New Adjustment</button></div></div><div class="i-content"><table class="i-table"><thead><tr><th>Date</th><th>Item</th><th>Adjustment Type</th><th>Quantity</th><th>Reason</th></tr></thead><tbody>${stockAdjustments.map((a) => `<tr><td>${a.date}</td><td>${escapeHtml(a.name)}</td><td>${a.type}</td><td>${a.qty}</td><td>${escapeHtml(a.reason)}</td></tr>`).join("") || '<tr><td colspan="5" style="text-align:center;padding:70px;color:#8b9aae">No stock adjustments recorded.</td></tr>'}</tbody></table></div>`;
    return;
  }
  const low = page === "low-stock",
    stock = page === "stock-summary";
  let arr = low
    ? itemData.filter(
        (x) => Number(x.minStock || 0) > 0 && Number(x.stock || 0) <= Number(x.minStock || 0),
      )
    : itemData;
  if (stock) {
    el.innerHTML = `<div class="i-head"><h1>Stock Summary</h1><div class="i-actions"><button class="i-ghost" onclick="exportItems(true)">▦ Export</button><button class="i-primary" onclick="openStockAdjustment()">＋ Stock Adjustment</button></div></div><div class="i-filters"><select onchange="filterStockWarehouse(this.value)"><option value="">All Warehouses</option>${[...new Set(itemData.map((x) => x.warehouse).filter(Boolean))].map((w) => `<option>${escapeHtml(w)}</option>`).join("")}</select><select onchange="filterStockCategory(this.value)"><option value="">All Categories</option>${itemCategories.map((c) => `<option>${escapeHtml(c)}</option>`).join("")}</select><input class="i-search" placeholder="Search item" oninput="filterItemRows(this.value,'stockTableBody')"></div><div class="i-content"><table class="i-table"><thead><tr><th>ITEM NAME</th><th>ITEM CODE</th><th>CATEGORY</th><th>UNIT</th><th>IN STOCK</th><th>MIN. STOCK</th><th>STOCK VALUE</th></tr></thead><tbody id="stockTableBody">${arr.map(itemStockRow).join("") || '<tr><td colspan="7" style="text-align:center;padding:70px;color:#8b9aae">No stock data available.</td></tr>'}</tbody></table></div>`;
    return;
  }
  el.innerHTML = `<div class="i-head"><h1>${low ? "Low Stock" : "Items"}</h1><div class="i-actions"><button class="i-ghost" onclick="exportItems()">▦ Excel Report</button><button class="i-primary" onclick="openItemEditor()">＋ Add Item</button></div></div><div class="i-filters"><input class="i-search" placeholder="Search by item name, code or barcode" oninput="filterItemRows(this.value,'itemsTableBody')"><select onchange="filterItemCategory(this.value)"><option value="">All Categories</option>${itemCategories.map((c) => `<option>${escapeHtml(c)}</option>`).join("")}</select><select onchange="filterItemType(this.value)"><option value="">All Items</option><option value="Product">Products</option><option value="Service">Services</option></select><button class="i-ghost" onclick="openItemsPage('stock-summary')">Stock Summary</button><button class="i-ghost" onclick="openItemsPage('low-stock')">Low Stock</button></div><div class="i-content"><table class="i-table"><thead><tr><th>ITEM NAME</th><th>ITEM CODE</th><th>HSN</th><th>CATEGORY</th><th>SALE PRICE</th><th>PURCHASE PRICE</th><th>STOCK</th><th>UNIT</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody id="itemsTableBody">${arr.map((item) => `<tr data-category="${escapeHtml(item.category || "")}" data-type="${escapeHtml(item.type || "Product")}"><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.code || "—")}</td><td>${escapeHtml(item.hsn || "—")}</td><td>${escapeHtml(item.category || "—")}</td><td>₹ ${Number(item.salePrice || 0).toFixed(2)}</td><td>₹ ${Number(item.purchasePrice || 0).toFixed(2)}</td><td>${Number(item.stock || 0)}</td><td>${escapeHtml(item.baseUnit || "None")}</td><td><span style="color:${Number(item.stock || 0) <= Number(item.minStock || 0) ? "#df8c20" : "#15986f"}">${Number(item.stock || 0) <= Number(item.minStock || 0) ? "Low Stock" : "In Stock"}</span></td><td><button class="i-ghost" onclick="editItem(${item.id})">Edit</button> <button class="i-ghost" onclick="deleteItem(${item.id})">Delete</button></td></tr>`).join("") || `<tr><td colspan="10"><div class="i-empty"><div class="ico">♧</div><b>${low ? "No low stock items" : "No items added yet"}</b><span>${low ? "All items are above their minimum stock level." : "Create your first product or service to manage inventory."}</span>${low ? "" : '<button class="i-primary" onclick="openItemEditor()">＋ Add Item</button>'}</div></td></tr>`}</tbody></table></div><div class="i-foot"><span>Total Items: ${arr.length}</span><span>Stock Value: ₹ ${arr.reduce((s, x) => s + Number(x.stock || 0) * Number(x.purchasePrice || 0), 0).toFixed(2)}</span></div>`;
}
function itemStockRow(x) {
  return `<tr><td>${escapeHtml(x.name)}</td><td>${escapeHtml(x.code || "—")}</td><td>${escapeHtml(x.category || "—")}</td><td>${escapeHtml(x.baseUnit || "None")}</td><td>${Number(x.stock || 0)}</td><td>${Number(x.minStock || 0)}</td><td>₹ ${(Number(x.stock || 0) * Number(x.purchasePrice || 0)).toFixed(2)}</td></tr>`;
}
function filterItemRows(q, id) {
  document
    .querySelectorAll("#" + id + " tr")
    .forEach(
      (tr) =>
        (tr.style.display = tr.textContent.toLowerCase().includes(q.toLowerCase()) ? "" : "none"),
    );
}
function filterItemCategory(c) {
  document
    .querySelectorAll("#itemsTableBody tr")
    .forEach((tr) => (tr.style.display = !c || tr.dataset.category === c ? "" : "none"));
}
function filterItemType(t) {
  document
    .querySelectorAll("#itemsTableBody tr")
    .forEach((tr) => (tr.style.display = !t || tr.dataset.type === t ? "" : "none"));
}
function filterStockCategory(t) {
  document
    .querySelectorAll("#stockTableBody tr")
    .forEach((tr) => (tr.style.display = !t || tr.children[2]?.textContent === t ? "" : "none"));
}
function filterStockWarehouse(w) {
  document.querySelectorAll("#stockTableBody tr").forEach((tr) => {
    const item = itemData.find((x) => x.name === tr.children[0]?.textContent);
    tr.style.display = !w || item?.warehouse === w ? "" : "none";
  });
}
function openItemEditor(id = null) {
  editingItemId = id;
  renderItemCategories();
  wholesaleCount = 0;
  document.getElementById("wholesaleRows").innerHTML = "";
  document.getElementById("itemEditorTitle").textContent = id ? "Edit Item" : "Add Item";
  const item = itemData.find((x) => x.id === id);
  pendingItemImage = item?.image || "";
  const fields = {
    itName: item?.name || "",
    itHsn: item?.hsn || "",
    itCategory: item?.category || "",
    itCode: item?.code || "",
    itBarcode: item?.barcode || "",
    itDescription: item?.description || "",
    itSalePrice: item?.salePrice ?? "",
    itPurchasePrice: item?.purchasePrice ?? "",
    itSaleDiscount: item?.saleDiscount ?? "",
    itOpeningStock: item?.stock ?? 0,
    itStockRate: item?.stockRate ?? 0,
    itStockDate: item?.stockDate || new Date().toISOString().slice(0, 10),
    itMinStock: item?.minStock ?? 0,
    itWarehouse: item?.warehouse || "",
    itRack: item?.rack || "",
  };
  Object.entries(fields).forEach(([k, v]) => {
    const e = document.getElementById(k);
    if (e) e.value = v;
  });
  itemType = item?.type || "Product";
  document.getElementById("itemTypeSwitch").classList.toggle("service", itemType === "Service");
  document.getElementById("productLabel").style.color =
    itemType === "Product" ? "#087be5" : "#8b98a8";
  document.getElementById("serviceLabel").style.color =
    itemType === "Service" ? "#087be5" : "#8b98a8";
  selectedBaseUnit = item?.baseUnit || "None";
  selectedSecondaryUnit = item?.secondaryUnit || "None";
  unitFactor = item?.unitFactor || 1;
  document.getElementById("unitButton").textContent =
    selectedBaseUnit === "None" ? "Select Unit" : unitLabel(selectedBaseUnit);
  document.getElementById("itTax").value = String(item?.tax ?? 0);
  document.getElementById("itSaleTaxMode").value = item?.saleTaxMode || "Without Tax";
  document.getElementById("itPurchaseTaxMode").value = item?.purchaseTaxMode || "Without Tax";
  (item?.wholesale || []).forEach((w) => addWholesaleRow(w));
  ["barcode", "category", "description"].forEach((k) => {
    const on =
      DataService.getRaw("vyaparflow_item_setting_" + k) === (k === "category" ? "0" : "1")
        ? false
        : DataService.getRaw("vyaparflow_item_setting_" + k) === "1" ||
          (k === "category" && DataService.getRaw("vyaparflow_item_setting_" + k) !== "0");
    const cb = document.getElementById(
      k === "barcode"
        ? "settingBarcode"
        : k === "category"
          ? "settingCategory"
          : "settingDescription",
    );
    if (cb) cb.checked = on;
    toggleItemExtra(k, on);
  });
  const wh = DataService.getRaw("vyaparflow_item_setting_wholesale") === "1";
  document.getElementById("settingWholesale").checked = wh;
  toggleWholesaleSetting(wh);
  switchItemTab("pricing");
  document.getElementById("itemEditor").classList.add("active");
  validateItemForm();
}
function editItem(id) {
  openItemEditor(id);
}
function closeItemEditor() {
  document.getElementById("itemEditor").classList.remove("active");
  toggleItemSettings(false);
  openItemsPage(window.activeItemPage || "items");
}
function toggleItemType() {
  itemType = itemType === "Product" ? "Service" : "Product";
  document.getElementById("itemTypeSwitch").classList.toggle("service", itemType === "Service");
  document.getElementById("productLabel").style.color =
    itemType === "Product" ? "#087be5" : "#8b98a8";
  document.getElementById("serviceLabel").style.color =
    itemType === "Service" ? "#087be5" : "#8b98a8";
}
function switchItemTab(tab) {
  document
    .querySelectorAll(".i-tab")
    .forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.getElementById("itemPricingTab").style.display = tab === "pricing" ? "block" : "none";
  document.getElementById("itemStockTab").style.display = tab === "stock" ? "block" : "none";
}
function validateItemForm() {
  const ok = document.getElementById("itName").value.trim().length > 0;
  document.getElementById("saveItemBtn").disabled = !ok;
  document.getElementById("saveItemNew").disabled = !ok;
}
function addWholesaleRow(w = {}) {
  const id = ++wholesaleCount,
    box = document.createElement("div");
  box.className = "i-wholesale-row";
  box.dataset.wholesale = id;
  box.innerHTML = `<input type="number" min="1" placeholder="Minimum Quantity" value="${w.qty || ""}" aria-label="Minimum quantity"><input type="number" min="0" placeholder="Wholesale Price" value="${w.price || ""}" aria-label="Wholesale price"><select><option ${!w.mode || w.mode === "Without Tax" ? "selected" : ""}>Without Tax</option><option ${w.mode === "With Tax" ? "selected" : ""}>With Tax</option></select><button onclick="this.parentElement.remove()" title="Remove">×</button>`;
  document.getElementById("wholesaleRows").append(box);
}
function toggleItemSettings(open) {
  document.getElementById("itemSettingsDrawer").classList.toggle("show", open);
  document.getElementById("itemSettingsShade").classList.toggle("show", open);
}
function toggleItemExtra(which, on) {
  const map = {
    barcode: "itBarcodeField",
    category: "itCategory",
    description: "itDescriptionField",
  };
  const el = document.getElementById(map[which]);
  if (!el) return;
  if (which === "category") el.parentElement.style.display = on ? "" : "none";
  else el.style.display = on ? "" : "none";
  DataService.setRaw("vyaparflow_item_setting_" + which, on ? "1" : "0");
}
function toggleWholesaleSetting(on) {
  if (on && !document.querySelector(".i-wholesale-row")) addWholesaleRow();
  const link = document.querySelector(".i-price-card .i-add-link");
  if (link) link.style.display = on ? "" : "none";
  DataService.setRaw("vyaparflow_item_setting_wholesale", on ? "1" : "0");
}
function unitLabel(v) {
  const u = itemUnits.find((x) => x[0] + " (" + x[1] + ")" === v || x[0] === v);
  return u ? u[0] + " (" + u[1] + ")" : v;
}
function fillUnitOptions() {
  const html = itemUnits
    .map(
      (u) =>
        `<option value="${u[0]}" ${u[0] === "None" ? "selected" : ""}>${u[0] === "None" ? "None" : u[0] + " (" + u[1] + ")"}</option>`,
    )
    .join("");
  document.getElementById("baseUnit").innerHTML = html;
  document.getElementById("secondaryUnit").innerHTML = html;
}
function openUnitModal() {
  fillUnitOptions();
  document.getElementById("baseUnit").value = selectedBaseUnit.split(" (")[0];
  document.getElementById("secondaryUnit").value = selectedSecondaryUnit.split(" (")[0];
  document.getElementById("conversionFactor").value = unitFactor;
  unitSelectionChanged();
  document.getElementById("itemUnitBackdrop").classList.add("show");
}
function unitSelectionChanged() {
  const a = document.getElementById("baseUnit").value,
    b = document.getElementById("secondaryUnit").value,
    show = a !== "None" && b !== "None" && a !== b;
  document.getElementById("unitConversion").classList.toggle("show", show);
  document.getElementById("baseUnitName").textContent = unitLabel(a);
  document.getElementById("secondaryUnitName").textContent = unitLabel(b);
}
function closeUnitModal() {
  document.getElementById("itemUnitBackdrop").classList.remove("show");
}
function saveUnitSelection() {
  const a = document.getElementById("baseUnit").value,
    b = document.getElementById("secondaryUnit").value;
  if (a !== "None" && a === b) {
    showToast("Base and secondary units must be different");
    return;
  }
  selectedBaseUnit = a === "None" ? "None" : unitLabel(a);
  selectedSecondaryUnit = b === "None" ? "None" : unitLabel(b);
  unitFactor = Number(document.getElementById("conversionFactor").value || 1);
  if (a !== "None" && b !== "None" && (!Number.isFinite(unitFactor) || unitFactor <= 0)) {
    showToast("Enter a conversion factor greater than zero");
    return;
  }
  document.getElementById("unitButton").textContent =
    selectedBaseUnit === "None" ? "Select Unit" : selectedBaseUnit;
  closeUnitModal();
}
function saveItem(andNew) {
  const name = document.getElementById("itName").value.trim();
  if (!name) return;
  const wholesale = [...document.querySelectorAll(".i-wholesale-row")].map((r) => ({
    qty: Number(r.children[0].value || 0),
    price: Number(r.children[1].value || 0),
    mode: r.children[2].value,
  }));
  const item = {
    id: editingItemId || Date.now(),
    name,
    type: itemType,
    hsn: document.getElementById("itHsn").value,
    category: document.getElementById("itCategory").value,
    code: document.getElementById("itCode").value,
    barcode: document.getElementById("itBarcode").value,
    description: document.getElementById("itDescription").value,
    baseUnit: selectedBaseUnit,
    secondaryUnit: selectedSecondaryUnit,
    unitFactor,
    salePrice: Number(document.getElementById("itSalePrice").value || 0),
    saleTaxMode: document.getElementById("itSaleTaxMode").value,
    saleDiscount: Number(document.getElementById("itSaleDiscount").value || 0),
    purchasePrice: Number(document.getElementById("itPurchasePrice").value || 0),
    purchaseTaxMode: document.getElementById("itPurchaseTaxMode").value,
    tax: Number(document.getElementById("itTax").value || 0),
    stock: Number(document.getElementById("itOpeningStock").value || 0),
    stockRate: Number(document.getElementById("itStockRate").value || 0),
    stockDate: document.getElementById("itStockDate").value,
    minStock: Number(document.getElementById("itMinStock").value || 0),
    warehouse: document.getElementById("itWarehouse").value,
    rack: document.getElementById("itRack").value,
    wholesale,
    image: pendingItemImage,
  };
  if (editingItemId) {
    const i = itemData.findIndex((x) => x.id === editingItemId);
    if (i >= 0) itemData[i] = item;
  } else itemData.push(item);
  persistItems();
  showToast(editingItemId ? "Item updated" : "Item saved");
  if (andNew) {
    editingItemId = null;
    openItemEditor();
  } else closeItemEditor();
}
function deleteItem(id) {
  if (!confirm("Delete this item?")) return;
  itemData = itemData.filter((x) => x.id !== id);
  persistItems();
  renderItemsPage(window.activeItemPage || "items");
}
function addItemCategory() {
  const c = prompt("Enter category name");
  if (c && c.trim() && !itemCategories.includes(c.trim())) {
    itemCategories.push(c.trim());
    persistItems();
    renderItemsPage("categories");
  }
}
function renameItemCategory(i) {
  const old = itemCategories[i],
    c = prompt("Rename category", old);
  if (c && c.trim() && c.trim() !== old) {
    itemData.forEach((x) => {
      if (x.category === old) x.category = c.trim();
    });
    itemCategories[i] = c.trim();
    persistItems();
    renderItemsPage("categories");
  }
}
function deleteItemCategory(i) {
  if (itemData.some((x) => x.category === itemCategories[i]))
    return showToast("Move items from this category before deleting");
  if (confirm("Delete category?")) {
    itemCategories.splice(i, 1);
    persistItems();
    renderItemsPage("categories");
  }
}
function openStockAdjustment() {
  if (!itemData.length) return showToast("Add an item before adjusting stock");
  const choices = itemData.map((x) => `${x.id}:${x.name}`).join("\n");
  const pick = prompt("Enter item ID to adjust stock:\n" + choices);
  if (!pick) return;
  const item = itemData.find((x) => x.id === Number(pick));
  if (!item) return showToast("Item not found");
  const qty = Number(prompt("Adjustment quantity (+ to add, - to reduce):", "0"));
  if (!Number.isFinite(qty) || qty === 0) return;
  const reason = prompt("Reason for adjustment:", "Physical stock count") || "";
  item.stock = Number(item.stock || 0) + qty;
  stockAdjustments.unshift({
    date: new Date().toLocaleDateString(),
    name: item.name,
    type: qty > 0 ? "Stock In" : "Stock Out",
    qty: Math.abs(qty),
    reason,
  });
  persistItems();
  renderItemsPage("stock-adjustments");
  showToast("Stock adjusted successfully");
}
function exportItems(stockOnly = false) {
  const rows = stockOnly
    ? itemData.map((x) => [
        x.name,
        x.code,
        x.category,
        x.baseUnit,
        x.stock,
        x.minStock,
        Number(x.stock || 0) * Number(x.purchasePrice || 0),
      ])
    : itemData.map((x) => [
        x.name,
        x.code,
        x.hsn,
        x.category,
        x.salePrice,
        x.purchasePrice,
        x.stock,
        x.baseUnit,
      ]);
  const heads = stockOnly
    ? ["Item", "Code", "Category", "Unit", "Stock", "Min Stock", "Stock Value"]
    : ["Item", "Code", "HSN", "Category", "Sale Price", "Purchase Price", "Stock", "Unit"];
  const csv = [heads, ...rows]
    .map((r) => r.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(","))
    .join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "items-inventory.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}
function previewItemImage(input) {
  const f = input.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    pendingItemImage = reader.result;
    showToast("Item image selected");
  };
  reader.readAsDataURL(f);
}
document.querySelectorAll("[data-item-page]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    openItemsPage(a.dataset.itemPage);
  }),
);
document.getElementById("itName").addEventListener("input", validateItemForm);
document.getElementById("itStockDate").value = new Date().toISOString().slice(0, 10);
