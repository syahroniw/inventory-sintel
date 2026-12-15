'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';

async function resolveActiveUserId(userId?: string) {
  if (userId) {
    const foundById = await prisma.user.findUnique({ where: { id: userId } });
    if (foundById) return foundById.id;
  }
  const fallbackUser = await prisma.user.findFirst();
  return fallbackUser?.id ?? null;
}

// 1. Ambil Semua Data Inventory
export async function getInventory() {
  try {
    const data = await prisma.barang.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data };
  } catch (error) {
    console.error('Error get inventory:', error);
    return { success: false, error: 'Gagal memuat inventori' };
  }
}

export interface BarangSabFields {
  sl?: string;
  valueUnrestricted?: number;
  crcy?: string;
  sloc?: string;
  plnt?: string;
  mtyp?: string;
  transitTransf?: number;
}

// 2. Tambah Barang Baru (Otomatis Catat Mutasi Masuk Awal)
export async function addBarang(
  data: {
    nama: string;
    idBarang: string;
    kategori: string;
    lokasi: string;
    jumlahAwal: number;
    satuan: string;
    userId?: string;
  } & BarangSabFields
) {
  try {
    const cleanCode = data.idBarang.trim().toUpperCase();
    if (!cleanCode) {
      return { success: false, error: 'ID Barang tidak boleh kosong!' };
    }

    const existing = await prisma.barang.findUnique({ where: { idBarang: cleanCode } });
    if (existing) {
      return { success: false, error: `ID Barang "${cleanCode}" sudah terdaftar!` };
    }

    const activeUserId = await resolveActiveUserId(data.userId);
    const qtyAwal = Number(data.jumlahAwal);

    const barang = await prisma.barang.create({
      data: {
        nama: data.nama.trim(),
        idBarang: cleanCode,
        kategori: data.kategori,
        lokasi: data.lokasi.trim() || data.sloc?.trim() || '-',
        jumlahAwal: qtyAwal,
        jumlahAkhir: qtyAwal,
        satuan: data.satuan.trim().toUpperCase() || 'UN',
        sl: data.sl?.trim() || null,
        valueUnrestricted:
          data.valueUnrestricted !== undefined ? Number(data.valueUnrestricted) : null,
        crcy: data.crcy?.trim().toUpperCase() || 'IDR',
        sloc: data.sloc?.trim().toUpperCase() || null,
        plnt: data.plnt?.trim().toUpperCase() || null,
        mtyp: data.mtyp?.trim().toUpperCase() || null,
        transitTransf: data.transitTransf !== undefined ? Number(data.transitTransf) : 0,
      },
    });

    if (activeUserId) {
      await prisma.mutasi.create({
        data: {
          barangId: barang.id,
          userId: activeUserId,
          tipe: 'MASUK',
          jumlah: qtyAwal,
          tanggal: new Date().toLocaleDateString('id-ID'),
          keterangan: 'Stok Awal / Input Barang Baru',
        },
      });
    }

    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/admin/laporan');
    return { success: true };
  } catch (error) {
    console.error('Error add barang:', error);
    return { success: false, error: 'Gagal menambahkan barang!' };
  }
}

// 3. Edit Data Barang
export async function updateBarang(
  data: {
    id: string;
    nama: string;
    idBarang: string;
    kategori: string;
    lokasi: string;
    satuan: string;
  } & BarangSabFields
) {
  try {
    const cleanCode = data.idBarang.trim().toUpperCase();
    if (!cleanCode) {
      return { success: false, error: 'ID Barang tidak boleh kosong!' };
    }

    const duplicate = await prisma.barang.findFirst({
      where: {
        idBarang: cleanCode,
        NOT: { id: data.id },
      },
    });

    if (duplicate) {
      return { success: false, error: `ID Barang "${cleanCode}" sudah dipakai barang lain!` };
    }

    await prisma.barang.update({
      where: { id: data.id },
      data: {
        nama: data.nama.trim(),
        idBarang: cleanCode,
        kategori: data.kategori,
        lokasi: data.lokasi.trim() || data.sloc?.trim() || '-',
        satuan: data.satuan.trim().toUpperCase() || 'UN',
        sl: data.sl?.trim() || null,
        valueUnrestricted:
          data.valueUnrestricted !== undefined ? Number(data.valueUnrestricted) : null,
        crcy: data.crcy?.trim().toUpperCase() || 'IDR',
        sloc: data.sloc?.trim().toUpperCase() || null,
        plnt: data.plnt?.trim().toUpperCase() || null,
        mtyp: data.mtyp?.trim().toUpperCase() || null,
        transitTransf: data.transitTransf !== undefined ? Number(data.transitTransf) : 0,
      },
    });

    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/admin/laporan');
    return { success: true };
  } catch (error) {
    console.error('Error update barang:', error);
    return { success: false, error: 'Gagal memperbarui data barang!' };
  }
}

