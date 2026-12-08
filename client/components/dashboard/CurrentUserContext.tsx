"use client";

import { createContext, useContext } from "react";

export interface CurrentUser {
  id: string;
  fullName: string;
  email: string;
  title: string;
  bio: string;
  dateOfBirth: string;
  currentStreak: number;
}

interface CurrentUserContextValue {
  user: CurrentUser;
  updateUser: (user: CurrentUser) => void;
}

export const CurrentUserContext =
  createContext<CurrentUserContextValue | null>(null);

export const useCurrentUserContext = () => useContext(CurrentUserContext);

export const useCurrentUser = () =>
  useCurrentUserContext()?.user ?? null;

export const getUserInitials = (fullName: string) =>
  fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((namePart) => namePart.charAt(0))
    .join("")
    .toUpperCase();
