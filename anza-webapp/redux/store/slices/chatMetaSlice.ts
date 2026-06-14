import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface ChatMetaState {
  chatId?: string;
  pendingFor?: string;
  requestedBy?: string;
  isBlockedByMe: boolean
  blockedCount: number,
}


const initialState: ChatMetaState = {
  chatId: undefined,
  pendingFor: undefined,
  requestedBy: undefined,
  isBlockedByMe: false,
  blockedCount: 0,
};


const chatMetaSlice = createSlice({
  name: "chatMeta",
  initialState,
  reducers: {
    setChatMeta: (
      state,
      action: PayloadAction<{
        chatId: string;
        pendingFor?: string;
        requestedBy?: string;
      }>
    ) => {
      state.chatId = action.payload.chatId;
      state.pendingFor = action.payload.pendingFor;
      state.requestedBy = action.payload.requestedBy;
    },
    clearChatMeta: (state) => {
      state.chatId = undefined;
      state.pendingFor = undefined;
      state.requestedBy = undefined;
    },

    // ✅ NEW: update only the block status
    setIsBlockedByMe: (state, action: PayloadAction<boolean>) => {
      state.isBlockedByMe = action.payload;
    },
    setBlockedCount: (state, action: PayloadAction<number>) => {
      state.blockedCount = action.payload;
    },
  },
});

export const { setChatMeta, clearChatMeta, setIsBlockedByMe, setBlockedCount } = chatMetaSlice.actions;
export default chatMetaSlice.reducer;
