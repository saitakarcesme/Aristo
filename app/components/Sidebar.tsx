"use client";

import {
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  CloseIcon,
  SidebarLibraryIcon,
  SidebarMoreIcon,
  SidebarPluginsIcon,
  SidebarProjectsIcon,
  SidebarRecentsIcon,
  SidebarScheduledIcon,
  SidebarSearchHeaderIcon,
  SidebarSearchIcon,
} from "../icons";
import { renameConversation as renameConversationValue } from "../lib/conversation";
import type { Conversation } from "../lib/types";
import type { AppView } from "../hooks/use-local-conversations";
import { Brand } from "./Brand";
import { ConfirmDialog } from "./ConfirmDialog";
import { ConversationHistory } from "./ConversationHistory";
import { NewChatButton } from "./NewChatButton";
import { MoreMenu } from "./MoreMenu";
import { ProfileRow } from "./ProfileRow";
import { RenameDialog } from "./RenameDialog";
import { SearchDialog } from "./SearchDialog";
import { SidebarToggle } from "./SidebarToggle";

type SidebarProps = {
  sidebarRef: RefObject<HTMLElement | null>;
  collapsed: boolean;
  mobileOpen: boolean;
  connected: boolean;
  conversations: Conversation[];
  activeConversationId: string | null;
  activeView: AppView;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onNavigate: (view: AppView) => void;
  onSelect: (conversationId: string) => void;
  onUpdateConversation: (
    conversationId: string,
    updater: (conversation: Conversation) => Conversation,
  ) => void;
  onDeleteConversation: (conversationId: string) => void;
};

