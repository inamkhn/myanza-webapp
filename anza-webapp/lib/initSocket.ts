"use client";

import { useEffect, useRef, useCallback } from "react";
import { useSocket } from "@/redux/SocketContext";
import { usePathname } from "next/navigation";

export default function InitSocket({ userId, chatId }: { userId?: string, chatId?: string }) {
  const { socket, connected } = useSocket();
  const pathname = usePathname();
  const chatIdRef = useRef<string | undefined>(chatId);
  const previousPathnameRef = useRef<string | null>(null);
  
  // Keep ref updated with current chatId
  useEffect(() => {
    chatIdRef.current = chatId;
  }, [chatId]);
  
  useEffect(() => {
    if (!socket || !userId) return;
    socket.emit("join", { userId });
  }, [socket, connected, userId]);

  // Helper function to emit chat_inactive
  const emitChatInactive = useCallback((chatIdToDeactivate: string) => {
    if (!socket || !chatIdToDeactivate) return;
    
    try {
      // Try to emit even if socket appears disconnected
      // Socket.io will queue it if not connected, or send it if connected
      if (socket.connected) {
        socket.emit("leave_chat", { chatId: chatIdToDeactivate });
      } else {
        // If disconnected, try to connect briefly to send the message
        socket.connect();
        socket.once("connect", () => {
          socket.emit("leave_chat", { chatId: chatIdToDeactivate });
        });
        // Timeout in case connection takes too long
        setTimeout(() => {
          if (socket.connected) {
            socket.emit("leave_chat", { chatId: chatIdToDeactivate });
          }
        }, 500);
      }
    } catch (error) {
      console.error("Error emitting leave_chat:", error);
    }
  }, [socket]);

  // Emit chat_active when entering a chat, chat_inactive when leaving
  useEffect(() => {
    if (!socket || !chatId) return;
    
    // Emit chat_active when entering a chat
    socket.emit("chat_active", { chatId });
    
    // Cleanup: emit chat_inactive when leaving the chat
    return () => {
      const currentChatId = chatIdRef.current;
      if (currentChatId) {
        emitChatInactive(currentChatId);
      }
    };
  }, [socket, connected, chatId, emitChatInactive]);

  // Handle route changes - emit chat_inactive when navigating away from chat route
  useEffect(() => {
    // Initialize on first run
    if (previousPathnameRef.current === null) {
      previousPathnameRef.current = pathname;
      return;
    }
    
    const previousPathname = previousPathnameRef.current;
    
    // If we were on a chat route and now we're not, emit chat_inactive
    if (previousPathname.startsWith("/messages/") && 
        !pathname.startsWith("/messages/") &&
        chatIdRef.current) {
      emitChatInactive(chatIdRef.current);
    }
    
    // Update previous pathname for next comparison
    previousPathnameRef.current = pathname;
  }, [pathname, socket, emitChatInactive]);

  // Disconnect socket when user switches tabs or closes tab
  useEffect(() => {
    if (!socket) return;

    const handleVisibilityChange = () => {
      // When tab becomes hidden (user switches to another tab)
      if (document.hidden) {
        // Emit chat_inactive before disconnecting if we have an active chat
        if (chatIdRef.current) {
          emitChatInactive(chatIdRef.current);
        }
        // Small delay to ensure message is sent before disconnecting
        setTimeout(() => {
          socket.disconnect();
        }, 100);
      } else {
        // When tab becomes visible again, reconnect
        if (!socket.connected) {
          socket.connect();
        }
      }
    };

    const handleBeforeUnload = () => {
      // When user closes the tab
      // Emit chat_inactive before closing if we have an active chat
      if (chatIdRef.current) {
        emitChatInactive(chatIdRef.current);
      }
      socket.disconnect();
    };

    // Listen for tab visibility changes
    document.addEventListener("visibilitychange", handleVisibilityChange);
    
    // Listen for tab close
    window.addEventListener("beforeunload", handleBeforeUnload);

    // Cleanup
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [socket, emitChatInactive]);

  return null;
}
