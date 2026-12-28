"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FaArrowRight,
  FaCircleExclamation,
  FaEye,
  FaEyeSlash,
  FaSpinner,
  FaXmark,
} from "react-icons/fa6";
import { loginUser, saveAuthSession, signupUser } from "@/services/authService";
import BrandLogo from "@/components/common/Logo";
import { Button } from "@/components/common/Button";

export type AuthModalMode = "login" | "signup";

export function useAuthModalForm(mode: AuthModalMode, onClose: () => void) {
  const router = useRouter();
  const isSignup = mode === "signup";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [prevMode, setPrevMode] = useState<AuthModalMode>(mode);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (prevMode !== mode) {
    setPrevMode(mode);
    setError(null);
    setShowPassword(false);
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [loading, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSignup) {
      if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
        setError("Please fill in all fields.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    } else if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setLoading(true);
    try {
      const data = isSignup
        ? await signupUser({
            full_name: fullName.trim(),
            email: email.trim(),
            password,
            confirm_password: confirmPassword,
          })
        : await loginUser({ email: email.trim(), password });

      saveAuthSession(data);
      onClose();
      router.push("/home");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred. Please try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return {
    isSignup,
    fullName,
    setFullName,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    loading,
    error,
    handleSubmit,
  };
}

interface AuthModalProps {
  mode: AuthModalMode;
  onModeChange: (nextMode: AuthModalMode) => void;
  onClose: () => void;
}

export default function AuthModal({ mode, onModeChange, onClose }: AuthModalProps) {
  const {
    isSignup,
    fullName,
    setFullName,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    loading,
    error,
    handleSubmit,
  } = useAuthModalForm(mode, onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        className="relative w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-200">
          <BrandLogo className="h-7 w-auto" />
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-[#f8fafc] transition-colors cursor-pointer disabled:opacity-40"
          >
            <FaXmark className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-slate-200 bg-[#f8fafc]">
          <button
            type="button"
            onClick={() => onModeChange("login")}
            className={`py-3 text-xs font-mono uppercase tracking-[0.16em] transition-colors cursor-pointer border-b-2 ${
              !isSignup
                ? "bg-white text-[#111111] border-[#FF5148] font-semibold"
                : "text-[#666666] border-transparent hover:text-[#111111]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onModeChange("signup")}
            className={`py-3 text-xs font-mono uppercase tracking-[0.16em] transition-colors cursor-pointer border-b-2 ${
              isSignup
                ? "bg-white text-[#111111] border-[#FF5148] font-semibold"
                : "text-[#666666] border-transparent hover:text-[#111111]"
            }`}
          >
            Create Account
          </button>
        </div>

        <div className="px-6 py-6">
          <h2 id="auth-modal-title" className="font-editorial text-2xl font-normal text-[#111111]">
            {isSignup ? "Start your KeloStats workspace" : "Welcome back"}
          </h2>
          <p className="mt-1 text-xs text-[#666666]">
            {isSignup
              ? "Connect your databases, documents, or research sources in seconds."
              : "Sign in to access your presentations and connected data sources."}
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2.5 border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
              <FaCircleExclamation className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {isSignup && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Nair"
                  className="w-full px-3.5 py-2.5 border border-[#D4D4CE] bg-white text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#111111] transition-colors"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3.5 py-2.5 border border-[#D4D4CE] bg-white text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#111111] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 border border-[#D4D4CE] bg-white text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#111111] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#666666] hover:text-[#111111] cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <FaEyeSlash className="w-3.5 h-3.5" />
                  ) : (
                    <FaEye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {isSignup && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252] mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 border border-[#D4D4CE] bg-white text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#111111] transition-colors"
                />
              </div>
            )}

            <Button type="submit" variant="primary" disabled={loading} className="w-full mt-2">
              {loading ? (
                <>
                  <FaSpinner className="w-3.5 h-3.5 animate-spin" />
                  <span>{isSignup ? "Creating account..." : "Signing in..."}</span>
                </>
              ) : (
                <>
                  <span>{isSignup ? "Create account" : "Sign in"}</span>
                  <FaArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </Button>
          </form>

          <p className="mt-5 pt-4 border-t border-slate-200 text-center text-xs text-[#666666]">
            {isSignup ? "Already have an account?" : "Don't have an account?"}{" "}
            <button
              type="button"
              onClick={() => onModeChange(isSignup ? "login" : "signup")}
              className="font-semibold text-[#FF5148] hover:underline cursor-pointer"
            >
              {isSignup ? "Sign in" : "Create one"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
