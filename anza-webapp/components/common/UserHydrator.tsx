"use client";

import { useEffect } from "react";
import { useAppDispatch } from "@/redux/store";
import { setUser, clearUser } from "@/redux/store/slices/authSlices";
import { ProfileData } from "@/utils/types";

export function UserHydrator({ user }: { user: ProfileData | null }) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (user) {
      dispatch(setUser(user));
    } else {
      dispatch(clearUser());
    }
  }, [user, dispatch]);

  return null;
}
