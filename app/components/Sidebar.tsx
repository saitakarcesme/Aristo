"use client";

import { useState } from "react";
import { CloseIcon } from "../icons";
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
  collapsed: boolean;
  mobileOpen: boolean;
  connected: boolean;
  conversations: Conversation[];
  activeConversationId: string | null;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelect: (conversationId: string) => void;
  onUpdateConversation: (
    conversationId: string,
    updater: (conversation: Conversation) => Conversation,
  ) => void;
  onDeleteConversation: (conversationId: string) => void;
};

export function Sidebar({
  collapsed,
  mobileOpen,
  connected,
  conversations,
  activeConversationId,
  onToggleCollapsed,
  onCloseMobile,
  onNewChat,
  onSelect,
  onUpdateConversation,
  onDeleteConversation,
}: SidebarProps) {
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);

  const selectAndClose = (conversationId: string) => {
    onSelect(conversationId);
    onCloseMobile();
  };

  const startNewChat = () => {
    onNewChat();
    onCloseMobile();
  };

  return (
    <>
      <aside
        className={`sidebar${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-mobile-open" : ""}`}
        aria-label="Sidebar"
      >
        <div className="sidebar-brand-row">
          <Brand collapsed={collapsed} onActivate={startNewChat} />
          {!collapsed && (
            <div className="desktop-sidebar-toggle">
              <SidebarToggle collapsed={false} onClick={onToggleCollapsed} />
            </div>
          )}
          <button
            type="button"
            className="mobile-close"
            aria-label="Close sidebar"
            onClick={onCloseMobile}
          >
            <CloseIcon size={21} strokeWidth={1.8} />
          </button>
        </div>

        <nav className="sidebar-navigation" aria-label="Chat history">
          <NewChatButton
            collapsed={collapsed}
            active={activeConversationId === null}
            onClick={startNewChat}
          />
          {!collapsed && (
            <ConversationHistory
              conversations={conversations}
              activeConversationId={activeConversationId}
              onSelect={selectAndClose}
              onRename={setRenameTarget}
              onDelete={setDeleteTarget}
            />
          )}
        </nav>

        <ProfileRow collapsed={collapsed} connected={connected} />
      </aside>

      <RenameDialog
        conversation={renameTarget}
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
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteConversation(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </>
  );
}
