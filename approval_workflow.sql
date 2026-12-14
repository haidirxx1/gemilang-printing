-- GEMILANG PRINTING: ALUR PERSETUJUAN LAPORAN
-- Jalankan satu kali di Supabase SQL Editor.
-- Laporan lama dipertahankan sebagai APPROVED agar arsip dan dashboard lama tidak hilang.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public'
      AND table_name='production_reports'
      AND column_name='approval_status'
  ) THEN
    ALTER TABLE public.production_reports
      ADD COLUMN approval_status text NOT NULL DEFAULT 'pending';
    UPDATE public.production_reports
      SET approval_status='approved';
  END IF;
END $$;

ALTER TABLE public.production_reports
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES public.profiles(id);
ALTER TABLE public.production_reports
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='production_reports_approval_status_check'
      AND conrelid='public.production_reports'::regclass
  ) THEN
    ALTER TABLE public.production_reports
      ADD CONSTRAINT production_reports_approval_status_check
      CHECK (approval_status IN ('pending','approved','rejected'));
  END IF;
END $$;

-- Hapus seluruh policy lama pada dua tabel ini agar tidak ada policy SELECT/INSERT
-- yang lebih longgar dan membatalkan aturan persetujuan yang baru.
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname='public'
      AND tablename IN ('production_reports','production_items')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
      p.policyname, p.schemaname, p.tablename);
  END LOOP;
END $$;

-- LAPORAN: publik hanya membaca laporan yang sudah disetujui.
CREATE POLICY "Read approved reports publicly"
ON public.production_reports
FOR SELECT TO anon, authenticated
USING (approval_status='approved');

-- Pemilik dapat membaca semua status; petugas hanya laporan approved dan pending miliknya.
CREATE POLICY "Active users read allowed reports"
ON public.production_reports
FOR SELECT TO authenticated
USING (
  public.is_active_user()
  AND (
    public.current_app_role()='owner'::public.app_role
    OR approval_status='approved'
    OR (approval_status='pending' AND created_by=auth.uid())
  )
);

-- Semua laporan baru wajib berstatus pending.
CREATE POLICY "Active users submit pending reports"
ON public.production_reports
FOR INSERT TO authenticated
WITH CHECK (
  public.is_active_user()
  AND created_by=auth.uid()
  AND approval_status='pending'
);

-- Hanya pemilik yang dapat mengubah status, mengoreksi, atau menghapus laporan.
CREATE POLICY "Owner updates reports"
ON public.production_reports
FOR UPDATE TO authenticated
USING (public.is_active_user() AND public.current_app_role()='owner'::public.app_role)
WITH CHECK (public.is_active_user() AND public.current_app_role()='owner'::public.app_role);

CREATE POLICY "Owner deletes reports"
ON public.production_reports
FOR DELETE TO authenticated
USING (public.is_active_user() AND public.current_app_role()='owner'::public.app_role);

-- RINCIAN: publik hanya membaca rincian dari laporan approved.
CREATE POLICY "Read approved items publicly"
ON public.production_items
FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.production_reports r
    WHERE r.id=report_id AND r.approval_status='approved'
  )
);

-- Pemilik membaca semua rincian; petugas hanya rincian laporan approved atau pending miliknya.
CREATE POLICY "Active users read allowed items"
ON public.production_items
FOR SELECT TO authenticated
USING (
  public.is_active_user()
  AND EXISTS (
    SELECT 1 FROM public.production_reports r
    WHERE r.id=report_id
      AND (
        public.current_app_role()='owner'::public.app_role
        OR r.approval_status='approved'
        OR (r.approval_status='pending' AND r.created_by=auth.uid())
      )
  )
);

-- Petugas hanya dapat menambahkan rincian ke laporan pending miliknya.
-- Pemilik dapat menambahkan rincian saat mengoreksi laporan.
CREATE POLICY "Active users insert allowed items"
ON public.production_items
FOR INSERT TO authenticated
WITH CHECK (
  public.is_active_user()
  AND created_by=auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.production_reports r
    WHERE r.id=report_id
      AND (
        public.current_app_role()='owner'::public.app_role
        OR (r.approval_status='pending' AND r.created_by=auth.uid())
      )
  )
);

CREATE POLICY "Owner updates items"
ON public.production_items
FOR UPDATE TO authenticated
USING (public.is_active_user() AND public.current_app_role()='owner'::public.app_role)
WITH CHECK (public.is_active_user() AND public.current_app_role()='owner'::public.app_role);

CREATE POLICY "Owner deletes items"
ON public.production_items
FOR DELETE TO authenticated
USING (public.is_active_user() AND public.current_app_role()='owner'::public.app_role);