export function Sidebar({
  sidebarRef,
  collapsed,
  mobileOpen,
  connected,
  conversations,
  activeConversationId,
  activeView,
  onToggleCollapsed,
  onCloseMobile,
  onNewChat,
  onNavigate,
  onSelect,
  onUpdateConversation,
  onDeleteConversation,
}: SidebarProps) {
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const dialogTriggerRef = useRef<HTMLButtonElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);

  const selectAndClose = (conversationId: string) => {
    setSearchOpen(false);
    onSelect(conversationId);
    onCloseMobile();
  };

  const startNewChat = () => {
    setSearchOpen(false);
    onNewChat();
    onCloseMobile();
  };

  const openSearch = () => {
    setMoreOpen(false);
    setSearchOpen(true);
  };

  const openRecents = () => {
    setSearchOpen(false);
    if (collapsed) onToggleCollapsed();
  };

  const openProfile = () => {
    setSearchOpen(false);
    setMoreOpen(false);
    onNavigate("profile");
    onCloseMobile();
  };

  const navigateTo = (view: AppView) => {
    setSearchOpen(false);
    setMoreOpen(false);
    onNavigate(view);
    onCloseMobile();
  };

  const rememberDialogTrigger = () => {
    const active =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogTriggerRef.current =
      active
        ?.closest(".conversation-item")
        ?.querySelector<HTMLButtonElement>(".conversation-more") ?? null;
  };

  return (
    <>
      <aside
        ref={sidebarRef}
        tabIndex={-1}
        className={`sidebar${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-mobile-open" : ""}`}
        aria-label="Sidebar"
      >
        <div className="sidebar-brand-row">
          <div className="collapsed-sidebar-open">
            <SidebarToggle collapsed onClick={onToggleCollapsed} />
          </div>
          <Brand onActivate={startNewChat} />
          <div className="sidebar-header-actions">
            <button
              type="button"
              className={`sidebar-header-button${searchOpen ? " is-active" : ""}`}
              aria-label="Search chats"
              title="Search chats"
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              onClick={openSearch}
            >
              <SidebarSearchHeaderIcon size={20} />
            </button>
            <div className="desktop-sidebar-toggle">
              <SidebarToggle collapsed={false} onClick={onToggleCollapsed} />
            </div>
          </div>
          <button
            type="button"
            className="mobile-close"
            aria-label="Close sidebar"
            data-initial-focus
            onClick={onCloseMobile}
          >
            <CloseIcon size={21} strokeWidth={1.8} />
          </button>
        </div>

        <nav className="sidebar-navigation" aria-label="Chat history">
          <div className="collapsed-navigation">
            <NewChatButton
              collapsed
              active={activeConversationId === null && activeView === "chat"}
              onClick={startNewChat}
            />
            <button
              type="button"
              className={`collapsed-navigation-button${
                searchOpen ? " is-active" : ""
              }`}
              aria-label="Search chats"
              title="Search chats"
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              onClick={openSearch}
            >
              <SidebarSearchIcon size={20} />
            </button>
            <button
              type="button"
              className="collapsed-navigation-button"
              aria-label="Recents"
              title="Recents"
              onClick={openRecents}
            >
              <SidebarRecentsIcon size={20} />
            </button>
          </div>

          <div className="expanded-navigation">
            <NewChatButton
              collapsed={collapsed}
              active={activeConversationId === null && activeView === "chat"}
              onClick={startNewChat}
            />
            <button
              type="button"
              className={`sidebar-navigation-button${
                activeView === "library" ? " is-active" : ""
              }`}
              aria-current={activeView === "library" ? "page" : undefined}
              onClick={() => navigateTo("library")}
            >
              <SidebarLibraryIcon size={20} />
              <span>Library</span>
            </button>
            <button
              type="button"
              className={`sidebar-navigation-button${
                activeView === "projects" ? " is-active" : ""
              }`}
              aria-current={activeView === "projects" ? "page" : undefined}
              onClick={() => navigateTo("projects")}
            >
              <SidebarProjectsIcon size={20} />
              <span>Projects</span>
            </button>
            <button
              type="button"
              className={`sidebar-navigation-button${
                activeView === "scheduled" ? " is-active" : ""
              }`}
              aria-current={activeView === "scheduled" ? "page" : undefined}
              onClick={() => navigateTo("scheduled")}
            >
              <SidebarScheduledIcon size={20} />
              <span>Scheduled</span>
            </button>
            <button
              type="button"
              className={`sidebar-navigation-button${
                activeView === "plugins" ? " is-active" : ""
              }`}
              aria-current={activeView === "plugins" ? "page" : undefined}
              onClick={() => navigateTo("plugins")}
            >
              <SidebarPluginsIcon size={20} />
              <span>Plugins</span>
            </button>
            <button
              ref={moreTriggerRef}
              type="button"
              className={`sidebar-navigation-button${
                moreOpen ||
                activeView === "images" ||
                activeView === "gpts" ||
                activeView === "sites"
                  ? " is-active"
                  : ""
              }`}
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              onClick={() => {
                setSearchOpen(false);
                setMoreOpen((current) => !current);
              }}
            >
              <SidebarMoreIcon size={20} />
              <span>More</span>
            </button>
          </div>

          <ConversationHistory
            conversations={conversations}
            activeConversationId={activeConversationId}
            onSelect={selectAndClose}
            onRename={(conversation) => {
              rememberDialogTrigger();
              setRenameTarget(conversation);
            }}
            onDelete={(conversation) => {
              rememberDialogTrigger();
              setDeleteTarget(conversation);
            }}
          />
          <MoreMenu
            open={moreOpen}
            triggerRef={moreTriggerRef}
            onClose={() => setMoreOpen(false)}
            onImages={() => navigateTo("images")}
            onGpts={() => navigateTo("gpts")}
            onSites={() => navigateTo("sites")}
          />
        </nav>

        <ProfileRow
          collapsed={collapsed}
          connected={connected}
          active={activeView === "profile"}
          onOpenProfile={openProfile}
        />
      </aside>

      {searchOpen && (
        <SearchDialog
          open
          conversations={conversations}
          onClose={() => setSearchOpen(false)}
          onSelect={selectAndClose}
        />
      )}
      <RenameDialog
        conversation={renameTarget}
        restoreFocusRef={dialogTriggerRef}
        onCancel={() => setRenameTarget(null)}
        onConfirm={(title) => {
          if (renameTarget) {
            onUpdateConversation(renameTarget.id, (conversation) =>
              renameConversationValue(conversation, title),
            );
          }
          setRenameTarget(null);
        }}
      />
      <ConfirmDialog
        conversation={deleteTarget}
        restoreFocusRef={dialogTriggerRef}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteConversation(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </>
  );
}
