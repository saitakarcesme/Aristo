"use client";

import {
  useMemo,
  useState,
  type KeyboardEvent,
} from "react";
import {
  Check,
  ExternalLink,
  PlugZap,
  Puzzle,
  Search,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";

export type PluginSurface = "plugin" | "skill";
export type PluginSource = "builtin" | "local";
export type PluginConnection = "ready" | "connected";

export type WorkspacePlugin = {
  id: string;
  name: string;
  description: string;
  category: string;
  surface: PluginSurface;
  source: PluginSource;
  installed: boolean;
  enabled: boolean;
  connection: PluginConnection;
  icon?: string;
  free?: boolean;
  capabilities?: string[];
};

export type PluginsViewProps = {
  plugins: WorkspacePlugin[];
  title?: string;
  initialSurface?: PluginSurface;
  lockedSurface?: boolean;
  busyPluginIds?: readonly string[];
  onSetInstalled: (pluginId: string, installed: boolean) => unknown;
  onSetEnabled: (pluginId: string, enabled: boolean) => unknown;
  onOpenPlugin?: (pluginId: string) => void;
};

function sourceLabel(plugin: WorkspacePlugin) {
  if (plugin.source === "builtin") return "Built in";
  return "Local";
}

function actionError(error: unknown) {
  return error instanceof Error ? error.message : "The plugin action failed.";
}

export function PluginsView({
  plugins,
  title = "Plugins",
  initialSurface = "plugin",
  lockedSurface = false,
  busyPluginIds = [],
  onSetInstalled,
  onSetEnabled,
  onOpenPlugin,
}: PluginsViewProps) {
  const [surface, setSurface] = useState<PluginSurface>(initialSurface);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [pendingPluginIds, setPendingPluginIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [error, setError] = useState("");

  const categories = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(
          plugins
            .filter((plugin) => plugin.surface === surface)
            .map((plugin) => plugin.category),
        ),
      ).sort((left, right) => left.localeCompare(right)),
    ],
    [plugins, surface],
  );

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visiblePlugins = plugins.filter((plugin) => {
    if (plugin.surface !== surface) return false;
    if (category !== "All" && plugin.category !== category) return false;
    if (!normalizedQuery) return true;
    return [
      plugin.name,
      plugin.description,
      plugin.category,
      ...(plugin.capabilities ?? []),
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(normalizedQuery);
  });

  const selectSurface = (nextSurface: PluginSurface) => {
    setSurface(nextSurface);
    setCategory("All");
    setError("");
  };

  const runPluginAction = async (
    pluginId: string,
    action: () => unknown,
  ) => {
    setPendingPluginIds((current) => new Set(current).add(pluginId));
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(actionError(caught));
    } finally {
      setPendingPluginIds((current) => {
        const next = new Set(current);
        next.delete(pluginId);
        return next;
      });
    }
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && query) {
      event.preventDefault();
      setQuery("");
    }
  };

  const handleSurfaceTabsKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
  ) => {
    let nextSurface: PluginSurface | null = null;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      nextSurface = surface === "plugin" ? "skill" : "plugin";
    } else if (event.key === "Home") {
      nextSurface = "plugin";
    } else if (event.key === "End") {
      nextSurface = "skill";
    }
    if (!nextSurface) return;

    event.preventDefault();
    const tablist = event.currentTarget;
    selectSurface(nextSurface);
    requestAnimationFrame(() => {
      tablist
        .querySelector<HTMLButtonElement>(
          `[data-plugin-surface="${nextSurface}"]`,
        )
        ?.focus();
    });
  };

  return (
    <main id="main" className="sp-view plugins-view">
      <div className="sp-view__inner">
        <header className="sp-page-header plugins-page-header">
          <div>
            <h1>{title}</h1>
            <p>
              {surface === "skill"
                ? "Choose reusable local instructions for the way CheapLCL responds."
                : "Use the local tools that are installed and ready on this device."}
            </p>
          </div>
          {!lockedSurface && (
            <div
              className="plugin-surface-tabs"
              role="tablist"
              aria-label="Extension type"
              onKeyDown={handleSurfaceTabsKeyDown}
            >
              <button
                type="button"
                role="tab"
                id="plugins-tab"
                aria-controls="extensions-panel"
                aria-selected={surface === "plugin"}
                tabIndex={surface === "plugin" ? 0 : -1}
                data-plugin-surface="plugin"
                className={surface === "plugin" ? "is-active" : ""}
                onClick={() => selectSurface("plugin")}
              >
                <Puzzle size={16} />
                Plugins
              </button>
              <button
                type="button"
                role="tab"
                id="skills-tab"
                aria-controls="extensions-panel"
                aria-selected={surface === "skill"}
                tabIndex={surface === "skill" ? 0 : -1}
                data-plugin-surface="skill"
                className={surface === "skill" ? "is-active" : ""}
                onClick={() => selectSurface("skill")}
              >
                <Sparkles size={16} />
                Skills
              </button>
            </div>
          )}
        </header>

        <div className="plugins-toolbar">
          <label className="plugin-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">
              Search {surface === "plugin" ? "plugins" : "skills"}
            </span>
            <input
              type="search"
              value={query}
              placeholder={`Search ${surface === "plugin" ? "plugins" : "skills"}`}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X size={16} />
              </button>
            )}
          </label>
          <span className="sp-result-count" aria-live="polite">
            {visiblePlugins.length}{" "}
            {surface === "plugin" ? "plugins" : "skills"}
          </span>
        </div>

        <div
          className="plugin-categories"
          role="group"
          aria-label="Filter by category"
        >
          {categories.map((item) => (
            <button
              type="button"
              key={item}
              className={category === item ? "is-active" : ""}
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>

        {error && (
          <p className="sp-inline-error" role="alert">
            {error}
          </p>
        )}

        <section
          id="extensions-panel"
          className="plugin-grid"
          role="tabpanel"
          aria-labelledby={
            lockedSurface
              ? undefined
              : surface === "plugin"
                ? "plugins-tab"
                : "skills-tab"
          }
          aria-label={surface === "plugin" ? "Plugins" : "Skills"}
        >
          {visiblePlugins.map((plugin) => {
            const busy =
              pendingPluginIds.has(plugin.id) ||
              busyPluginIds.includes(plugin.id);
            const canEnable = plugin.installed;
            const includedTool = plugin.surface === "plugin";

            return (
              <article
                className="plugin-card"
                key={plugin.id}
                aria-busy={busy}
              >
                <div className="plugin-card__top">
                  <div className="plugin-card__icon" aria-hidden="true">
                    {plugin.icon ? (
                      <span>{plugin.icon}</span>
                    ) : plugin.surface === "skill" ? (
                      <Sparkles size={21} />
                    ) : (
                      <PlugZap size={21} />
                    )}
                  </div>
                  <div className="plugin-card__badges">
                    {plugin.free && <span className="plugin-badge">Free</span>}
                    <span className={`plugin-source is-${plugin.source}`}>
                      {sourceLabel(plugin)}
                    </span>
                  </div>
                </div>

                <div className="plugin-card__copy">
                  <h2>{plugin.name}</h2>
                  <p>{plugin.description}</p>
                </div>

                {plugin.capabilities?.length ? (
                  <ul className="plugin-capabilities" aria-label="Capabilities">
                    {plugin.capabilities.slice(0, 3).map((capability) => (
                      <li key={capability}>
                        <Check size={13} />
                        {capability}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="plugin-capabilities-spacer" />
                )}

                <footer className="plugin-card__footer">
                  <span className="plugin-category">
                    <Wrench size={14} />
                    {plugin.category}
                  </span>
                  <div className="plugin-card__actions">
                    {includedTool ? (
                      <span className="plugin-included-status">
                        <Check size={14} />
                        Included
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="sp-button subtle"
                          disabled={busy}
                          onClick={() =>
                            void runPluginAction(plugin.id, () =>
                              onSetInstalled(plugin.id, !plugin.installed),
                            )
                          }
                        >
                          {busy
                            ? "Saving…"
                            : plugin.installed
                              ? "Uninstall"
                              : "Install"}
                        </button>
                        {plugin.installed && (
                          <label className="sp-switch compact">
                            <span className="sr-only">
                              {plugin.enabled ? "Disable" : "Enable"}{" "}
                              {plugin.name}
                            </span>
                            <input
                              type="checkbox"
                              role="switch"
                              checked={plugin.enabled}
                              disabled={!canEnable || busy}
                              onChange={(event) =>
                                void runPluginAction(plugin.id, () =>
                                  onSetEnabled(
                                    plugin.id,
                                    event.target.checked,
                                  ),
                                )
                              }
                            />
                          </label>
                        )}
                      </>
                    )}
                    {onOpenPlugin &&
                      (includedTool || plugin.installed) && (
                        <button
                          type="button"
                          className="sp-icon-button"
                          aria-label={`Open ${plugin.name}`}
                          title={`Open ${plugin.name}`}
                          disabled={busy}
                          onClick={() => onOpenPlugin(plugin.id)}
                        >
                          <ExternalLink size={16} />
                        </button>
                      )}
                  </div>
                </footer>
              </article>
            );
          })}
        </section>

        {!visiblePlugins.length && (
          <section className="sp-empty">
            {surface === "plugin" ? (
              <Puzzle size={24} />
            ) : (
              <Sparkles size={24} />
            )}
            <h2>No matching {surface === "plugin" ? "plugins" : "skills"}</h2>
            <p>Try a different search or category.</p>
          </section>
        )}
      </div>
    </main>
  );
}
