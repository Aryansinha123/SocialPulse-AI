"use client";
import { createContext, useContext, useState } from "react";
const Context = createContext({ configured: false, required: false, user: null, setUser: () => {} });
export function AuthProvider({ initial, children }) {
  const [user, setUser] = useState(initial.user);
  return <Context.Provider value={{ ...initial, user, setUser }}>{children}</Context.Provider>;
}
export const useAuth = () => useContext(Context);
export const useStorageScope = () => useAuth().user?.id || "guest";
export function storageKey(key, scope) { return scope === "guest" ? key : key + ":account:" + scope; }
