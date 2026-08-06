"use client";

import { Suspense, useState } from "react";
import { signIn, getSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { Wand2 } from "lucide-react";
import { homeForRole } from "@/lib/constants";

type LoginFormData = {
  email: string;
  password: string;
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="login-bg" />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/visitors";
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<LoginFormData>();

  // ── Magic-wand password reveal ────────────────────────────────────────────
  // Clicking the wand bursts sparkles and the password characters fly in from
  // scattered positions ("particles come together"). Hiding scatters them away.
  const pwValue = watch("password") || "";
  const [revealed, setRevealed] = useState(false);
  const [anim, setAnim] = useState<null | "show" | "hide">(null);
  const [charFx, setCharFx] = useState<{ dx: number; dy: number; rot: number; delay: number }[]>([]);
  const [sparks, setSparks] = useState<{ sx: number; sy: number; delay: number; color: string; size: number }[]>([]);
  const [wandKey, setWandKey] = useState(0);

  function toggleReveal() {
    if (anim) return;
    // Accessibility: skip theatrics for users who prefer reduced motion.
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      setRevealed((v) => !v);
      return;
    }
    setCharFx(
      pwValue.split("").map(() => ({
        dx: Math.random() * 180 - 90,
        dy: Math.random() * 80 - 40,
        rot: Math.random() * 220 - 110,
        delay: Math.random() * 200,
      }))
    );
    setSparks(
      Array.from({ length: 14 }, (_, i) => ({
        sx: -(20 + Math.random() * 250),
        sy: Math.random() * 64 - 32,
        delay: Math.random() * 180,
        color: i % 2 ? "#8b5cf6" : "#06b6d4",
        size: 3 + Math.random() * 3,
      }))
    );
    setWandKey((k) => k + 1);
    if (!revealed) {
      setAnim("show");
      setTimeout(() => {
        setRevealed(true);
        setAnim(null);
      }, 850);
    } else {
      setAnim("hide");
      setTimeout(() => {
        setRevealed(false);
        setAnim(null);
      }, 680);
    }
  }

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
        callbackUrl,
      });

      if (result?.error) {
        setError("Invalid email or password. Please try again.");
      } else if (result?.ok) {
        // Send each role to its own home unless a specific page was requested.
        const session = await getSession();
        const role = (session?.user as any)?.role;
        const roleHome = homeForRole(role);
        const destination =
          role === "VISITOR" || role === "ITSUPPORT" || role === "SERVERROOM" ||
          callbackUrl === "/login" || callbackUrl === "/visitors"
            ? roleHome
            : callbackUrl;
        router.push(destination);
        router.refresh();
      }
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <style jsx global>{`
        @keyframes gridMove {
          0% {
            transform: translate(0, 0);
          }
          100% {
            transform: translate(60px, 60px);
          }
        }

        @keyframes float1 {
          0%,
          100% {
            transform: translate(0, 0) scale(1);
            opacity: 0.4;
          }
          25% {
            transform: translate(120px, -80px) scale(1.2);
            opacity: 0.8;
          }
          50% {
            transform: translate(-60px, -160px) scale(0.8);
            opacity: 0.3;
          }
          75% {
            transform: translate(80px, -40px) scale(1.1);
            opacity: 0.6;
          }
        }

        @keyframes float2 {
          0%,
          100% {
            transform: translate(0, 0) scale(1);
            opacity: 0.3;
          }
          25% {
            transform: translate(-100px, 60px) scale(0.9);
            opacity: 0.7;
          }
          50% {
            transform: translate(80px, 120px) scale(1.3);
            opacity: 0.5;
          }
          75% {
            transform: translate(-40px, -80px) scale(0.7);
            opacity: 0.8;
          }
        }

        @keyframes float3 {
          0%,
          100% {
            transform: translate(0, 0) scale(0.8);
            opacity: 0.5;
          }
          33% {
            transform: translate(60px, 100px) scale(1.2);
            opacity: 0.3;
          }
          66% {
            transform: translate(-120px, -40px) scale(1);
            opacity: 0.7;
          }
        }

        @keyframes float4 {
          0%,
          100% {
            transform: translate(0, 0) scale(1.1);
            opacity: 0.4;
          }
          20% {
            transform: translate(-80px, -120px) scale(0.8);
            opacity: 0.6;
          }
          40% {
            transform: translate(100px, -60px) scale(1.3);
            opacity: 0.3;
          }
          60% {
            transform: translate(-40px, 80px) scale(0.9);
            opacity: 0.7;
          }
          80% {
            transform: translate(60px, 40px) scale(1.1);
            opacity: 0.5;
          }
        }

        @keyframes float5 {
          0%,
          100% {
            transform: translate(0, 0) scale(0.9);
            opacity: 0.6;
          }
          30% {
            transform: translate(80px, -100px) scale(1.1);
            opacity: 0.4;
          }
          60% {
            transform: translate(-100px, 60px) scale(0.7);
            opacity: 0.8;
          }
        }

        @keyframes float6 {
          0%,
          100% {
            transform: translate(0, 0) scale(1);
            opacity: 0.3;
          }
          50% {
            transform: translate(-60px, -80px) scale(1.4);
            opacity: 0.6;
          }
        }

        @keyframes pulseGlow {
          0%,
          100% {
            opacity: 0.5;
          }
          50% {
            opacity: 1;
          }
        }

        @keyframes borderRotate {
          0% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
          100% {
            background-position: 0% 50%;
          }
        }

        .login-bg {
          position: fixed;
          inset: 0;
          background: #0a0a0f;
          overflow: hidden;
          z-index: 0;
        }

        .login-bg::before {
          content: "";
          position: absolute;
          inset: -60px;
          background-image: linear-gradient(
              rgba(6, 182, 212, 0.06) 1px,
              transparent 1px
            ),
            linear-gradient(
              90deg,
              rgba(6, 182, 212, 0.06) 1px,
              transparent 1px
            );
          background-size: 60px 60px;
          animation: gridMove 8s linear infinite;
        }

        .login-bg::after {
          content: "";
          position: absolute;
          inset: 0;
          background: radial-gradient(
              ellipse 600px 400px at 20% 50%,
              rgba(6, 182, 212, 0.08),
              transparent
            ),
            radial-gradient(
              ellipse 500px 500px at 80% 30%,
              rgba(139, 92, 246, 0.06),
              transparent
            ),
            radial-gradient(
              ellipse 400px 300px at 50% 80%,
              rgba(6, 182, 212, 0.04),
              transparent
            );
        }

        .particle {
          position: absolute;
          border-radius: 50%;
          pointer-events: none;
        }

        .particle-1 {
          width: 4px;
          height: 4px;
          background: rgba(6, 182, 212, 0.6);
          top: 15%;
          left: 10%;
          animation: float1 12s ease-in-out infinite;
          box-shadow: 0 0 8px rgba(6, 182, 212, 0.4);
        }

        .particle-2 {
          width: 3px;
          height: 3px;
          background: rgba(139, 92, 246, 0.5);
          top: 25%;
          right: 15%;
          animation: float2 15s ease-in-out infinite;
          box-shadow: 0 0 6px rgba(139, 92, 246, 0.3);
        }

        .particle-3 {
          width: 5px;
          height: 5px;
          background: rgba(6, 182, 212, 0.4);
          bottom: 30%;
          left: 20%;
          animation: float3 18s ease-in-out infinite;
          box-shadow: 0 0 10px rgba(6, 182, 212, 0.3);
        }

        .particle-4 {
          width: 3px;
          height: 3px;
          background: rgba(139, 92, 246, 0.6);
          top: 60%;
          right: 25%;
          animation: float4 14s ease-in-out infinite;
          box-shadow: 0 0 6px rgba(139, 92, 246, 0.4);
        }

        .particle-5 {
          width: 4px;
          height: 4px;
          background: rgba(6, 182, 212, 0.5);
          top: 40%;
          left: 70%;
          animation: float5 16s ease-in-out infinite;
          box-shadow: 0 0 8px rgba(6, 182, 212, 0.3);
        }

        .particle-6 {
          width: 2px;
          height: 2px;
          background: rgba(139, 92, 246, 0.7);
          bottom: 20%;
          right: 10%;
          animation: float6 20s ease-in-out infinite;
          box-shadow: 0 0 4px rgba(139, 92, 246, 0.5);
        }

        .particle-7 {
          width: 3px;
          height: 3px;
          background: rgba(6, 182, 212, 0.5);
          top: 80%;
          left: 40%;
          animation: float2 13s ease-in-out infinite reverse;
          box-shadow: 0 0 6px rgba(6, 182, 212, 0.3);
        }

        .particle-8 {
          width: 4px;
          height: 4px;
          background: rgba(139, 92, 246, 0.4);
          top: 10%;
          left: 55%;
          animation: float4 17s ease-in-out infinite reverse;
          box-shadow: 0 0 8px rgba(139, 92, 246, 0.3);
        }

        .glass-card {
          position: relative;
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.06);
          border-radius: 20px;
          overflow: hidden;
        }

        .glass-card::before {
          content: "";
          position: absolute;
          inset: -1px;
          border-radius: 20px;
          padding: 1px;
          background: linear-gradient(
            135deg,
            rgba(6, 182, 212, 0.4),
            rgba(139, 92, 246, 0.2),
            rgba(6, 182, 212, 0.1),
            rgba(139, 92, 246, 0.4)
          );
          background-size: 300% 300%;
          animation: borderRotate 6s ease infinite;
          -webkit-mask: linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
        }

        .login-input {
          width: 100%;
          padding: 12px 16px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
          color: #e2e8f0;
          font-size: 14px;
          outline: none;
          transition: all 0.3s ease;
        }

        .login-input::placeholder {
          color: rgba(148, 163, 184, 0.5);
        }

        .login-input:focus {
          border-color: rgba(6, 182, 212, 0.5);
          box-shadow: 0 0 0 3px rgba(6, 182, 212, 0.1),
            0 0 20px rgba(6, 182, 212, 0.1);
          background: rgba(255, 255, 255, 0.06);
        }

        .login-input.input-error {
          border-color: rgba(239, 68, 68, 0.5);
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1);
        }

        .login-button {
          width: 100%;
          padding: 12px 24px;
          background: linear-gradient(135deg, #06b6d4, #8b5cf6);
          border: none;
          border-radius: 12px;
          color: white;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
        }

        .login-button:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 8px 30px rgba(6, 182, 212, 0.3),
            0 4px 15px rgba(139, 92, 246, 0.2);
        }

        .login-button:active:not(:disabled) {
          transform: translateY(0);
        }

        .login-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .login-button::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(
            135deg,
            rgba(255, 255, 255, 0.1),
            transparent
          );
          opacity: 0;
          transition: opacity 0.3s ease;
        }

        .login-button:hover::after {
          opacity: 1;
        }

        /* ── Magic wand password reveal ─────────────────────────────── */

        /* Real input text hidden while the character animation plays. */
        .pw-ghost,
        .pw-ghost::placeholder {
          color: transparent !important;
          caret-color: transparent;
        }

        .pw-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          padding: 0 44px 0 16px;
          pointer-events: none;
          color: #e2e8f0;
          font-size: 14px;
          overflow: hidden;
          white-space: pre;
        }

        .pw-overlay span {
          display: inline-block;
          will-change: transform, opacity, filter;
        }

        @keyframes charIn {
          0% {
            opacity: 0;
            filter: blur(6px);
            transform: translate(var(--dx), var(--dy)) rotate(var(--rot)) scale(0.3);
          }
          60% {
            opacity: 1;
            filter: blur(0);
          }
          100% {
            opacity: 1;
            filter: blur(0);
            transform: none;
          }
        }

        @keyframes charOut {
          0% {
            opacity: 1;
            transform: none;
          }
          100% {
            opacity: 0;
            filter: blur(6px);
            transform: translate(var(--dx), var(--dy)) rotate(var(--rot)) scale(0.3);
          }
        }

        .char-in {
          opacity: 0;
          animation: charIn 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) both;
        }

        .char-out {
          animation: charOut 0.45s ease-in both;
        }

        @keyframes sparkFly {
          0% {
            opacity: 0;
            transform: translate(0, 0) scale(0);
          }
          20% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            transform: translate(var(--sx), var(--sy)) scale(1.1);
          }
        }

        .spark {
          position: absolute;
          right: 22px;
          top: 50%;
          border-radius: 50%;
          pointer-events: none;
          animation: sparkFly 0.75s ease-out both;
        }

        @keyframes wandSwing {
          0% {
            transform: rotate(0) scale(1);
          }
          30% {
            transform: rotate(-28deg) scale(1.25);
          }
          60% {
            transform: rotate(14deg) scale(1.1);
          }
          100% {
            transform: rotate(0) scale(1);
          }
        }

        .wand-btn {
          transition: color 0.3s ease;
        }

        .wand-btn:hover {
          color: #06b6d4 !important;
        }

        .wand-swing {
          display: inline-flex;
          animation: wandSwing 0.6s ease;
          transform-origin: bottom left;
        }
      `}</style>

      <div className="login-bg">
        <div className="particle particle-1" />
        <div className="particle particle-2" />
        <div className="particle particle-3" />
        <div className="particle particle-4" />
        <div className="particle particle-5" />
        <div className="particle particle-6" />
        <div className="particle particle-7" />
        <div className="particle particle-8" />
      </div>

      <div className="relative z-10 w-full max-w-md px-4">
        <div className="glass-card p-8 sm:p-10">
          <div className="mb-8 text-center">
            <h1
              className="text-4xl font-bold tracking-tight"
              style={{
                background: "linear-gradient(135deg, #06b6d4, #8b5cf6, #06b6d4)",
                backgroundSize: "200% auto",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              ZI HR
            </h1>
            <p className="mt-2 text-sm" style={{ color: "rgba(148, 163, 184, 0.7)" }}>
              Sign in to your account
            </p>
          </div>

          {error && (
            <div
              className="mb-6 rounded-xl px-4 py-3 text-sm"
              style={{
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid rgba(239, 68, 68, 0.2)",
                color: "#fca5a5",
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-xs font-medium uppercase tracking-wider"
                style={{ color: "rgba(148, 163, 184, 0.6)" }}
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                className={`login-input ${errors.email ? "input-error" : ""}`}
                {...register("email", {
                  required: "Email is required",
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: "Invalid email address",
                  },
                })}
              />
              {errors.email && (
                <p className="mt-1.5 text-xs" style={{ color: "#fca5a5" }}>
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-xs font-medium uppercase tracking-wider"
                style={{ color: "rgba(148, 163, 184, 0.6)" }}
              >
                Password
              </label>
              <div className="relative overflow-visible">
                <input
                  id="password"
                  type={revealed || anim ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className={`login-input ${errors.password ? "input-error" : ""} ${anim ? "pw-ghost" : ""}`}
                  style={{ paddingRight: "44px" }}
                  {...register("password", {
                    required: "Password is required",
                    minLength: {
                      value: 6,
                      message: "Password must be at least 6 characters",
                    },
                  })}
                />

                {/* Characters assembling / scattering during the magic reveal */}
                {anim && (
                  <div className="pw-overlay" aria-hidden>
                    {pwValue.split("").map((c, i) => (
                      <span
                        key={`${wandKey}-${i}`}
                        className={anim === "show" ? "char-in" : "char-out"}
                        style={{
                          ["--dx" as any]: `${charFx[i]?.dx ?? 0}px`,
                          ["--dy" as any]: `${charFx[i]?.dy ?? 0}px`,
                          ["--rot" as any]: `${charFx[i]?.rot ?? 0}deg`,
                          animationDelay: `${charFx[i]?.delay ?? 0}ms`,
                        }}
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}

                {/* Sparkle trail flying out of the wand */}
                {anim &&
                  sparks.map((s, i) => (
                    <span
                      key={`${wandKey}-s${i}`}
                      className="spark"
                      aria-hidden
                      style={{
                        ["--sx" as any]: `${s.sx}px`,
                        ["--sy" as any]: `${s.sy}px`,
                        width: `${s.size}px`,
                        height: `${s.size}px`,
                        background: s.color,
                        boxShadow: `0 0 8px ${s.color}`,
                        animationDelay: `${s.delay}ms`,
                      }}
                    />
                  ))}

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={toggleReveal}
                  aria-label={revealed ? "Hide password" : "Reveal password"}
                  className="wand-btn absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: revealed ? "#06b6d4" : "rgba(148, 163, 184, 0.6)" }}
                >
                  <span key={wandKey} className={anim ? "wand-swing" : "inline-flex"}>
                    <Wand2 size={18} />
                  </span>
                </button>
              </div>
              {errors.password && (
                <p className="mt-1.5 text-xs" style={{ color: "#fca5a5" }}>
                  {errors.password.message}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="login-button"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg
                      className="h-4 w-4 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Signing in...
                  </span>
                ) : (
                  "Sign In"
                )}
              </button>
            </div>
          </form>

          <div
            className="mt-8 text-center text-xs"
            style={{ color: "rgba(148, 163, 184, 0.4)" }}
          >
            ZI Human Resources Portal
          </div>
        </div>
      </div>
    </>
  );
}
