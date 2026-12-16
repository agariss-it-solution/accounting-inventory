"use client";

import { useEffect, useState } from "react";
import { Plus, MoreVertical, ChevronDown } from "lucide-react";
import AddItemModal from "@/features/transactions/AddItemModal";

type ItemRow = {
  id: string;
  title: string;
  payload: Record<string, unknown>;
  status: string;
  createdAt: string;
};

export default function ItemsView() {
  const [businessId, setBusinessId] = useState("");
  const [firmId, setFirmId] = useState("");
  const [items, setItems] = useState<ItemRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [itemType, setItemType] = useState("products");
  const [query, setQuery] = useState("");
  const [showAddItemModal, setShowAddItemModal] = useState(false);

  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((r) => r.json())
      .then((j) => {
        const b = j.data?.[0];
        if (b) {
          setBusinessId(b.id);
          setFirmId(b.firms?.[0]?.id || "");
        }
      })
      .catch(() => setError("Could not load businesses"));
  }, []);

  async function loadItems() {
    if (!businessId) return;
    setBusy(true);
    setError("");
    try {
      const q = new URLSearchParams({ businessId, ...(firmId ? { firmId } : {}) });
      const r = await fetch(`/api/v1/items?${q}`);
      const j = await r.json();
      if (!r.ok) throw Error(j.error || "Load failed");
      setItems(j.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    loadItems();
  }, [businessId, firmId]);

  function handleAddItem(item: any) {
    // Item is added via AddItemModal which handles the transaction logic
    loadItems();
  }

  const filteredItems = items.filter((item) =>
    `${item.title} ${item.id} ${JSON.stringify(item.payload)}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Header */}
      <div className="border-b border-[#dce2ea] px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs font-bold text-[#999] tracking-wider mb-2">WORKSPACE / ITEMS</div>
            <h1 className="text-2xl font-bold text-[#333]">Items</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddItemModal(true)}
              className="flex items-center gap-2 rounded bg-[#47698c] text-white px-4 py-2 font-medium hover:bg-[#47698c]"
            >
              <Plus size={18} />
              Add Item
            </button>
          </div>
        </div>

        {/* Product/Service Tabs */}
        <div className="flex gap-8">
          <button
            onClick={() => setItemType("products")}
            className={`pb-3 text-sm font-medium transition-colors ${
              itemType === "products"
                ? "text-[#47698c] border-b-2 border-[#47698c]"
                : "text-[#999]"
            }`}
          >
            PRODUCTS
          </button>
          <button
            onClick={() => setItemType("services")}
            className={`pb-3 text-sm font-medium transition-colors ${
              itemType === "services"
                ? "text-[#47698c] border-b-2 border-[#47698c]"
                : "text-[#999]"
            }`}
          >
            SERVICES
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <div className="text-[#999] mb-2">No items yet</div>
            <button
              onClick={() => setShowAddItemModal(true)}
              className="text-[#47698c] font-medium hover:text-[#47698c]"
            >
              Add your first item
            </button>
          </div>
        ) : (
          <div className="p-6">
            <div className="space-y-3">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-4 rounded border border-[#dce2ea] hover:border-[#47698c] hover:bg-[#f8fbff] transition-all"
                >
                  <div className="flex-1">
                    <div className="font-medium text-[#333]">{item.title}</div>
                    <div className="text-xs text-[#999] mt-1">{item.id}</div>
                  </div>
                  <div className="text-right mr-4">
                    <div className="text-sm text-[#333]">
                      {item.payload?.salePrice ? `₹ ${item.payload.salePrice}` : "—"}
                    </div>
                  </div>
                  <button className="text-[#999] hover:text-[#333]">
                    <MoreVertical size={18} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Item Modal */}
      <AddItemModal
        isOpen={showAddItemModal}
        onClose={() => setShowAddItemModal(false)}
        onAdd={handleAddItem}
        businessId={businessId}
        firmId={firmId}
      />
    </div>
  );
}
