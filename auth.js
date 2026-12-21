import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

async function config() {
  const response = await fetch("/api/config");
  if (!response.ok) throw new Error("Application configuration unavailable");
  return response.json();
}

async function start() {
  let cfg;
  try { cfg = await config(); } catch (error) {
    document.querySelector("#authError").textContent = error.message;
    return;
  }
  const supabase = createClient(cfg.url, cfg.anonKey);
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    location.replace("/app");
    return;
  }

  const form = document.querySelector("#authForm");
  const error = document.querySelector("#authError");
  const resetForm = document.querySelector("#resetForm");
  supabase.auth.onAuthStateChange(async (event) => {
    if (event === "PASSWORD_RECOVERY") {
      form.hidden = true;
      document.querySelector("#forgotPassword").hidden = true;
      resetForm.hidden = false;
    }
  });
  resetForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = document.querySelector("#newPassword").value;
    if (password.length < 6) { error.textContent = "Password must be at least 6 characters."; return; }
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) { error.textContent = updateError.message; return; }
    location.replace("/app");
  });
  document.querySelector("#forgotPassword").addEventListener("click", async () => {
    const email = form.email.value.trim();
    if (!email) { error.textContent = "Enter your email first."; return; }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/`
    });
    error.textContent = resetError ? resetError.message : "Password reset email sent.";
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    await signIn();
  });
  document.querySelector("#signUp").addEventListener("click", signUp);

  async function signIn() {
    error.textContent = "";
    const email = form.email.value.trim();
    const password = form.password.value;
    if (!email || !password) { error.textContent = "Email and password are required."; return; }
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      error.textContent = signInError.message.includes("Invalid login credentials")
        ? "Wrong email or password."
        : signInError.message;
      return;
    }
    location.replace("/app");
  }

  async function signUp() {
    error.textContent = "";
    const email = form.email.value.trim();
    const password = form.password.value;
    if (!email || !password) { error.textContent = "Email and password are required."; return; }
    if (password.length < 6) { error.textContent = "Password must be at least 6 characters."; return; }
    const { data, error: signUpError } = await supabase.auth.signUp({
  email,
  password,
  options: {
    emailRedirectTo: `${window.location.origin}/`
  }
});
    if (signUpError) {
      error.textContent = signUpError.message.toLowerCase().includes("already registered")
        ? "An account with this email already exists."
        : signUpError.message;
      return;
    }
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      error.textContent = "An account with this email already exists.";
      return;
    }
    if (data.session) location.replace("/app");
    else error.textContent = "Account created. Check your email to confirm it, then sign in.";
  }
}
start();