// 3b. Import Cepat Banyak Item BARANG SAB
export async function importBarangSab(
  items: Array<{
    idBarang: string;
    nama: string;
    sl?: string;
    satuan: string;
    jumlahAwal: number;
    valueUnrestricted?: number;
    crcy?: string;
    sloc?: string;
    plnt?: string;
    mtyp?: string;
    transitTransf?: number;
  }>,
  userId?: string
) {
  try {
    if (!items.length) {
      return { success: false, error: 'Tidak ada baris data yang valid untuk di-import!' };
    }

    const activeUserId = await resolveActiveUserId(userId);
    let inserted = 0;
    let skipped = 0;

    for (const row of items) {
      const cleanCode = row.idBarang.trim().toUpperCase();
      if (!cleanCode || !row.nama.trim()) {
        skipped += 1;
        continue;
      }

      const existing = await prisma.barang.findUnique({ where: { idBarang: cleanCode } });
      if (existing) {
        skipped += 1;
        continue;
      }

      const qty = Math.max(0, Number(row.jumlahAwal) || 0);
      const created = await prisma.barang.create({
        data: {
          idBarang: cleanCode,
          nama: row.nama.trim(),
          kategori: 'BARANG SAB',
          lokasi: row.sloc?.trim().toUpperCase() || 'S051',
          jumlahAwal: qty,
          jumlahAkhir: qty,
          satuan: row.satuan.trim().toUpperCase() || 'UN',
          sl: row.sl?.trim() || null,
          valueUnrestricted:
            row.valueUnrestricted !== undefined ? Number(row.valueUnrestricted) : null,
          crcy: row.crcy?.trim().toUpperCase() || 'IDR',
          sloc: row.sloc?.trim().toUpperCase() || null,
          plnt: row.plnt?.trim().toUpperCase() || null,
          mtyp: row.mtyp?.trim().toUpperCase() || null,
          transitTransf: row.transitTransf !== undefined ? Number(row.transitTransf) : 0,
        },
      });

      if (activeUserId && qty > 0) {
        await prisma.mutasi.create({
          data: {
            barangId: created.id,
            userId: activeUserId,
            tipe: 'MASUK',
            jumlah: qty,
            tanggal: new Date().toLocaleDateString('id-ID'),
            keterangan: 'Import Stok Awal BARANG SAB',
          },
        });
      }
      inserted += 1;
    }

    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/admin/laporan');
    return {
      success: true,
      inserted,
      skipped,
    };
  } catch (error) {
    console.error('Error import BARANG SAB:', error);
    return { success: false, error: 'Gagal meng-import data BARANG SAB!' };
  }
}

// 4. Restock Barang (+ Stok) -> Tipe MASUK
export async function restockBarang(data: {
  id: string;
  jumlahTambah: number;
  tanggal: string;
  userId?: string;
}) {
  try {
    const barang = await prisma.barang.findUnique({ where: { id: data.id } });
    if (!barang) return { success: false, error: 'Barang tidak ditemukan' };

    const activeUserId = await resolveActiveUserId(data.userId);
    if (!activeUserId) return { success: false, error: 'User tidak ditemukan!' };

    const qtyTambah = Number(data.jumlahTambah);
    const newAkhir = barang.jumlahAkhir + qtyTambah;

    await prisma.$transaction([
      prisma.barang.update({
        where: { id: data.id },
        data: { jumlahAkhir: newAkhir },
      }),
      prisma.mutasi.create({
        data: {
          barangId: barang.id,
          userId: activeUserId,
          tipe: 'MASUK',
          jumlah: qtyTambah,
          tanggal: data.tanggal,
          keterangan: 'Restock / Penambahan Stok',
        },
      }),
    ]);

    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/admin/laporan');
    return { success: true };
  } catch (error) {
    console.error('Error restock:', error);
    return { success: false, error: 'Gagal merestock barang!' };
  }
}

// 5. Pakai Barang Habis Pakai / Spare Part -> Tipe KELUAR
export async function recordUsage(data: {
  id: string;
  jumlahPakai: number;
  tanggal: string;
  keterangan?: string;
  userId?: string;
}) {
  try {
    const barang = await prisma.barang.findUnique({ where: { id: data.id } });
    if (!barang) return { success: false, error: 'Barang tidak ditemukan' };

    const qtyPakai = Number(data.jumlahPakai);
    if (barang.jumlahAkhir < qtyPakai) return { success: false, error: 'Stok tidak cukup!' };

    const activeUserId = await resolveActiveUserId(data.userId);
    if (!activeUserId) return { success: false, error: 'User tidak terdaftar!' };

    const newAkhir = barang.jumlahAkhir - qtyPakai;

    await prisma.$transaction([
      prisma.barang.update({
        where: { id: data.id },
        data: { jumlahAkhir: newAkhir },
      }),
      prisma.mutasi.create({
        data: {
          barangId: barang.id,
          userId: activeUserId,
          tipe: 'KELUAR',
          jumlah: qtyPakai,
          tanggal: data.tanggal,
          keterangan: data.keterangan || 'Barang dipakai / diambil',
        },
      }),
    ]);

    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/admin/laporan');
    return { success: true };
  } catch (error) {
    console.error('Error record usage:', error);
    return { success: false, error: 'Gagal mencatat penggunaan!' };
  }
}

