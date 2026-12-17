'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  getInventory,
  addBarang,
  updateBarang,
  importBarangSab,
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

function parseNumberLoose(raw?: string) {
  if (!raw) return 0;
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return 0;
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, ''));
  }
  return Number(cleaned.replace(/,/g, '.')) || 0;
}

function formatRupiahNumber(val?: number | null) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '-';
  return Number(val).toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

const emptySabFields = {
  sl: '',
  valueUnrestricted: 0,
  crcy: 'IDR',
  sloc: 'S051',
  plnt: 'B060',
  mtyp: 'YSP',
  transitTransf: 0,
};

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
  const [isImportSabOpen, setIsImportSabOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);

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
    ...emptySabFields,
  });

  const [editForm, setEditForm] = useState({
    id: '',
    nama: '',
    idBarang: '',
    kategori: 'Barang Habis Pakai',
    lokasi: '',
    satuan: 'UNIT',
    ...emptySabFields,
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

  useEffect(() => {
    const handleOutsideClick = () => setOpenActionRowId(null);
    if (openActionRowId) {
      window.addEventListener('click', handleOutsideClick);
      return () => window.removeEventListener('click', handleOutsideClick);
    }
  }, [openActionRowId]);

  const isSabMode = activeTab === 'BARANG SAB';

  const openAddModal = () => {
    const defaultCategory = activeTab !== 'Semua' ? activeTab : 'Barang Habis Pakai';
    setNewItem({
      nama: '',
      idBarang: defaultCategory === 'BARANG SAB' ? '' : generateShortItemCode(),
      kategori: defaultCategory,
      lokasi: defaultCategory === 'BARANG SAB' ? 'S051' : '',
      jumlahAwal: 1,
      satuan: defaultCategory === 'BARANG SAB' ? 'UN' : 'UNIT',
      ...emptySabFields,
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
      sl: item.sl || '',
      valueUnrestricted: Number(item.valueUnrestricted) || 0,
      crcy: item.crcy || 'IDR',
      sloc: item.sloc || 'S051',
      plnt: item.plnt || 'B060',
      mtyp: item.mtyp || 'YSP',
      transitTransf: Number(item.transitTransf) || 0,
    });
  };

  const filteredData = data.filter((item) => {
    const matchesTab = activeTab === 'Semua' || item.kategori === activeTab;
    const matchesSearch =
      item.nama.toLowerCase().includes(search.toLowerCase()) ||
      item.idBarang.toLowerCase().includes(search.toLowerCase()) ||
      (item.sloc || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.plnt || '').toLowerCase().includes(search.toLowerCase());
    return matchesTab && matchesSearch;
  });

  const totalSabValue = filteredData.reduce(
    (sum, item) => sum + (Number(item.valueUnrestricted) || 0),
    0
  );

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
    const currentUserId =
      typeof window !== 'undefined' ? localStorage.getItem('user_id') || undefined : undefined;
    const payload = {
      ...newItem,
      idBarang: (newItem.idBarang || generateShortItemCode()).trim().toUpperCase(),
      userId: currentUserId,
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
        ...emptySabFields,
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

  const handleImportSab = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = importText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed = lines.map((line) => {
      const cols = line.includes('\t')
        ? line.split('\t').map((c) => c.trim())
        : line.split(';').length > 2
        ? line.split(';').map((c) => c.trim())
        : line.split(',').map((c) => c.trim());

      return {
        idBarang: cols[0] || '',
        nama: cols[1] || '',
        sl: cols[2] || '',
        satuan: cols[3] || 'UN',
        jumlahAwal: parseNumberLoose(cols[4]),
        valueUnrestricted: parseNumberLoose(cols[5]),
        crcy: cols[6] || 'IDR',
        sloc: cols[7] || 'S051',
        plnt: cols[8] || 'B060',
        mtyp: cols[9] || 'YSP',
        transitTransf: parseNumberLoose(cols[10]),
      };
    });

    setImporting(true);
    const currentUserId =
      typeof window !== 'undefined' ? localStorage.getItem('user_id') || undefined : undefined;
    const res = await importBarangSab(parsed, currentUserId);
    setImporting(false);

    if (res.success) {
      showToast(
        `Import selesai: ${res.inserted} masuk${res.skipped ? `, ${res.skipped} dilewati` : ''}!`
      );
      setImportText('');
      setIsImportSabOpen(false);
      fetchData();
    } else {
      showToast(res.error || 'Gagal import data!', 'danger');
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

  const categories = [
    'Semua',
    'Barang Habis Pakai',
    'Spare Part / Suku Cadang',
    'Alat Kerja',
    'BARANG SAB',
  ];

  const renderActionCell = (item: any) => {
    const isRowMenuOpen = openActionRowId === item.id;
    return (
      <td className="px-4 py-3 relative text-center" onClick={(e) => e.stopPropagation()}>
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
    );
  };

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
          placeholder="Cari nama, material, ID, SLoc..."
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

        <div className="flex items-center gap-2 shrink-0">
          {isSabMode && (
            <button
              type="button"
              onClick={() => setIsImportSabOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm whitespace-nowrap shadow-sm transition-colors"
            >
              Import SAB
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="bg-[#F36F21] hover:bg-[#d85e18] text-white px-5 py-2.5 rounded-xl font-bold text-sm whitespace-nowrap shadow-sm transition-colors"
          >
            + Barang Baru
          </button>
        </div>
      </div>

      {/* Tabel Inventori: Mode Khusus BARANG SAB vs Tabel Standar */}
      {isSabMode ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-visible shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[1150px]">
              <thead className="bg-[#2D2A70] text-white font-semibold uppercase text-center">
                <tr>
                  <th className="px-3 py-3.5 text-left">Material</th>
                  <th className="px-3 py-3.5 text-left">Material Description</th>
                  <th className="px-2.5 py-3.5">SL</th>
                  <th className="px-2.5 py-3.5">BUn</th>
                  <th className="px-3 py-3.5 bg-emerald-900">Unrestricted</th>
                  <th className="px-3 py-3.5">Value Unrestricted</th>
                  <th className="px-2.5 py-3.5">Crcy</th>
                  <th className="px-2.5 py-3.5">SLoc</th>
                  <th className="px-2.5 py-3.5">Plnt</th>
                  <th className="px-2.5 py-3.5">MTyp</th>
                  <th className="px-3 py-3.5">Transit/Transf.</th>
                  <th className="px-3 py-3.5 bg-slate-900">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="py-8 text-center text-slate-400 font-bold">
                      Memuat data BARANG SAB...
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-8 text-center text-slate-400 font-bold">
                      Belum ada data pada kategori BARANG SAB.
                    </td>
                  </tr>
                ) : (
                  <>
                    {filteredData.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono font-bold text-blue-700 whitespace-nowrap">
                          {item.idBarang}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-slate-800">{item.nama}</td>
                        <td className="px-2.5 py-2.5 text-center text-slate-600">{item.sl || ''}</td>
                        <td className="px-2.5 py-2.5 text-center font-semibold text-slate-700">
                          {item.satuan}
                        </td>
                        <td className="px-3 py-2.5 text-right font-black text-emerald-700">
                          {formatRupiahNumber(item.jumlahAkhir)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-800">
                          {formatRupiahNumber(item.valueUnrestricted)}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-semibold text-slate-600">
                          {item.crcy || 'IDR'}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono text-slate-700">
                          {item.sloc || item.lokasi || '-'}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono text-slate-700">
                          {item.plnt || '-'}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono text-slate-700">
                          {item.mtyp || '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                          {formatRupiahNumber(item.transitTransf ?? 0)}
                        </td>
                        {renderActionCell(item)}
                      </tr>
                    ))}
                    <tr className="bg-amber-50/90 font-black text-slate-900 border-t-2 border-slate-300">
                      <td colSpan={5} className="px-3 py-3 text-xs uppercase tracking-wider">
                        Total Value Unrestricted ({filteredData.length} Item)
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-sm text-[#2D2A70]">
                        {formatRupiahNumber(totalSabValue)}
                      </td>
                      <td className="px-2.5 py-3 text-center">IDR</td>
                      <td colSpan={5} />
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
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
                  filteredData.map((item, index) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">{index + 1}</td>
                      <td className="px-4 py-3 text-left font-bold text-slate-800">{item.nama}</td>
                      <td className="px-4 py-3 font-mono text-blue-600 font-bold text-xs">
                        {item.idBarang}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-600">{item.kategori}</td>
                      <td className="px-4 py-3 font-black text-emerald-700">
                        {item.jumlahAkhir} {item.satuan}
                      </td>
                      {renderActionCell(item)}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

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

      {/* Modal Input Barang */}
      {isInputModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="font-bold text-slate-800 mb-4">Input Barang Baru</h2>
            <form onSubmit={handleAddBarang} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Kategori</label>
                <select
                  value={newItem.kategori}
                  className="w-full border p-2.5 rounded-xl"
                  onChange={(e) =>
                    setNewItem({
                      ...newItem,
                      kategori: e.target.value,
                      satuan: e.target.value === 'BARANG SAB' ? 'UN' : newItem.satuan,
                    })
                  }
                >
                  <option>Barang Habis Pakai</option>
                  <option>Spare Part / Suku Cadang</option>
                  <option>Alat Kerja</option>
                  <option>BARANG SAB</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {newItem.kategori === 'BARANG SAB' ? 'Material Description' : 'Nama Barang'}
                </label>
                <input
                  required
                  placeholder={
                    newItem.kategori === 'BARANG SAB'
                      ? 'Cth: SENSOR ZK24-2'
                      : 'Nama Barang'
                  }
                  value={newItem.nama}
                  className="w-full border p-2.5 rounded-xl"
                  onChange={(e) => setNewItem({ ...newItem, nama: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {newItem.kategori === 'BARANG SAB'
                    ? 'Material (Kode Unik)'
                    : 'ID Barang (Otomatis Unik)'}
                </label>
                <div className="flex gap-2">
                  <input
                    required
                    value={newItem.idBarang}
                    placeholder={newItem.kategori === 'BARANG SAB' ? 'Cth: 110005446' : 'STL-XXXX'}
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

              {newItem.kategori === 'BARANG SAB' ? (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">SL</label>
                      <input
                        value={newItem.sl}
                        placeholder="Opsional"
                        className="w-full border p-2 rounded-xl"
                        onChange={(e) => setNewItem({ ...newItem, sl: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">BUn</label>
                      <input
                        required
                        value={newItem.satuan}
                        placeholder="UN / SET / PC"
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setNewItem({ ...newItem, satuan: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Unrestricted
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={newItem.jumlahAwal}
                        className="w-full border p-2 rounded-xl"
                        onChange={(e) =>
                          setNewItem({ ...newItem, jumlahAwal: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Value Unrestricted
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={newItem.valueUnrestricted}
                        placeholder="58222000"
                        className="w-full border p-2 rounded-xl"
                        onChange={(e) =>
                          setNewItem({
                            ...newItem,
                            valueUnrestricted: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Crcy</label>
                      <input
                        value={newItem.crcy}
                        placeholder="IDR"
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setNewItem({ ...newItem, crcy: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">SLoc</label>
                      <input
                        value={newItem.sloc}
                        placeholder="S051"
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setNewItem({ ...newItem, sloc: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Plnt</label>
                      <input
                        value={newItem.plnt}
                        placeholder="B060"
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setNewItem({ ...newItem, plnt: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">MTyp</label>
                      <input
                        value={newItem.mtyp}
                        placeholder="YSP"
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setNewItem({ ...newItem, mtyp: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Transit/Trf
                      </label>
                      <input
                        type="number"
                        value={newItem.transitTransf}
                        className="w-full border p-2 rounded-xl"
                        onChange={(e) =>
                          setNewItem({ ...newItem, transitTransf: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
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
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Jumlah Awal
                      </label>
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
                </>
              )}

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

      {/* Modal Import Cepat BARANG SAB */}
      {isImportSabOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-2xl shadow-2xl">
            <h2 className="font-bold text-slate-800 mb-1">Import Cepat Data BARANG SAB</h2>
            <p className="text-xs text-slate-500 mb-3">
              Copy-paste baris data dari Excel/SAP (1 baris = 1 item). Urutan kolom: Material,
              Material Description, SL, BUn, Unrestricted, Value Unrestricted, Crcy, SLoc, Plnt,
              MTyp, Transit/Transf.
            </p>
            <form onSubmit={handleImportSab} className="space-y-3">
              <textarea
                rows={7}
                required
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'110005446\tSENSOR ZK24-2\t\tUn\t2\t58.222.000\tIDR\tS051\tB060\tYSP\t0'}
                className="w-full border p-3 rounded-xl text-xs font-mono"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsImportSabOpen(false)}
                  className="px-4 py-2 bg-slate-100 rounded-xl text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white rounded-xl text-xs font-bold"
                >
                  {importing ? 'Meng-import...' : 'Proses Import'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Barang */}
      {editItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="font-bold text-slate-800 mb-4">Edit Data Barang</h2>
            <form onSubmit={handleUpdateBarang} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {editForm.kategori === 'BARANG SAB' ? 'Material Description' : 'Nama Barang'}
                </label>
                <input
                  required
                  value={editForm.nama}
                  className="w-full border p-2.5 rounded-xl"
                  onChange={(e) => setEditForm({ ...editForm, nama: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {editForm.kategori === 'BARANG SAB' ? 'Material' : 'ID Barang'}
                </label>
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
                  <option>BARANG SAB</option>
                </select>
              </div>

              {editForm.kategori === 'BARANG SAB' ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">SL</label>
                      <input
                        value={editForm.sl}
                        className="w-full border p-2 rounded-xl"
                        onChange={(e) => setEditForm({ ...editForm, sl: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">BUn</label>
                      <input
                        required
                        value={editForm.satuan}
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setEditForm({ ...editForm, satuan: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Value Unrestricted
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={editForm.valueUnrestricted}
                        className="w-full border p-2 rounded-xl"
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            valueUnrestricted: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Crcy</label>
                      <input
                        value={editForm.crcy}
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setEditForm({ ...editForm, crcy: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">SLoc</label>
                      <input
                        value={editForm.sloc}
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setEditForm({ ...editForm, sloc: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Plnt</label>
                      <input
                        value={editForm.plnt}
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setEditForm({ ...editForm, plnt: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">MTyp</label>
                      <input
                        value={editForm.mtyp}
                        className="w-full border p-2 rounded-xl uppercase"
                        onChange={(e) => setEditForm({ ...editForm, mtyp: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Transit/Trf
                      </label>
                      <input
                        type="number"
                        value={editForm.transitTransf}
                        className="w-full border p-2 rounded-xl"
                        onChange={(e) =>
                          setEditForm({ ...editForm, transitTransf: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                </>
              ) : (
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
              )}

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