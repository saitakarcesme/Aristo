"use client";

import {
  useEffect,
  useMemo,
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
import { Brand } from "./Brand";
import { ConfirmDialog } from "./ConfirmDialog";
import { ConversationHistory } from "./ConversationHistory";
import { NewChatButton } from "./NewChatButton";
import { ProfileRow } from "./ProfileRow";
import { RenameDialog } from "./RenameDialog";
import { SidebarToggle } from "./SidebarToggle";

type SidebarProps = {
  sidebarRef: RefObject<HTMLElement | null>;
  collapsed: boolean;
  mobileOpen: boolean;
  connected: boolean;
  conversations: Conversation[];
  activeConversationId: string | null;
  profileActive?: boolean;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onOpenProfile?: () => void;
  onUnavailableSurface?: (surface: string) => void;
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
  profileActive = false,
  onToggleCollapsed,
  onCloseMobile,
  onNewChat,
  onOpenProfile,
  onUnavailableSurface,
  onSelect,
  onUpdateConversation,
  onDeleteConversation,
}: SidebarProps) {
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dialogTriggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredConversations = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) =>
      conversation.title.toLocaleLowerCase().includes(query),
    );
  }, [conversations, searchQuery]);

  useEffect(() => {
    if (searchOpen && !collapsed) searchInputRef.current?.focus();
  }, [collapsed, searchOpen]);

  const selectAndClose = (conversationId: string) => {
    setSearchOpen(false);
    setSearchQuery("");
    onSelect(conversationId);
    onCloseMobile();
  };

  const startNewChat = () => {
    setSearchOpen(false);
    setSearchQuery("");
    onNewChat();
    onCloseMobile();
  };

  const openSearch = () => {
    setSearchOpen(true);
    if (collapsed) onToggleCollapsed();
  };

  const openRecents = () => {
    setSearchOpen(false);
    setSearchQuery("");
    if (collapsed) onToggleCollapsed();
  };

  const openProfile = () => {
    setSearchOpen(false);
    setSearchQuery("");
    onOpenProfile?.();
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
              active={activeConversationId === null && !profileActive}
              onClick={startNewChat}
            />
            <button
              type="button"
              className="collapsed-navigation-button"
              aria-label="Search chats"
              title="Search chats"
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

          {searchOpen && (
            <div className="sidebar-search">
              <SidebarSearchIcon size={17} />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                placeholder="Search chats"
                aria-label="Search chats"
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setSearchQuery("");
                    setSearchOpen(false);
                  }
                }}
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                }}
              >
                <CloseIcon size={17} strokeWidth={1.8} />
              </button>
            </div>
          )}

          <div className="expanded-navigation">
            <NewChatButton
              collapsed={collapsed}
              active={activeConversationId === null && !profileActive}
              onClick={startNewChat}
            />
            <button
              type="button"
              className="sidebar-navigation-button"
              onClick={() => onUnavailableSurface?.("Library")}
            >
              <SidebarLibraryIcon size={20} />
              <span>Library</span>
            </button>
            <button
              type="button"
              className="sidebar-navigation-button"
              onClick={() => onUnavailableSurface?.("Projects")}
            >
              <SidebarProjectsIcon size={20} />
              <span>Projects</span>
            </button>
            <button
              type="button"
              className="sidebar-navigation-button"
              onClick={() => onUnavailableSurface?.("Scheduled")}
            >
              <SidebarScheduledIcon size={20} />
              <span>Scheduled</span>
            </button>
            <button
              type="button"
              className="sidebar-navigation-button"
              onClick={() => onUnavailableSurface?.("Plugins")}
            >
              <SidebarPluginsIcon size={20} />
              <span>Plugins</span>
            </button>
            <button
              type="button"
              className="sidebar-navigation-button"
              onClick={() => onUnavailableSurface?.("More")}
            >
              <SidebarMoreIcon size={20} />
              <span>More</span>
            </button>
          </div>

          <ConversationHistory
            conversations={filteredConversations}
            activeConversationId={activeConversationId}
            onSelect={selectAndClose}
            emptyLabel={
              searchQuery.trim() && conversations.length
                ? "No matching chats"
                : undefined
            }
            onRename={(conversation) => {
              rememberDialogTrigger();
              setRenameTarget(conversation);
            }}
            onDelete={(conversation) => {
              rememberDialogTrigger();
              setDeleteTarget(conversation);
            }}
          />
        </nav>

        <ProfileRow
          collapsed={collapsed}
          connected={connected}
          active={profileActive}
          onOpenProfile={openProfile}
        />
      </aside>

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
