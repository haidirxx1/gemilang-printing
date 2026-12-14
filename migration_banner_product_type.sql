-- Tambahkan jenis produk banner tanpa mengubah kategori Outdoor/Indoor.
-- Jalankan sekali di Supabase SQL Editor.
alter table public.production_items
add column if not exists product_type text not null default 'Cetak Biasa';
