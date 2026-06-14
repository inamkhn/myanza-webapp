import { configureStore } from '@reduxjs/toolkit';
import type { TypedUseSelectorHook } from 'react-redux';
import { useDispatch, useSelector } from 'react-redux';
// Import your slices
import authReducer from './slices/authSlices';
import postsReducer from "./slices/postsSlice";
import singlePostReducer from "./slices/singlePostSlice"
import cookieReducer from "./slices/cookieSlice";
import chatMetaReducer from "./slices/chatMetaSlice";
import companyRegistrationReducer from './slices/companySlice';
import uiToastReducer from "./slices/uiToastSlice";



export const store = configureStore({
  reducer: {
    auth: authReducer,
    posts: postsReducer,
    post: singlePostReducer,
    cookie: cookieReducer,
    chatMeta: chatMetaReducer,
    companyRegistration: companyRegistrationReducer,
    uiToast: uiToastReducer,
  },
});

// Types for hooks
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
