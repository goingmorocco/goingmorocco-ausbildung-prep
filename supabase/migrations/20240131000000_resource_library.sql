-- Resource library upgrade
--  * teachers can add PDFs / audio / YouTube / web links (not only admins) and manage what they uploaded
--  * every resource can have a level (A1..C1)
--  * a resource can be marked "free": visible to every signed-in student (free sample), others stay paid-only
--  * new types: 'audio' (file in the private bucket) and 'link' (https URL)
--
-- Safe to re-run. Existing resources keep working unchanged (they stay paid-only).

ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS level TEXT CHECK (level IS NULL OR level IN ('A1','A2','B1','B2','C1'));
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS is_free BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS url TEXT;

ALTER TABLE public.resources DROP CONSTRAINT IF EXISTS resources_type_check;
ALTER TABLE public.resources ADD CONSTRAINT resources_type_check CHECK (type IN ('pdf', 'youtube', 'audio', 'link'));
ALTER TABLE public.resources DROP CONSTRAINT IF EXISTS resources_type_data_check;
ALTER TABLE public.resources ADD CONSTRAINT resources_type_data_check CHECK (
    (type IN ('pdf', 'audio') AND file_path IS NOT NULL) OR
    (type = 'youtube' AND youtube_id IS NOT NULL) OR
    (type = 'link' AND url ~* '^https://')
);

-- Who may see a resource: admins, students who paid for its language, anyone for free items, and the uploader.
DROP POLICY IF EXISTS "Paid members and admins can view resources" ON public.resources;
DROP POLICY IF EXISTS "View resources" ON public.resources;
CREATE POLICY "View resources" ON public.resources FOR SELECT
    USING (public.is_admin() OR public.has_track_access(track) OR is_free OR uploaded_by = auth.uid());

-- Teachers: add resources as themselves, edit/delete only their own. (Admins keep their existing ALL policy.)
DROP POLICY IF EXISTS "Teachers add resources" ON public.resources;
CREATE POLICY "Teachers add resources" ON public.resources FOR INSERT TO authenticated
    WITH CHECK (public.is_staff() AND uploaded_by = auth.uid());
DROP POLICY IF EXISTS "Teachers edit own resources" ON public.resources;
CREATE POLICY "Teachers edit own resources" ON public.resources FOR UPDATE TO authenticated
    USING (public.is_staff() AND uploaded_by = auth.uid()) WITH CHECK (public.is_staff() AND uploaded_by = auth.uid());
DROP POLICY IF EXISTS "Teachers delete own resources" ON public.resources;
CREATE POLICY "Teachers delete own resources" ON public.resources FOR DELETE TO authenticated
    USING (public.is_staff() AND uploaded_by = auth.uid());

-- Files (private bucket): readable for the same people; teachers may upload and remove files of their own resources.
DROP POLICY IF EXISTS "Paid members and admins can read resource files" ON storage.objects;
DROP POLICY IF EXISTS "Read resource files" ON storage.objects;
CREATE POLICY "Read resource files" ON storage.objects FOR SELECT
    USING (bucket_id = 'resources' AND (
        public.is_admin()
        OR EXISTS (SELECT 1 FROM public.resources r
                    WHERE r.file_path = storage.objects.name
                      AND (public.has_track_access(r.track) OR r.is_free OR r.uploaded_by = auth.uid()))
    ));
DROP POLICY IF EXISTS "Teachers upload resource files" ON storage.objects;
CREATE POLICY "Teachers upload resource files" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'resources' AND public.is_staff());
DROP POLICY IF EXISTS "Teachers delete own resource files" ON storage.objects;
CREATE POLICY "Teachers delete own resource files" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'resources' AND public.is_staff()
           AND EXISTS (SELECT 1 FROM public.resources r WHERE r.file_path = storage.objects.name AND r.uploaded_by = auth.uid()));
