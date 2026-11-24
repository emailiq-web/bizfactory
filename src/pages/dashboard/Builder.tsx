import { useEffect, useState, useCallback } from "react";
import { Sparkles, Rocket, FolderTree, FileCode, Play, Save, Loader2, Check, ExternalLink, AlertCircle, XCircle, ShoppingBag, Link, Palette, ShoppingCart, RefreshCw } from "lucide-react";
import { useBuilderStore, startAutosave, stopAutosave } from "../../stores/builderStore";
import type { Product } from "../../lib/types";
import { BuilderLayout } from "../../components/builder/BuilderLayout";
import { ChatPanel } from "../../components/builder/ChatPanel";
import { EditorPanel } from "../../components/builder/EditorPanel";
import { PreviewPanel } from "../../components/builder/PreviewPanel";
import { FileExplorer } from "../../components/builder/FileExplorer";
import { DeployDialog } from "../../components/builder/DeployDialog";
import { ProjectSidebar } from "../../components/builder/ProjectSidebar";
import { ProductSelector } from "../../components/builder/ProductSelector";
import { AliExpressImport } from "../../components/builder/AliExpressImport";
import { ThemeSelector } from "../../components/builder/ThemeSelector";
import { ShopifyExport } from "../../components/builder/ShopifyExport";
import { cn } from "../../lib/utils";
import type { AIProvider } from "../../types/builder";
import type { AliExpressProduct } from "../../lib/aliexpress";

type LeftPanel = "files" | "products" | "import" | "themes" | null;

