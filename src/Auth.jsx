import React, { useState } from "react";
import { supabase, isSupabaseConfigured } from "./services/supabase";

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState("signup");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setIsSuccess(false);

    try {
      const cleanEmail = email.trim();
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
      if (!emailOk) {
        throw new Error("Please enter a valid email address.");
      }
      if (password.length < 6) {
        throw new Error("Password must be at least 6 characters.");
      }

      if (mode === "signup") {
        if (!name.trim()) {
          throw new Error("Please enter your name.");
        }
        const cleanPhone = phone.trim();
        if (cleanPhone) {
          const digits = cleanPhone.replace(/\D/g, "");
          if (digits.length < 7 || digits.length > 15) {
            throw new Error("Please enter a valid phone number (7–15 digits) or leave it blank.");
          }
        }

        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: name.trim(),
              ...(cleanPhone ? { phone: cleanPhone } : {}),
            },
          },
        });

        if (error) throw error;

        if (data.session) {
          onLogin(data.session.user);
        } else {
          setIsSuccess(true);
          setMessage("Account created! Please check your email inbox to verify your account before logging in.");
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) throw error;
        onLogin(data.user);
      }
    } catch (error) {
      setIsSuccess(false);
      setMessage(error.message || "Authentication failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      background: "linear-gradient(180deg, #FFF9F5 0%, #FFF1F6 100%)",
      padding: 20,
      fontFamily: "'Nunito', system-ui, sans-serif",
    }}>
      <form onSubmit={handleSubmit} style={{
        width: "100%",
        maxWidth: 420,
        padding: 30,
        borderRadius: 24,
        background: "#FFFFFF",
        boxShadow: "0 8px 35px rgba(232,182,198,0.35)",
      }}>
        <h1 style={{ color: "#E63462", textAlign: "center", margin: "0 0 4px", fontSize: 30 }}>
          🌸 Bloom
        </h1>

        <h2 style={{ textAlign: "center", color: "#3D1F3D", margin: "4px 0 6px", fontSize: 20 }}>
          {mode === "signup" ? "Create your account" : "Welcome back"}
        </h2>

        <p style={{ textAlign: "center", color: "#8A6A80", fontSize: 14, margin: "0 0 8px" }}>
          Your cycle, your rhythm, your wellness.
        </p>

        {mode === "signup" && (
          <>
            <input
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
              style={fieldStyle}
            />
            <input
              type="tel"
              placeholder="Phone number (optional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
              style={fieldStyle}
            />
          </>
        )}

        <input
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          style={fieldStyle}
        />

        <input
          type="password"
          placeholder="Password (minimum 6 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={6}
          required
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          style={fieldStyle}
        />

        {message && (
          <p
            role="status"
            style={{
              color: isSuccess ? "#2C9A5B" : "#C34D75",
              background: isSuccess ? "#EFFBF3" : "#FDE3EA",
              padding: "10px 12px",
              borderRadius: 12,
              fontSize: 13,
              lineHeight: 1.45,
              marginTop: 14,
              marginBottom: 0,
            }}
          >
            {message}
          </p>
        )}

        <button disabled={loading} type="submit" style={buttonStyle}>
          {loading
            ? "Please wait..."
            : mode === "signup" ? "Create Account 🌷" : "Login"}
        </button>

        <p style={{ textAlign: "center", marginTop: 20, fontSize: 14, color: "#6E546C" }}>
          {mode === "signup"
            ? "Already have an account? "
            : "New to Bloom? "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "signup" ? "login" : "signup");
              setMessage("");
              setIsSuccess(false);
            }}
            style={{
              border: 0,
              background: "none",
              color: "#E63462",
              cursor: "pointer",
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            {mode === "signup" ? "Login" : "Sign up"}
          </button>
        </p>

        {!isSupabaseConfigured && (
          <p style={{
            textAlign: "center",
            fontSize: 11.5,
            color: "#9E7890",
            background: "#FFF6DC",
            padding: "8px 10px",
            borderRadius: 10,
            margin: "16px 0 0",
            lineHeight: 1.4,
          }}>
            Local preview mode: cloud Supabase credentials are not set yet, so accounts and logs are saved separately per user inside this browser only.
          </p>
        )}
      </form>
    </div>
  );
}

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: 13,
  marginTop: 12,
  borderRadius: 12,
  border: "1px solid #F0D6E2",
  outlineColor: "#E63462",
  fontSize: 14,
  color: "#3D1F3D",
};

const buttonStyle = {
  width: "100%",
  padding: 14,
  marginTop: 18,
  border: 0,
  borderRadius: 14,
  background: "#FF6B9D",
  color: "white",
  fontWeight: 700,
  fontSize: 15,
  cursor: "pointer",
  boxShadow: "0 4px 14px rgba(255,107,157,0.32)",
};