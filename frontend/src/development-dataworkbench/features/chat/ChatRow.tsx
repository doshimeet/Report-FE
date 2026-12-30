import {
  Archive,
  ArchiveRestore,
  Download,
  Eraser,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { cn } from "cn";

import type { Chat } from "@/development-dataworkbench/domain/chat";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

import { downloadChat } from "./ChatThread";
import { FOCUS } from "./styles";

const m = messages.chatPage;

// One chat in a list, the same on the chat page and in the workspace sidebar (owner request
// 2026-12-12): its name on a soft pill, with Rename, Archive, Download, Clear and Delete in a
// three-dot menu. The dots show on hover, on keyboard focus, on the open chat and wherever there is no
// hover (touch); they keep their place, so nothing shifts. The menu button is named for its chat
// (R-21); the open chat is also in bold, not marked by colour alone (R-20).
export function ChatRow({
  chat,
  onOpen,
}: {
  chat: Chat;
  onOpen: () => void;
}) {
  const active = useChatStore((s) => s.activeId === chat.id);
  const { select, patchChat, deleteChat, clearMessages } =
    useChatStore.getState();
  const [title, setTitle] = useState<string | null>(null);
  const name = chat.title || m.untitled;

  if (title !== null)
    return (
      <li>
        <form
          className="flex items-center gap-1 px-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) patchChat(chat.id, { title: title.trim() });
            setTitle(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setTitle(null);
          }}
        >
          <Input
            autoFocus
            aria-label={m.renameLabel}
            value={title}
            maxLength={60}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Button type="submit" size="sm" className={FOCUS}>
            {m.save}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={FOCUS}
            onClick={() => setTitle(null)}
          >
            {m.cancel}
          </Button>
        </form>
      </li>
    );

  return (
    <li
      data-chat-row
      className={cn(
        "group/row flex items-center rounded-xl hover:bg-ink/[0.06]",
        active && "bg-ink/[0.06]",
      )}
    >
      <button
        type="button"
        aria-current={active ? "true" : undefined}
        className={cn(
          "min-w-0 flex-1 truncate rounded-button py-2 ps-3 text-start text-[0.9375rem] text-ink",
          active && "font-semibold text-ink-heading",
          FOCUS,
        )}
        onClick={() => {
          select(chat.id);
          onOpen();
        }}
      >
        {name}
      </button>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={m.chatActions(name)}
            title={m.chatActions(name)}
            className={cn(
              "me-1 shrink-0 text-ink-muted group-hover/row:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 [@media(hover:none)]:opacity-100",
              active ? "opacity-100" : "opacity-0",
              FOCUS,
            )}
          >
            <MoreHorizontal aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setTitle(chat.title)}>
            <Pencil aria-hidden />
            {m.rename}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => patchChat(chat.id, { archived: !chat.archived })}
          >
            {chat.archived ? (
              <ArchiveRestore aria-hidden />
            ) : (
              <Archive aria-hidden />
            )}
            {chat.archived ? m.restore : m.archive}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => downloadChat(chat)}>
            <Download aria-hidden />
            {m.download}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!chat.messages.length}
            onSelect={() => clearMessages(chat.id)}
          >
            <Eraser aria-hidden />
            {m.clear}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => deleteChat(chat.id)}
          >
            <Trash2 aria-hidden />
            {m.remove}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
