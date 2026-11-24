import { supabase, isSupabaseConfigured } from "../supabase";
import type { BuilderFile, BuilderMessage, BuilderProject } from "../../types/builder";

interface SupabaseProject {
  id: string;
  user_id: string;
  name: string;
  description: string;
  prompt: string;
  app_type: string;
  created_at: string;
  updated_at: string;
}

interface SupabaseFile {
  id: string;
  project_id: string;
  path: string;
  content: string;
}

export async function createProject(
  name: string,
  description: string,
  prompt: string,
  appType: string,
): Promise<BuilderProject | null> {
  if (isSupabaseConfigured) {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data, error } = await supabase
        .from("builder_projects")
        .insert({ user_id: user.id, name, description, prompt, app_type: appType })
        .select()
        .single();
      if (!error && data) {
        return mapProject(data);
      }
    }
  }
  return null;
}

export async function saveProjectToDB(project: BuilderProject, files: BuilderFile[], messages: BuilderMessage[]): Promise<void> {
  if (!isSupabaseConfigured) return;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  if (project.id && project.id.startsWith("proj_")) {
    const { data, error } = await supabase
      .from("builder_projects")
      .insert({
        user_id: user.id,
        name: project.name,
        description: project.description,
        prompt: project.description,
        app_type: "custom",
      })
      .select()
      .single();

    if (error || !data) return;

    const dbId = data.id;

    for (const file of files) {
      await supabase.from("builder_files").insert({
        project_id: dbId,
        path: file.path,
        content: file.content,
      });
    }

    for (const msg of messages) {
      await supabase.from("builder_messages").insert({
        project_id: dbId,
        role: msg.role,
        content: msg.text,
      });
    }
  }
}

export async function loadProjectsFromDB(): Promise<BuilderProject[]> {
  if (!isSupabaseConfigured) return [];

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("builder_projects")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error || !data) return [];

  const projects: BuilderProject[] = [];
  for (const row of data) {
    const { data: filesData } = await supabase
      .from("builder_files")
      .select("*")
      .eq("project_id", row.id);

      const { data: depsData } = await supabase
        .from("builder_deployments")
        .select("*")
        .eq("project_id", row.id)
        .maybeSingle();

    projects.push({
      id: row.id,
      name: row.name,
      description: row.description || "",
      files: (filesData || []).map((f: SupabaseFile) => ({ path: f.path, content: f.content })),
      dependencies: [],
      env: {},
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deployedUrl: depsData?.url || undefined,
    });
  }

  return projects;
}

function mapProject(data: SupabaseProject): BuilderProject {
  return {
    id: data.id,
    name: data.name,
    description: data.description || "",
    files: [],
    dependencies: [],
    env: {},
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function saveProjectsLocally(project: BuilderProject): Promise<void> {
  const projects = JSON.parse(localStorage.getItem("bf_builder_projects") || "[]");
  const idx = projects.findIndex((p: BuilderProject) => p.id === project.id);
  if (idx >= 0) {
    projects[idx] = { ...projects[idx], ...project };
  } else {
    projects.unshift(project);
  }
  localStorage.setItem("bf_builder_projects", JSON.stringify(projects));
}

export function getLocalProjects(): BuilderProject[] {
  try {
    return JSON.parse(localStorage.getItem("bf_builder_projects") || "[]");
  } catch {
    return [];
  }
}

export function deleteLocalProject(id: string): void {
  const projects = getLocalProjects().filter((p) => p.id !== id);
  localStorage.setItem("bf_builder_projects", JSON.stringify(projects));
}