export default function Builder() {
  const {
    messages, files, activeFilePath, currentProject, projects,
    previewUrl, loading, streaming, streamedText, error,
    deployStatus, deployedUrl, projectSidebarOpen, selectedProducts,
    selectedThemeId, showShopifyDialog, aiProvider, availableProviders,
    sendMessage, setActiveFile, updateFile, loadProject, loadProjects,
    deleteProject, startDeploy, runSandbox, setDeployStatus,
    toggleProjectSidebar, toggleShopifyDialog, clearError,
    setSelectedProducts, setSelectedTheme, regenerateSection,
    setAIProvider, loadAvailableProviders,
  } = useBuilderStore();

  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [leftPanel, setLeftPanel] = useState<LeftPanel>("files");
  const [showDeployDialog, setShowDeployDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadProjects();
    loadAvailableProviders();
    startAutosave();
    return () => stopAutosave();
  }, []);

  const activeFile = files.find((f) => f.path === activeFilePath) || null;

  const handleDeploy = async () => {
    setShowDeployDialog(false);
    await startDeploy();
  };

  const handleCreateProject = (name: string) => {
    useBuilderStore.getState().createProject(name || `Project ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, "");
  };

  const handleSave = useCallback(async () => {
    setSaving(true);
    await useBuilderStore.getState().autoSave();
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, []);

  const handleRun = useCallback(async () => {
    await runSandbox();
  }, []);

  const handleAliExpressImport = async (product: AliExpressProduct) => {
    setLeftPanel(null);
    const mapped: Product = {
      id: `aliexpress_${Date.now()}`,
      store_id: "imported",
      name: product.title,
      description: product.description,
      price: product.price,
      category: product.category,
      image_url: product.imageUrl,
      tags: product.tags,
      sku: `ALI-${Date.now()}`,
      stock: 100,
      status: "active",
      ai_generated: true,
      is_physical: true,
    };
    setSelectedProducts([mapped]);
    const msg = `Create a complete ecommerce store with homepage hero, featured products, product details page, collection page, cart drawer, and checkout. Use this product:\n\nTitle: ${product.title}\nPrice: $${product.price}${product.originalPrice ? ` (was $${product.originalPrice})` : ""}\nDescription: ${product.description}\nCategory: ${product.category}\nImage: ${product.imageUrl}`;
    await sendMessage(msg);
  };

  const togglePanel = (panel: LeftPanel) => {
    setLeftPanel((prev) => prev === panel ? null : panel);
  };

  const hasFiles = files.length > 0;

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col">
      <div className="flex items-center justify-between mb-2 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-purple-500 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-foreground" />
          </div>
          <div>
            <h1 className="font-grotesk text-lg font-bold">AI App Builder</h1>
            <p className="text-[10px] text-foreground/60">Build full apps with AI</p>
          </div>

          {availableProviders.length > 0 && (
            <div className="flex items-center gap-1 ml-4 pl-4 border-l border-foreground/10">
              <span className="text-[10px] text-foreground/60 mr-1">AI:</span>
               <select
                 value={aiProvider}
                 onChange={(e) => setAIProvider(e.target.value as AIProvider)}
                 className="bg-foreground/5 border border-foreground/10 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                 title="Select AI Provider"
               >
                  <option value="auto">🔄 Auto (Fallback si erreur)</option>
                   {availableProviders.map((p) => (
                     <option key={p.name} value={p.name}>
                       {p.name === "groq" ? "🆓 Groq Llama (Gratuit - limité TPM)" :
                        p.name === "deepseek" ? "🔥 DeepSeek V3 ($0.14/1M tokens - Meilleur rapport)" : 
                        p.name === "openai" ? "💎 OpenAI GPT ($2.50/1M tokens)" : 
                        p.name === "anthropic" ? "🧠 Anthropic Claude ($3/1M tokens)" : p.name}
                     </option>
                   ))}
               </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleProjectSidebar}
            className={cn("p-2 rounded-lg transition", projectSidebarOpen ? "bg-purple-500/10 text-purple-400" : "text-foreground/60 hover:text-foreground hover:bg-foreground/5")}
            title="Projects"
          >
            <FolderTree className="w-4 h-4" />
          </button>
          <button
            onClick={() => togglePanel("files")}
            className={cn("p-2 rounded-lg transition", leftPanel === "files" ? "bg-purple-500/10 text-purple-400" : "text-foreground/60 hover:text-foreground hover:bg-foreground/5")}
            title="Files"
          >
            <FileCode className="w-4 h-4" />
          </button>
          <button
            onClick={() => togglePanel("products")}
            className={cn("p-2 rounded-lg transition relative", leftPanel === "products" ? "bg-purple-500/10 text-purple-400" : "text-foreground/60 hover:text-foreground hover:bg-foreground/5")}
            title="Products"
          >
            <ShoppingBag className="w-4 h-4" />
            {selectedProducts.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-purple-500 text-[8px] flex items-center justify-center font-bold text-foreground">
                {selectedProducts.length}
              </span>
            )}
          </button>
          <button
            onClick={() => togglePanel("import")}
            className={cn("p-2 rounded-lg transition", leftPanel === "import" ? "bg-purple-500/10 text-purple-400" : "text-foreground/60 hover:text-foreground hover:bg-foreground/5")}
            title="Import from AliExpress"
          >
            <Link className="w-4 h-4" />
          </button>
          <button
            onClick={() => togglePanel("themes")}
            className={cn("p-2 rounded-lg transition", leftPanel === "themes" ? "bg-purple-500/10 text-purple-400" : "text-foreground/60 hover:text-foreground hover:bg-foreground/5")}
            title="Design Themes"
          >
            <Palette className="w-4 h-4" />
          </button>

          {hasFiles && (
            <>
              <button
                onClick={handleSave}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-foreground/10 hover:bg-foreground/5 text-xs transition"
                title="Save project"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : saved ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {saved ? "Saved" : "Save"}
              </button>

              <button
                onClick={handleRun}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-foreground/10 hover:bg-emerald-500/10 hover:border-emerald-500/30 text-xs transition text-foreground/80 hover:text-emerald-400"
                title="Run in sandbox"
              >
                <Play className="w-3.5 h-3.5" />
                Run
              </button>

              {activeFile && (
                <button
                  onClick={() => {
                    const section = activeFile.path.split("/").pop()?.replace(".tsx", "") || "section";
                    regenerateSection(section, activeFile.content);
                  }}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-foreground/10 hover:bg-amber-500/10 hover:border-amber-500/30 text-xs transition text-foreground/80 hover:text-amber-400 disabled:opacity-50"
                  title="Regenerate this file with AI"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Regenerate
                </button>
              )}

              <button
                onClick={toggleShopifyDialog}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-foreground/10 hover:bg-emerald-500/10 hover:border-emerald-500/30 text-xs transition text-foreground/80 hover:text-emerald-400"
                title="Export to Shopify"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                Shopify
              </button>

              <button
                onClick={() => setShowDeployDialog(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-600 text-xs font-medium transition"
                title="Deploy to Vercel"
              >
                <Rocket className="w-3.5 h-3.5" />
                Deploy
              </button>

              {deployStatus === "success" && deployedUrl && (
                <a
                  href={deployedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 text-xs border border-emerald-500/20 hover:bg-emerald-500/20 transition"
                >
                  <ExternalLink className="w-3 h-3" />
                  Live
                </a>
              )}
            </>
          )}
        </div>
      </div>

      <div className="flex-1 flex min-h-0 gap-0">
        {projectSidebarOpen && (
          <ProjectSidebar
            projects={projects}
            currentProject={currentProject}
            open={projectSidebarOpen}
            onSelect={loadProject}
            onDelete={deleteProject}
            onCreate={handleCreateProject}
            onClose={toggleProjectSidebar}
          />
        )}

        <div className="flex-1 flex min-h-0 min-w-0">
          <div className={cn("flex flex-col min-h-0 border-r border-foreground/10 transition-all duration-200", leftPanel ? "w-60 shrink-0" : "w-0 overflow-hidden")}>
            <div className="h-full overflow-y-auto bg-foreground/[0.02]">
              {leftPanel === "files" && (
                <FileExplorer
                  files={files}
                  activeFile={activeFilePath}
                  onSelect={setActiveFile}
                />
              )}
              {leftPanel === "products" && (
                <ProductSelector
                  selected={selectedProducts}
                  onSelect={setSelectedProducts}
                  onClose={() => setLeftPanel(null)}
                />
              )}
              {leftPanel === "import" && (
                <AliExpressImport
                  onImport={handleAliExpressImport}
                  onClose={() => setLeftPanel(null)}
                />
              )}
              {leftPanel === "themes" && (
                <ThemeSelector
                  selected={selectedThemeId}
                  onSelect={(id) => { setSelectedTheme(id); setLeftPanel(null); }}
                  onCustomize={(overrides) => { useBuilderStore.getState().setThemeOverrides(overrides); }}
                  onClose={() => setLeftPanel(null)}
                />
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0 min-w-0">
            <BuilderLayout
              chat={
                <ChatPanel
                  messages={messages}
                  loading={loading}
                  streaming={streaming}
                  streamedText={streamedText}
                  error={error}
                  onSend={sendMessage}
                />
              }
              editor={
                <EditorPanel
                  file={activeFile}
                  onChange={(content) => activeFile && updateFile(activeFile.path, content)}
                />
              }
              preview={
                <PreviewPanel
                  url={previewUrl}
                  loading={loading && !previewUrl}
                  mode={previewMode}
                  error={error}
                  onModeChange={setPreviewMode}
                  onRefresh={handleRun}
                />
              }
              toolbar={
                <div className="flex items-center gap-1 px-3 py-1 border-b border-foreground/10 bg-foreground/[0.02]">
                  <span className="text-[10px] text-foreground/50 font-medium uppercase tracking-wider">
                    {currentProject ? currentProject.name : "No project"}
                  </span>
                  <span className="text-foreground/10 mx-2">|</span>
                  <span className="text-[10px] text-foreground/50">
                    {files.length} files
                  </span>
                  {loading && (
                    <>
                      <span className="text-foreground/10 mx-1">|</span>
                      <span className="flex items-center gap-1 text-[10px] text-purple-400">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        Generating...
                      </span>
                    </>
                  )}
                </div>
              }
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="absolute bottom-20 right-4 max-w-sm bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-red-400 font-medium">Error</p>
            <p className="text-[10px] text-red-300/80 mt-0.5 break-words">{error}</p>
          </div>
          <button onClick={clearError} className="p-0.5 hover:bg-red-500/10 rounded">
            <XCircle className="w-3 h-3 text-red-400" />
          </button>
        </div>
      )}

      {(showDeployDialog || deployStatus !== "idle") && (
        <DeployDialog
          status={showDeployDialog && deployStatus === "idle" ? "idle" : deployStatus}
          url={deployedUrl}
          error={error}
          onDeploy={handleDeploy}
          onClose={() => { setShowDeployDialog(false); setDeployStatus("idle"); }}
        />
      )}

      {showShopifyDialog && (
        <ShopifyExport
          files={files}
          onClose={toggleShopifyDialog}
        />
      )}
    </div>
  );
}

