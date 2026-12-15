'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  getInventory,
  addBarang,
  updateBarang,
  recordUsage,
  deleteBarang,
  restockBarang,
  pinjamAlat,
  kembalikanAlat,
} from '@/app/actions/inventory';

function generateShortItemCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `STL-${suffix}`;
}

export default function AdminTable() {
  const searchParams = useSearchParams();
  const tabFromUrl = searchParams.get('tab');

  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(tabFromUrl || 'Semua');
  const [search, setSearch] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [openActionRowId, setOpenActionRowId] = useState<string | null>(null);

  // Modals
  const [isInputModalOpen, setIsInputModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [usageItem, setUsageItem] = useState<any>(null);
  const [restockItem, setRestockItem] = useState<any>(null);
  const [borrowItem, setBorrowItem] = useState<any>(null);
  const [returnItem, setReturnItem] = useState<any>(null);

  // State Modal Konfirmasi Hapus Estetik
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; nama: string } | null>(null);

  // Forms
  const [qty, setQty] = useState(1);
  const [dateStr, setDateStr] = useState('');
  const [waktu, setWaktu] = useState('');
  const [keterangan, setKeterangan] = useState('');

  const [newItem, setNewItem] = useState({
    nama: '',
    idBarang: '',
    kategori: 'Barang Habis Pakai',
    lokasi: '',
    jumlahAwal: 1,
    satuan: 'UNIT',
  });

  const [editForm, setEditForm] = useState({
    id: '',
    nama: '',
    idBarang: '',
    kategori: 'Barang Habis Pakai',
    lokasi: '',
    satuan: 'UNIT',
  });

  const [toast, setToast] = useState<{ show: boolean; msg: string; type: 'success' | 'danger' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'danger' = 'success') => {
    setToast({ show: true, msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    setLoading(true);
    const res = await getInventory();
    if (res.success && res.data) setData(res.data);
    setLoading(false);
  };

  useEffect(() => {
    if (tabFromUrl) {
      setActiveTab(tabFromUrl);
    }
  }, [tabFromUrl]);

  useEffect(() => {
    fetchData();
  }, []);

  // Tutup dropdown aksi kalau klik di luar
  useEffect(() => {
    const handleOutsideClick = () => setOpenActionRowId(null);
    if (openActionRowId) {
      window.addEventListener('click', handleOutsideClick);
      return () => window.removeEventListener('click', handleOutsideClick);
    }
  }, [openActionRowId]);

  const openAddModal = () => {
    setNewItem({
      nama: '',
      idBarang: generateShortItemCode(),
      kategori: activeTab !== 'Semua' ? activeTab : 'Barang Habis Pakai',
      lokasi: '',
      jumlahAwal: 1,
      satuan: 'UNIT',
    });
    setIsInputModalOpen(true);
  };

  const openEditModal = (item: any) => {
    setOpenActionRowId(null);
    setEditItem(item);
    setEditForm({
      id: item.id,
      nama: item.nama,
      idBarang: item.idBarang,
      kategori: item.kategori,
      lokasi: item.lokasi || '',
      satuan: item.satuan || 'UNIT',
    });
  };

  const filteredData = data.filter((item) => {
    const matchesTab = activeTab === 'Semua' || item.kategori === activeTab;
    const matchesSearch =
      item.nama.toLowerCase().includes(search.toLowerCase()) ||
      item.idBarang.toLowerCase().includes(search.toLowerCase());
    return matchesTab && matchesSearch;
  });

  const resetForm = () => {
    setQty(1);
    setDateStr('');
    setWaktu('');
    setKeterangan('');
    setEditItem(null);
    setUsageItem(null);
    setRestockItem(null);
    setBorrowItem(null);
    setReturnItem(null);
  };

  const handleAddBarang = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...newItem,
      idBarang: (newItem.idBarang || generateShortItemCode()).trim().toUpperCase(),
    };
    const res = await addBarang(payload);
    if (res.success) {
      showToast(`Berhasil menyimpan barang (${payload.idBarang})!`);
      setIsInputModalOpen(false);
      setNewItem({
        nama: '',
        idBarang: '',
        kategori: 'Barang Habis Pakai',
        lokasi: '',
        jumlahAwal: 1,
        satuan: 'UNIT',
      });
      fetchData();
    } else {
      showToast(res.error || 'Gagal menyimpan barang!', 'danger');
    }
  };

  const handleUpdateBarang = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateBarang(editForm);
    if (res.success) {
      showToast(`Data barang "${editForm.nama}" berhasil diperbarui!`);
      setEditItem(null);
      fetchData();
    } else {
      showToast(res.error || 'Gagal mengedit barang!', 'danger');
    }
  };

  const handleAction = async (e: React.FormEvent, tipe: 'PAKAI' | 'RESTOCK' | 'PINJAM' | 'KEMBALI') => {
    e.preventDefault();
    const dateToUse =
      (tipe === 'PINJAM' || tipe === 'KEMBALI') && waktu
        ? `${dateStr || new Date().toLocaleDateString('id-ID')} jam ${waktu}`
        : dateStr || new Date().toLocaleDateString('id-ID');

    const currentUserId =
      typeof window !== 'undefined' ? localStorage.getItem('user_id') || undefined : undefined;

    let res;
    if (tipe === 'PAKAI' && usageItem) {
      res = await recordUsage({
        id: usageItem.id,
        jumlahPakai: qty,
        tanggal: dateToUse,
        keterangan: keterangan || 'Dipakai',
        userId: currentUserId,
      });
    } else if (tipe === 'RESTOCK' && restockItem) {
      res = await restockBarang({
        id: restockItem.id,
        jumlahTambah: qty,
        tanggal: dateToUse,
        userId: currentUserId,
      });
    } else if (tipe === 'PINJAM' && borrowItem) {
      res = await pinjamAlat({
        id: borrowItem.id,
        jumlah: qty,
        tanggal: dateToUse,
        keterangan,
        userId: currentUserId,
      });
    } else if (tipe === 'KEMBALI' && returnItem) {
      res = await kembalikanAlat({
        id: returnItem.id,
        jumlah: qty,
        tanggal: dateToUse,
        keterangan,
        userId: currentUserId,
      });
    }

    if (res?.success) {
      showToast(`Aksi ${tipe} berhasil dicatat!`);
      resetForm();
      fetchData();
    } else {
      showToast(res?.error || 'Gagal eksekusi aksi!', 'danger');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await deleteBarang(deleteTarget.id);
    if (res.success) {
      showToast(`Barang ${deleteTarget.nama} berhasil dihapus!`, 'danger');
      setDeleteTarget(null);
      fetchData();
    } else {
      showToast(res.error || 'Gagal menghapus barang!', 'danger');
      setDeleteTarget(null);
    }
  };

  const categories = ['Semua', 'Barang Habis Pakai', 'Spare Part / Suku Cadang', 'Alat Kerja'];

  return (
    <div className="space-y-6 relative">
      {/* Toast Notifikasi Melayang */}
      {toast?.show && (
        <div
          className={`fixed top-5 right-5 z-50 px-5 py-3.5 rounded-2xl shadow-2xl text-white font-bold flex items-center gap-3 animate-bounce ${
            toast.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'
          }`}
        >
          <span>{toast.type === 'success' ? '✓' : '⚠'}</span>
          <span className="text-sm">{toast.msg}</span>
        </div>
      )}

      {/* Bar Pencarian + Dropdown Kategori + Tombol Tambah */}
      <div className="flex flex-col sm:flex-row justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-sm gap-4 items-stretch sm:items-center">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama barang atau ID..."
          className="w-full sm:max-w-xs px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-[#2D2A70] focus:outline-none"
        />

        {/* Filter Dropdown Kategori */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 border border-slate-200 px-4 py-2.5 rounded-xl font-bold text-xs text-[#2D2A70] flex items-center justify-between gap-3 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <span className="text-slate-400 font-normal">Kategori:</span>
              <span className="font-black text-[#F36F21]">{activeTab}</span>
            </span>
            <svg
              className={`w-4 h-4 text-slate-500 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {isDropdownOpen && (
            <div className="absolute left-0 right-0 sm:left-auto sm:right-0 mt-2 w-full sm:w-64 bg-white border border-slate-200 rounded-2xl shadow-xl z-30 overflow-hidden py-1 animate-in fade-in zoom-in-95 duration-150">
              {categories.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => {
                    setActiveTab(cat);
                    setIsDropdownOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2.5 text-xs font-bold transition-colors flex items-center justify-between ${
                    activeTab === cat ? 'bg-[#2D2A70] text-white' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{cat}</span>
                  {activeTab === cat && <span>✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="bg-[#F36F21] hover:bg-[#d85e18] text-white px-5 py-2.5 rounded-xl font-bold text-sm whitespace-nowrap shadow-sm transition-colors"
        >
          + Barang Baru
        </button>
      </div>

      {/* Tabel Inventori */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-visible shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[820px]">
            <thead className="bg-[#2D2A70] text-white font-semibold text-xs uppercase text-center">
              <tr>
                <th className="px-4 py-4">No</th>
                <th className="px-4 py-4 text-left">Nama Bahan / Alat</th>
                <th className="px-4 py-4">ID Barang</th>
                <th className="px-4 py-4">Kategori</th>
                <th className="px-4 py-4 bg-emerald-900">Stok Akhir</th>
                <th className="px-4 py-4 bg-slate-900">Aksi Inventory</th>
              </tr>
            </thead>
            <tbody className="divide-y text-center">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-slate-400 font-bold">
                    Memuat data inventori...
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-slate-400 font-bold">
                    Tidak ada barang di kategori &ldquo;{activeTab}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredData.map((item, index) => {
                  const isRowMenuOpen = openActionRowId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">{index + 1}</td>
                      <td className="px-4 py-3 text-left font-bold text-slate-800">{item.nama}</td>
                      <td className="px-4 py-3 font-mono text-blue-600 font-bold text-xs">{item.idBarang}</td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-600">{item.kategori}</td>
                      <td className="px-4 py-3 font-black text-emerald-700">
                        {item.jumlahAkhir} {item.satuan}
                      </td>
                      <td className="px-4 py-3 relative" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setOpenActionRowId(isRowMenuOpen ? null : item.id)}
                          className="inline-flex items-center gap-2 bg-[#2D2A70] hover:bg-[#3e3a94] text-white px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors shadow-sm"
                        >
                          <span>Aksi</span>
                          <svg
                            className={`w-3.5 h-3.5 transition-transform ${isRowMenuOpen ? 'rotate-180' : ''}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>

                        {isRowMenuOpen && (
                          <div className="absolute right-6 mt-1.5 w-44 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 py-1.5 text-left animate-in fade-in zoom-in-95 duration-150">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="w-full px-4 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50 flex items-center gap-2"
                            >
                              <span>✎</span>
                              <span>Edit Data</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setOpenActionRowId(null);
                                setRestockItem(item);
                              }}
                              className="w-full px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 flex items-center gap-2"
                            >
                              <span>+</span>
                              <span>Tambah Stok</span>
                            </button>

                            {item.kategori === 'Alat Kerja' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    setBorrowItem(item);
                                  }}
                                  className="w-full px-4 py-2 text-xs font-bold text-purple-700 hover:bg-purple-50 flex items-center gap-2"
                                >
                                  <span>↗</span>
                                  <span>Pinjam Alat</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    setReturnItem(item);
                                  }}
                                  className="w-full px-4 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
                                >
                                  <span>↙</span>
                                  <span>Kembalikan</span>
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionRowId(null);
                                  setUsageItem(item);
                                }}
                                className="w-full px-4 py-2 text-xs font-bold text-[#F36F21] hover:bg-orange-50 flex items-center gap-2"
                              >
                                <span>−</span>
                                <span>Pakai Barang</span>
                              </button>
                            )}

                            <div className="my-1 border-t border-slate-100" />

                            <button
                              type="button"
                              onClick={() => {
                                setOpenActionRowId(null);
                                setDeleteTarget({ id: item.id, nama: item.nama });
                              }}
                              className="w-full px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-2"
                            >
                              <span>✕</span>
                              <span>Hapus Barang</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Universal Action (Pinjam/Kembali/Pakai/Restock) */}
      {(usageItem || restockItem || borrowItem || returnItem) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div
              className={`p-4 text-white font-bold flex justify-between ${
                borrowItem
                  ? 'bg-purple-600'
                  : returnItem
                  ? 'bg-emerald-600'
                  : usageItem
                  ? 'bg-[#F36F21]'
                  : 'bg-blue-600'
              }`}
            >
              <h3>
                {borrowItem
                  ? 'Peminjaman Alat'
                  : returnItem
                  ? 'Pengembalian Alat'
                  : usageItem
                  ? 'Pakai Barang'
                  : 'Restock Barang'}
              </h3>
              <button type="button" onClick={resetForm} className="hover:opacity-75">
                &times;
              </button>
            </div>
            <form
              onSubmit={(e) =>
                handleAction(
                  e,
                  borrowItem ? 'PINJAM' : returnItem ? 'KEMBALI' : usageItem ? 'PAKAI' : 'RESTOCK'
                )
              }
              className="p-6 space-y-4"
            >
              <p className="font-bold text-slate-800">
                {(borrowItem || returnItem || usageItem || restockItem).nama}
              </p>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold mb-1">Jumlah</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full border p-2 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="w-full border p-2 rounded-xl text-sm"
                  />
                </div>
              </div>

              {(borrowItem || returnItem) && (
                <div>
                  <label className="block text-xs font-bold mb-1">Jam (Waktu)</label>
                  <input
                    type="time"
                    required
                    value={waktu}
                    onChange={(e) => setWaktu(e.target.value)}
                    className="w-full border p-2 rounded-xl text-sm"
                  />
                </div>
              )}

              {(borrowItem || returnItem || usageItem) && (
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {borrowItem
                      ? 'Nama Peminjam & Keperluan'
                      : returnItem
                      ? 'Pengembali & Kondisi'
                      : 'Keterangan Pemakaian'}
                  </label>
                  <input
                    type="text"
                    required={!!borrowItem || !!returnItem}
                    value={keterangan}
                    onChange={(e) => setKeterangan(e.target.value)}
                    placeholder={
                      borrowItem ? 'Cth: Niko - Perawatan Wesel' : 'Cth: Niko - Alat Utuh'
                    }
                    className="w-full border p-2 rounded-xl text-sm"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 bg-slate-100 rounded-xl text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Input Barang (ID Barang Auto-Generate Singkat) */}
      {isInputModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl">
            <h2 className="font-bold text-slate-800 mb-4">Input Barang Baru</h2>
            <form onSubmit={handleAddBarang} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nama Barang</label>
                <input
                  required
                  placeholder="Nama Barang"
                  value={newItem.nama}
                  className="w-full border p-2.5 rounded-xl"
                  onChange={(e) => setNewItem({ ...newItem, nama: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  ID Barang (Otomatis Unik)
                </label>
                <div className="flex gap-2">
                  <input
                    required
                    value={newItem.idBarang}
                    placeholder="STL-XXXX"
                    className="w-full border p-2.5 rounded-xl font-mono uppercase font-bold text-blue-700"
                    onChange={(e) =>
                      setNewItem({ ...newItem, idBarang: e.target.value.toUpperCase() })
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setNewItem({ ...newItem, idBarang: generateShortItemCode() })
                    }
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold shrink-0"
                    title="Generate kode baru"
                  >
                    Acak
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Kategori</label>
                <select
                  value={newItem.kategori}
                  className="w-full border p-2.5 rounded-xl"
                  onChange={(e) => setNewItem({ ...newItem, kategori: e.target.value })}
                >
                  <option>Barang Habis Pakai</option>
                  <option>Spare Part / Suku Cadang</option>
                  <option>Alat Kerja</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Lokasi Rak</label>
                <input
                  required
                  placeholder="Lokasi Rak"
                  value={newItem.lokasi}
                  className="w-full border p-2.5 rounded-xl"
                  onChange={(e) => setNewItem({ ...newItem, lokasi: e.target.value })}
                />
              </div>

              <div className="flex gap-2">
                <div className="w-1/2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Jumlah Awal</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newItem.jumlahAwal}
                    className="w-full border p-2.5 rounded-xl"
                    onChange={(e) =>
                      setNewItem({ ...newItem, jumlahAwal: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="w-1/2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Satuan</label>
                  <input
                    required
                    placeholder="UNIT/PCS/m"
                    value={newItem.satuan}
                    className="w-full border p-2.5 rounded-xl uppercase"
                    onChange={(e) => setNewItem({ ...newItem, satuan: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-4 pt-2">
                <button
                  type="button"
                  onClick={() => setIsInputModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 rounded-xl text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#F36F21] text-white rounded-xl text-xs font-bold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Barang */}
      {editItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl">
            <h2 className="font-bold text-slate-800 mb-4">Edit Data Barang</h2>
            <form onSubmit={handleUpdateBarang} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nama Barang</label>
                <input
                  required
                  value={editForm.nama}
                  className="w-full border p-2.5 rounded-xl"
                  onChange={(e) => setEditForm({ ...editForm, nama: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">ID Barang</label>
                <input
                  required
                  value={editForm.idBarang}
                  className="w-full border p-2.5 rounded-xl font-mono uppercase font-bold text-blue-700"
                  onChange={(e) =>
                    setEditForm({ ...editForm, idBarang: e.target.value.toUpperCase() })
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Kategori</label>
                <select
                  value={editForm.kategori}
                  className="w-full border p-2.5 rounded-xl"
                  onChange={(e) => setEditForm({ ...editForm, kategori: e.target.value })}
                >
                  <option>Barang Habis Pakai</option>
                  <option>Spare Part / Suku Cadang</option>
                  <option>Alat Kerja</option>
                </select>
              </div>

              <div className="flex gap-2">
                <div className="w-1/2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Lokasi Rak</label>
                  <input
                    required
                    value={editForm.lokasi}
                    className="w-full border p-2.5 rounded-xl"
                    onChange={(e) => setEditForm({ ...editForm, lokasi: e.target.value })}
                  />
                </div>
                <div className="w-1/2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Satuan</label>
                  <input
                    required
                    value={editForm.satuan}
                    className="w-full border p-2.5 rounded-xl uppercase"
                    onChange={(e) => setEditForm({ ...editForm, satuan: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-4 pt-2">
                <button
                  type="button"
                  onClick={() => setEditItem(null)}
                  className="px-4 py-2 bg-slate-100 rounded-xl text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#2D2A70] text-white rounded-xl text-xs font-bold"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Modal Konfirmasi Hapus Data Inventory */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 text-center space-y-4">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto text-2xl font-bold shadow-inner">
              !
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-800">Hapus Data Barang?</h3>
              <p className="text-slate-500 text-xs mt-1.5 leading-relaxed">
                Tindakan ini akan menghapus permanen barang{' '}
                <span className="font-bold text-slate-800">{deleteTarget.nama}</span> dari sistem
                inventori.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-2xl text-xs transition-colors shadow-md"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}