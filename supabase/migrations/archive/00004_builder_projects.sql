-- AI App Builder Tables
-- Run in Supabase SQL editor

CREATE TABLE IF NOT EXISTS public.builder_projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  prompt TEXT DEFAULT '',
  app_type TEXT DEFAULT 'landing',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.builder_files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.builder_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.builder_deployments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'building', 'ready', 'error')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_builder_projects_user ON public.builder_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_builder_files_project ON public.builder_files(project_id);
CREATE INDEX IF NOT EXISTS idx_builder_messages_project ON public.builder_messages(project_id);
CREATE INDEX IF NOT EXISTS idx_builder_deployments_project ON public.builder_deployments(project_id);

-- RLS
ALTER TABLE public.builder_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.builder_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.builder_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.builder_deployments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can CRUD own projects"
  ON public.builder_projects FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can CRUD own files"
  ON public.builder_files FOR ALL
  USING (EXISTS (SELECT 1 FROM public.builder_projects WHERE id = project_id AND user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.builder_projects WHERE id = project_id AND user_id = auth.uid()));

CREATE POLICY "Users can CRUD own messages"
  ON public.builder_messages FOR ALL
  USING (EXISTS (SELECT 1 FROM public.builder_projects WHERE id = project_id AND user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.builder_projects WHERE id = project_id AND user_id = auth.uid()));

CREATE POLICY "Users can CRUD own deployments"
  ON public.builder_deployments FOR ALL
  USING (EXISTS (SELECT 1 FROM public.builder_projects WHERE id = project_id AND user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.builder_projects WHERE id = project_id AND user_id = auth.uid()));