// 6. Pinjam Alat Kerja -> Tipe KELUAR
export async function pinjamAlat(data: {
  id: string;
  jumlah: number;
  tanggal: string;
  keterangan: string;
  userId?: string;
}) {
  try {
    const barang = await prisma.barang.findUnique({ where: { id: data.id } });
    if (!barang) return { success: false, error: 'Alat tidak ditemukan' };

    const qtyPinjam = Number(data.jumlah);
    if (barang.jumlahAkhir < qtyPinjam) {
      return { success: false, error: 'Stok alat tidak mencukupi untuk dipinjam!' };
    }

    const activeUserId = await resolveActiveUserId(data.userId);
    if (!activeUserId) return { success: false, error: 'User tidak terdaftar!' };

    const newAkhir = barang.jumlahAkhir - qtyPinjam;

    await prisma.$transaction([
      prisma.barang.update({
        where: { id: data.id },
        data: { jumlahAkhir: newAkhir },
      }),
      prisma.mutasi.create({
        data: {
          barangId: barang.id,
          userId: activeUserId,
          tipe: 'KELUAR',
          jumlah: qtyPinjam,
          tanggal: data.tanggal,
          keterangan: `PINJAM: ${data.keterangan}`,
        },
      }),
    ]);

    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/admin/laporan');
    return { success: true };
  } catch (error) {
    console.error('Error pinjam alat:', error);
    return { success: false, error: 'Gagal mencatat peminjaman alat!' };
  }
}

// 7. Kembalikan Alat Kerja -> Tipe MASUK
export async function kembalikanAlat(data: {
  id: string;
  jumlah: number;
  tanggal: string;
  keterangan: string;
  userId?: string;
}) {
  try {
    const barang = await prisma.barang.findUnique({ where: { id: data.id } });
    if (!barang) return { success: false, error: 'Alat tidak ditemukan' };

    const activeUserId = await resolveActiveUserId(data.userId);
    if (!activeUserId) return { success: false, error: 'User tidak terdaftar!' };

    const qtyKembali = Number(data.jumlah);
    const newAkhir = barang.jumlahAkhir + qtyKembali;

    await prisma.$transaction([
      prisma.barang.update({
        where: { id: data.id },
        data: { jumlahAkhir: newAkhir },
      }),
      prisma.mutasi.create({
        data: {
          barangId: barang.id,
          userId: activeUserId,
          tipe: 'MASUK',
          jumlah: qtyKembali,
          tanggal: data.tanggal,
          keterangan: `KEMBALI: ${data.keterangan}`,
        },
      }),
    ]);

    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/admin/laporan');
    return { success: true };
  } catch (error) {
    console.error('Error kembalikan alat:', error);
    return { success: false, error: 'Gagal mencatat pengembalian alat!' };
  }
}

// 8. Hapus Barang (Aman dari Foreign Key Constraint Mutasi)
export async function deleteBarang(id: string) {
  try {
    await prisma.$transaction([
      prisma.mutasi.deleteMany({ where: { barangId: id } }),
      prisma.barang.delete({ where: { id } }),
    ]);

    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/admin/laporan');
    return { success: true };
  } catch (error) {
    console.error('Error delete barang:', error);
    return { success: false, error: 'Gagal menghapus barang!' };
  }
}

// 9. Ambil Laporan Mutasi (Untuk Halaman Laporan & Export PDF)
export async function getLaporanMutasi() {
  try {
    const data = await prisma.mutasi.findMany({
      include: {
        barang: true,
        user: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data };
  } catch (error) {
    console.error('Error get laporan mutasi:', error);
    return { success: false, error: 'Gagal memuat laporan mutasi' };
  }
}

// 10. Statistik Dashboard Utama
export async function getDashboardStats() {
  try {
    const allItems = await prisma.barang.findMany();
    const userCount = await prisma.user.count();

    const categories = { ak: 0, hp: 0, sp: 0, sab: 0 };
    let criticalCount = 0;

    allItems.forEach((item) => {
      if (item.kategori === 'Alat Kerja') categories.ak += 1;
      if (item.kategori === 'Barang Habis Pakai') categories.hp += 1;
      if (item.kategori === 'Spare Part / Suku Cadang') categories.sp += 1;
      if (item.kategori === 'BARANG SAB') categories.sab += 1;
      if (item.jumlahAkhir <= 3) criticalCount += 1;
    });

    return {
      success: true,
      stats: {
        totalItems: allItems.length,
        userCount,
        categories,
        criticalCount,
      },
    };
  } catch (error) {
    console.error('Error dashboard stats:', error);
    return { success: false, error: 'Gagal mengambil statistik' };
  }
}