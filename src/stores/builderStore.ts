import { create } from "zustand";
import type { BuilderFile, BuilderMessage, BuilderProject, DeployStatus } from "../types/builder";
import type { Product } from "../lib/types";
import { generateCode } from "../lib/builder/ai";
import { createSandbox, writeFiles, runDevServer, destroySandbox } from "../lib/sandbox/e2b";
import { deployAndVerify } from "../lib/deploy/vercel";
import { saveProjectsLocally, getLocalProjects, deleteLocalProject, saveProjectToDB, loadProjectsFromDB } from "../lib/builder/supabase";
import { getThemeById, buildThemePrompt, type BuilderTheme } from "../lib/builder/themes";

function esc(s: string | number | undefined | null): string {
  if (s == null) return "";
  return String(s).replace(/[\\\n\r\t"]/g, (c) => c === "\\" ? "\\\\" : c === "\n" ? "\\n" : c === "\r" ? "\\r" : c === "\t" ? "\\t" : '\\"');
}

function buildProductContext(products: Product[]): string {
  if (products.length === 0) return "";
  return products.map((p, i) =>
    `PRODUCT ${i + 1}:
- Name: ${esc(p.name)}
- Price: $${esc(p.price)}
- Description: ${esc(p.description)}
- Category: ${esc(p.category) || "General"}
- Image: ${esc(p.image_url) || "(use gradient placeholder)"}
- Tags: ${(p.tags || []).map(t => esc(t)).join(", ")}
- SKU: ${esc(p.sku)}`
  ).join("\n\n");
}

let msgCounter = 0;
function genMsgId() { return `msg_${++msgCounter}_${Date.now()}`; }
function genProjectId() { return `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`; }

import type { AIProvider, ProviderInfo } from "../types/builder";
import { getAvailableProviders } from "../lib/builder/ai";

interface BuilderState {
  messages: BuilderMessage[];
  files: BuilderFile[];
  activeFilePath: string | null;
  currentProject: BuilderProject | null;
  projects: BuilderProject[];
  selectedProducts: Product[];
  selectedThemeId: string;
  themeOverrides: Partial<BuilderTheme>;
  previewUrl: string | null;
  sandboxId: string | null;
  loading: boolean;
  streaming: boolean;
  streamedText: string;
  deployStatus: DeployStatus;
  deployedUrl: string | null;
  projectSidebarOpen: boolean;
  showProductPanel: boolean;
  showShopifyDialog: boolean;
  error: string | null;
  aiProvider: AIProvider;
  availableProviders: ProviderInfo[];

  addMessage: (role: "user" | "assistant", text: string, files?: BuilderFile[]) => void;
  setFiles: (files: BuilderFile[]) => void;
  updateFile: (path: string, content: string) => void;
  setActiveFile: (path: string | null) => void;
  setSelectedProducts: (products: Product[]) => void;
  setSelectedTheme: (themeId: string) => void;
  setThemeOverrides: (overrides: Partial<BuilderTheme>) => void;
  setAIProvider: (provider: AIProvider) => void;
  loadAvailableProviders: () => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  regenerateSection: (section: string, currentContent: string) => Promise<void>;
  runSandbox: () => Promise<void>;
  createProject: (name: string, description: string) => Promise<void>;
  loadProject: (project: BuilderProject) => void;
  loadProjects: () => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  setPreviewUrl: (url: string | null) => void;
  setSandboxId: (id: string | null) => void;
  setLoading: (loading: boolean) => void;
  startDeploy: () => Promise<void>;
  setDeployStatus: (status: DeployStatus) => void;
  toggleProjectSidebar: () => void;
  toggleProductPanel: () => void;
  toggleShopifyDialog: () => void;
  setStreamedText: (text: string) => void;
  clearError: () => void;
  autoSave: () => Promise<void>;
  reset: () => void;
}

const initialState = {
  messages: [],
  files: [],
  activeFilePath: null,
  currentProject: null,
  projects: [],
  selectedProducts: [],
  selectedThemeId: "midnight",
  themeOverrides: {},
  previewUrl: null,
  sandboxId: null,
  loading: false,
  streaming: false,
  streamedText: "",
  deployStatus: "idle" as DeployStatus,
  deployedUrl: null,
  projectSidebarOpen: false,
  showProductPanel: false,
  showShopifyDialog: false,
  error: null,
  aiProvider: "auto" as AIProvider,
  availableProviders: [],
};

export const useBuilderStore = create<BuilderState>((set, get) => ({
  ...initialState,

  addMessage: (role, text, files) => {
    const msg: BuilderMessage = { id: genMsgId(), role, text };
    if (files) msg.files = files;
    set((s) => ({ messages: [...s.messages, msg] }));
  },

  setFiles: (files) => {
    set({ files, activeFilePath: files[0]?.path || null });
  },

  updateFile: (path, content) => {
    set((s) => ({
      files: s.files.map((f) => (f.path === path ? { ...f, content } : f)),
    }));
  },

  setActiveFile: (path) => set({ activeFilePath: path }),

  setSelectedProducts: (products) => set({ selectedProducts: products }),
  setSelectedTheme: (themeId) => set({ selectedThemeId: themeId, themeOverrides: {} }),
  setThemeOverrides: (overrides) => set((s) => ({ themeOverrides: { ...s.themeOverrides, ...overrides } })),

  setAIProvider: (provider: AIProvider) => set({ aiProvider: provider }),

  loadAvailableProviders: async () => {
    try {
      const result = await getAvailableProviders();
      set({
        availableProviders: result.providers,
        aiProvider: result.default as AIProvider || "auto",
      });
    } catch (e) {
      console.warn("[BuilderStore] Failed to load providers:", e);
    }
  },

  sendMessage: async (text) => {
    const store = get();
    if (!text.trim() || store.loading) return;

    store.addMessage("user", text);
    set({ loading: true, error: null });

    try {
      const productContext = buildProductContext(store.selectedProducts);
      const theme = { ...getThemeById(store.selectedThemeId), ...store.themeOverrides };
      const themeContext = buildThemePrompt(theme);

      let accumulated = "";
      const result = await generateCode(
        [...store.messages, { id: genMsgId(), role: "user", text }],
        productContext,
        (chunk) => {
          accumulated += chunk;
          set({ streamedText: accumulated, streaming: true });
        },
        themeContext,
        { provider: store.aiProvider },
      );

      const files = result.files || [];
      store.addMessage("assistant", `Generated **${files.length} files** ✨\n\n\`\`\`\n${files.map((f) => f.path).join("\n")}\n\`\`\``, files);

      set({
        files,
        activeFilePath: files[0]?.path || null,
        streaming: false,
        streamedText: "",
      });

      const project = get().currentProject || {
        id: genProjectId(),
        name: text.length > 50 ? text.slice(0, 50) + "..." : text,
        description: text.slice(0, 200),
        files,
        dependencies: result.dependencies || [],
        env: (result.env || []).reduce((acc, e) => {
          const [k, ...v] = e.split("=");
          if (k) acc[k] = v.join("=");
          return acc;
        }, {} as Record<string, string>),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      project.files = files;
      project.updatedAt = new Date().toISOString();
      set({ currentProject: project });

      await saveProjectsLocally(project);
      await saveProjectToDB(project, files, get().messages);
      await get().loadProjects();

      const prevSandboxId = get().sandboxId;
      if (prevSandboxId) {
        await destroySandbox(prevSandboxId);
      }
      const sbx = await createSandbox();
      set({ sandboxId: sbx.id });

      await writeFiles(sbx.id, files);
      const url = await runDevServer(sbx.id);
      set({ previewUrl: url || sbx.url });
    } catch (err: any) {
      set({ error: err.message, streaming: false, streamedText: "" });
      store.addMessage("assistant", `❌ **Error:** ${err.message}`);
    } finally {
      set({ loading: false, streaming: false });
    }
  },

  runSandbox: async () => {
    const { files, sandboxId } = get();
    if (files.length === 0) return;

    try {
      set({ loading: true, error: null });
      if (sandboxId) {
        await destroySandbox(sandboxId);
      }
      const sbx = await createSandbox();
      set({ sandboxId: sbx.id });
      await writeFiles(sbx.id, files);
      const url = await runDevServer(sbx.id);
      set({ previewUrl: url || sbx.url });
    } catch (err: any) {
      set({ error: err.message });
    } finally {
      set({ loading: false });
    }
  },

  createProject: async (name, description) => {
    const project: BuilderProject = {
      id: genProjectId(),
      name,
      description,
      files: [],
      dependencies: [],
      env: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    set({
      currentProject: project,
      files: [],
      messages: [],
      activeFilePath: null,
      previewUrl: null,
      sandboxId: null,
      deployStatus: "idle",
      deployedUrl: null,
      error: null,
    });
    saveProjectsLocally(project);
    await get().loadProjects();
  },

  loadProject: (project) => {
    set({
      currentProject: project,
      files: project.files,
      messages: [],
      activeFilePath: project.files[0]?.path || null,
      previewUrl: project.previewUrl || null,
      sandboxId: null,
      deployStatus: project.deployedUrl && project.deploymentId ? "success" : "idle",
      deployedUrl: project.deployedUrl && project.deploymentId ? project.deployedUrl : null,
      error: null,
    });
  },

  loadProjects: async () => {
    const local = getLocalProjects();
    const db = await loadProjectsFromDB();
    const seen = new Set(local.map((p) => p.id));
    const merged = [...db.filter((p) => !seen.has(p.id)), ...local];
    set({ projects: merged });
  },

  deleteProject: async (id) => {
    deleteLocalProject(id);
    await get().loadProjects();
    const { currentProject } = get();
    if (currentProject?.id === id) {
      set({
        currentProject: null,
        files: [],
        messages: [],
        activeFilePath: null,
        previewUrl: null,
        sandboxId: null,
        deployStatus: "idle",
        deployedUrl: null,
      });
    }
  },

  setPreviewUrl: (url) => set({ previewUrl: url }),
  setSandboxId: (id) => set({ sandboxId: id }),
  setLoading: (loading) => set({ loading }),

  startDeploy: async () => {
    const { currentProject, files } = get();
    if (!currentProject || files.length === 0) return;

    set({ deployStatus: "deploying", error: null });
    try {
      // Le succès n'est posé qu'après un statut Vercel `ready` confirmé.
      const deployment = await deployAndVerify(currentProject.name, files, currentProject.env);
      const updated = {
        ...currentProject,
        deployedUrl: deployment.url,
        deploymentId: deployment.id,
        updatedAt: new Date().toISOString(),
      };
      set({
        currentProject: updated,
        deployStatus: "success",
        deployedUrl: deployment.url,
        previewUrl: deployment.url,
      });
      await saveProjectsLocally(updated);
      await get().loadProjects();
    } catch (err: any) {
      set({ deployStatus: "error", error: err.message });
    }
  },

  regenerateSection: async (section) => {
    const store = get();
    if (store.loading || !store.currentProject) return;

    set({ loading: true, error: null });
    try {
      store.addMessage("user", `🔄 Regenerate ${section}`);

      const theme = { ...getThemeById(store.selectedThemeId), ...store.themeOverrides };
      const themeContext = buildThemePrompt(theme);
      const result = await generateCode(
        store.messages.slice(-2),
        buildProductContext(store.selectedProducts),
        (chunk) => set({ streamedText: chunk, streaming: true }),
        themeContext,
      );

      if (result.files.length > 0) {
        const updated = result.files[0];
        set((s) => ({
          files: s.files.map((f) => f.path === updated.path ? updated : f),
        }));
      }

      set({ streaming: false, streamedText: "" });
    } catch (err: any) {
      set({ error: err.message, streaming: false, streamedText: "" });
    } finally {
      set({ loading: false, streaming: false });
    }
  },

  toggleShopifyDialog: () => set((s) => ({ showShopifyDialog: !s.showShopifyDialog })),

  setDeployStatus: (status) => set({ deployStatus: status }),
  toggleProjectSidebar: () => set((s) => ({ projectSidebarOpen: !s.projectSidebarOpen })),
  toggleProductPanel: () => set((s) => ({ showProductPanel: !s.showProductPanel })),
  setStreamedText: (text) => set({ streamedText: text }),
  clearError: () => set({ error: null }),

  autoSave: async () => {
    const { currentProject, files, messages } = get();
    if (!currentProject) return;
    const updated = { ...currentProject, files, updatedAt: new Date().toISOString() };
    set({ currentProject: updated });
    await saveProjectsLocally(updated);
    await saveProjectToDB(updated, files, messages);
    await get().loadProjects();
  },

  reset: () => set(initialState),
}));

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

export function startAutosave(intervalMs = 30000) {
  if (autosaveTimer) clearInterval(autosaveTimer);
  autosaveTimer = setInterval(() => {
    useBuilderStore.getState().autoSave();
  }, intervalMs);
}

export function stopAutosave() {
  if (autosaveTimer) {
    clearInterval(autosaveTimer);
    autosaveTimer = null;
  }
}
