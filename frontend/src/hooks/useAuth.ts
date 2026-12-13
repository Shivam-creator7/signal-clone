import { useContext } from "react";
import { AuthContext } from "@/contexts/AuthContext";
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw Error("Auth provider missing");
  return context;
}
export function useMe() {
  const { user } = useAuth();
  if (!user) throw Error("Sign in required");
  return user;
}
