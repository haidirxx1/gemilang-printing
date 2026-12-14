-- GEMILANG PRINTING
-- Migrasi aman untuk fitur Bahan Customer dan DTF + KAOS.
-- Jalankan sekali di Supabase SQL Editor pada proyek yang sedang dipakai.

-- Tambahkan kategori baru tanpa mengubah data kategori lama.
ALTER TYPE public.production_category ADD VALUE IF NOT EXISTS 'DTF + KAOS';

-- Bahan Customer tetap dicatat sebagai produksi, tetapi sumbernya dapat dibedakan.
ALTER TABLE public.production_items
  ADD COLUMN IF NOT EXISTS material_source text NOT NULL DEFAULT 'Bahan Toko';

-- Keterangan manual memakai kolom notes yang sudah tersedia.
-- Lebar dan panjang boleh NULL khusus pekerjaan DTF + KAOS (pencatatan PCS).
ALTER TABLE public.production_items
  ALTER COLUMN width_cm DROP NOT NULL,
  ALTER COLUMN length_cm DROP NOT NULL;

-- Validasi sumber bahan agar nilai yang tersimpan konsisten.
ALTER TABLE public.production_items
  DROP CONSTRAINT IF EXISTS production_items_material_source_check;

ALTER TABLE public.production_items
  ADD CONSTRAINT production_items_material_source_check
  CHECK (material_source IN ('Bahan Toko', 'Bahan Customer'));

-- Catatan:
-- 1. Data lama otomatis dianggap Bahan Toko.
-- 2. Kolom notes yang sudah ada dipakai untuk keterangan manual.
-- 3. DTF + KAOS disimpan dengan width_cm dan length_cm NULL serta qty dalam PCS.
-- 4. area_m2 tetap NULL untuk DTF + KAOS; data lama tidak diubah.
