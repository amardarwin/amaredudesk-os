import React, { useState, useEffect } from "react";
import { Apparatus, Category, Unit, UserRole } from "../types";
import { Search, Plus, Edit2, Lock, Trash2 } from "lucide-react";
import { API_BASE, StorageService } from "../services/storage";
import { useAuth } from "../context/AuthContext";

const Inventory = () => {
  const { user, hasRole } = useAuth();
  const [items, setItems] = useState<Apparatus[]>([]);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Apparatus | null>(null);

  const canEdit = hasRole([UserRole.LAB_INCHARGE]);

  useEffect(() => {
    loadItems();
  }, []);

  const loadItems = async () => {
    try {
      const data = await StorageService.getApparatus();
      setItems(data);
    } catch (error) {
      console.error("Inventory load error:", error);
    }
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canEdit || !user) return;

    const formData = new FormData(e.currentTarget);
    const itemData = {
      id: editingItem ? editingItem.id : `app_${Date.now()}`,
      schoolCode: user.schoolCode || "GHS-AMAREDUDESK",
      name: formData.get("name") as string,
      category: formData.get("category") as Category,
      specification: formData.get("specification") as string,
      totalQuantity: Number(formData.get("totalQuantity")),
      unit: formData.get("unit") as Unit,
      minQuantity: Number(formData.get("minQuantity")),
      location: formData.get("location") as string,
    };

    try {
      if (editingItem) {
        await StorageService.updateApparatus(editingItem.id, itemData);
      } else {
        await StorageService.saveApparatus(itemData);
      }
      await loadItems();
      setIsModalOpen(false);
      setEditingItem(null);
    } catch (error) {
      console.error("Item save error:", error);
      alert("Unable to save item.");
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!canEdit) return;
    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${name}"? This action cannot be undone.`,
    );
    if (confirmDelete) {
      await StorageService.deleteApparatus(id);
      await loadItems();
    }
  };

  const filteredItems = items.filter(
    (i) =>
      i.name.toLowerCase().includes(search.toLowerCase()) ||
      i.category.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Apparatus Master</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Manage inventory levels and locations
          </p>
        </div>
        {canEdit && (
          <button
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-sm"
          >
            <Plus size={18} /> Add New Item
          </button>
        )}
      </div>

      {/* Search and Filter */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-slate-800 transition-colors">
        <div className="relative">
          <Search className="absolute left-3 top-3 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="Search apparatus by name or category..."
            className="w-full pl-10 pr-4 py-2 border dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-slate-800 dark:text-white transition-colors"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-gray-200 dark:border-slate-800 overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-gray-300 text-sm uppercase tracking-wider">
              <tr>
                <th className="p-4 border-b dark:border-slate-700">Name & Spec</th>
                <th className="p-4 border-b dark:border-slate-700">Category</th>
                <th className="p-4 border-b dark:border-slate-700">Total Qty</th>
                <th className="p-4 border-b dark:border-slate-700">Location</th>
                <th className="p-4 border-b dark:border-slate-700 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {filteredItems.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-gray-50 dark:bg-slate-800 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="p-4">
                    <p className="font-semibold text-gray-800 dark:text-white">{item.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {item.specification}
                    </p>
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2 py-1 rounded text-xs font-semibold
                      ${item.category === Category.PHYSICS ? "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400" : ""}
                      ${item.category === Category.CHEMISTRY ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400" : ""}
                      ${item.category === Category.BIOLOGY ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400" : ""}
                      ${item.category === Category.GENERAL ? "bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 dark:bg-gray-700 dark:text-gray-300" : ""}
                    `}
                    >
                      {item.category}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-bold ${item.totalQuantity <= item.minQuantity ? "text-red-600" : "text-gray-800 dark:text-white"}`}
                      >
                        {item.totalQuantity} {item.unit}
                      </span>
                      {item.totalQuantity <= item.minQuantity && (
                        <span className="text-xs text-red-500">(Low)</span>
                      )}
                    </div>
                  </td>
                  <td className="p-4 text-gray-600 dark:text-gray-400">{item.location || "-"}</td>
                  <td className="p-4 text-right">
                    {canEdit ? (
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => {
                            setEditingItem(item);
                            setIsModalOpen(true);
                          }}
                          className="text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/30 p-2 rounded transition-colors"
                          title="Edit Item"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id, item.name)}
                          className="text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 p-2 rounded transition-colors"
                          title="Delete Item"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ) : (
                      <span className="text-gray-300 dark:text-gray-600 dark:text-gray-400 p-2 flex justify-end">
                        <Lock size={16} />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-400 dark:text-gray-500 dark:text-gray-400">
                    No items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && canEdit && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto border dark:border-slate-700">
            <h2 className="text-xl font-bold mb-4 dark:text-white">
              {editingItem ? "Edit Apparatus" : "Add New Apparatus"}
            </h2>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Apparatus Name
                </label>
                <input
                  required
                  name="name"
                  defaultValue={editingItem?.name}
                  className="w-full border dark:border-slate-700 rounded p-2 bg-white dark:bg-slate-800 dark:text-white"
                  placeholder="e.g. Beaker"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Category
                  </label>
                  <select
                    name="category"
                    title="Select category"
                    defaultValue={editingItem?.category || Category.GENERAL}
                    className="w-full border dark:border-slate-700 rounded p-2 bg-white dark:bg-slate-800 dark:text-white"
                  >
                    {Object.values(Category).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Unit
                  </label>
                  <select
                    name="unit"
                    title="Select unit"
                    defaultValue={editingItem?.unit || Unit.PIECES}
                    className="w-full border dark:border-slate-700 rounded p-2 bg-white dark:bg-slate-800 dark:text-white"
                  >
                    {Object.values(Unit).map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Specification
                </label>
                <input
                  required
                  name="specification"
                  defaultValue={editingItem?.specification}
                  className="w-full border dark:border-slate-700 rounded p-2 bg-white dark:bg-slate-800 dark:text-white"
                  placeholder="e.g. 250ml, glass"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Current Quantity
                  </label>
                  <input
                    type="number"
                    required
                    name="totalQuantity"
                    placeholder="0"
                    defaultValue={editingItem?.totalQuantity || 0}
                    className="w-full border dark:border-slate-700 rounded p-2 bg-white dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Min. Required
                  </label>
                  <input
                    type="number"
                    required
                    name="minQuantity"
                    placeholder="5"
                    defaultValue={editingItem?.minQuantity || 5}
                    className="w-full border dark:border-slate-700 rounded p-2 bg-white dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Storage Location
                </label>
                <input
                  name="location"
                  defaultValue={editingItem?.location}
                  className="w-full border dark:border-slate-700 rounded p-2 bg-white dark:bg-slate-800 dark:text-white"
                  placeholder="e.g. Cupboard 1, Rack 2"
                />
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:bg-slate-800 dark:hover:bg-slate-800 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  Save Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Inventory;
