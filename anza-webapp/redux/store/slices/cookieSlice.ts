// redux/store/slices/cookieSlice.ts
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface CookieState {
  cookieHeader: string | null;
}

const initialState: CookieState = {
  cookieHeader: null,
};

const cookieSlice = createSlice({
  name: "cookie",
  initialState,
  reducers: {
    setCookieHeader: (state, action: PayloadAction<string>) => {
      state.cookieHeader = action.payload;
    },
  },
});

export const { setCookieHeader } = cookieSlice.actions;
export default cookieSlice.reducer;
