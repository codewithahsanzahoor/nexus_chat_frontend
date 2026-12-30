import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Conversation, Message } from "../../types";

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: ChatState = {
  conversations: [],
  activeConversationId: null,
  isLoading: false,
  error: null,
};

const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    setConversations: (state, action: PayloadAction<Conversation[]>) => {
      state.conversations = action.payload.map((conv) => ({
        ...conv,
        messages: conv.messages || [],
        unreadCount: conv.unreadCount || 0,
      }));
    },
    setMessages: (
      state,
      action: PayloadAction<{ conversationId: string; messages: Message[] }>,
    ) => {
      const conv = state.conversations.find(
        (c) => c._id === action.payload.conversationId,
      );
      if (conv) {
        conv.messages = action.payload.messages;
      }
    },
    setActiveConversation: (state, action: PayloadAction<string | null>) => {
      state.activeConversationId = action.payload;
      if (action.payload) {
        const conv = state.conversations.find((c) => c._id === action.payload);
        if (conv) conv.unreadCount = 0;
      }
    },
    incrementUnread: (state, action: PayloadAction<string>) => {
      const conv = state.conversations.find((c) => c._id === action.payload);
      if (conv) conv.unreadCount = (conv.unreadCount || 0) + 1;
    },
    clearUnread: (state, action: PayloadAction<string>) => {
      const conv = state.conversations.find((c) => c._id === action.payload);
      if (conv) conv.unreadCount = 0;
    },
    markMessagesRead: (
      state,
      action: PayloadAction<{ conversationId: string; readerId: string }>,
    ) => {
      const conv = state.conversations.find(
        (c) => c._id === action.payload.conversationId,
      );
      if (conv && conv.messages) {
        conv.messages.forEach((m) => {
          if (m.senderId !== action.payload.readerId) {
            m.status = 'read';
          }
        });
      }
    },
    addMessage: (
      state,
      action: PayloadAction<{ conversationId: string; message: Message }>,
    ) => {
      const conv = state.conversations.find(
        (c) => c._id === action.payload.conversationId,
      );
      if (conv) {
        if (!conv.messages) conv.messages = [];
        if (conv.messages.some((m) => m._id === action.payload.message._id)) return;
        conv.messages.push(action.payload.message);
        conv.lastMessageTime = action.payload.message.timestamp;
        conv.lastMessage = {
          text: action.payload.message.text,
          senderId: action.payload.message.senderId,
          createdAt: action.payload.message.createdAt || "",
        };
      }
    },
    reset: () => initialState,
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    updateUserStatus: (
      state,
      action: PayloadAction<{ userId: string; status: "online" | "offline" }>,
    ) => {
      state.conversations.forEach((conv) => {
        conv.participants.forEach((p) => {
          if (p._id === action.payload.userId) {
            p.status = action.payload.status;
          }
        });
      });
    },
  },
});

export const {
  setConversations,
  setMessages,
  setActiveConversation,
  incrementUnread,
  clearUnread,
  markMessagesRead,
  addMessage,
  setLoading,
  setError,
  updateUserStatus,
  reset,
} = chatSlice.actions;

export default chatSlice.reducer;
