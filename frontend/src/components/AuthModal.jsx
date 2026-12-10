import { useState } from "react";
import { api } from "../services/api.js";

export default function AuthModal({ open, onClose, onAuthenticated }) {
  const [tab, setTab] = useState("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  async function login(event) {
    event.preventDefault();
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const data = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: form.get("email"), password: form.get("password") }) });
      localStorage.setItem("agrimarket_token", data.token);
      localStorage.setItem("agrimarket_user", JSON.stringify(data.user));
      onAuthenticated(data.user); onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  async function register(event) {
    event.preventDefault();
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    const role = form.get("role");
    try {
      const data = await api("/auth/register", { method: "POST", body: JSON.stringify({
        name: form.get("name"), email: form.get("email"), password: form.get("password"), role,
        farmName: form.get("farmName") || ""
      }) });
      localStorage.setItem("agrimarket_token", data.token);
      localStorage.setItem("agrimarket_user", JSON.stringify(data.user));
      onAuthenticated(data.user); onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  return <div className="overlay-modal" role="dialog" aria-modal="true">
    <div className="auth-card-react">
      <button className="auth-close-react" type="button" onClick={onClose} aria-label="Cerrar"><i className="bi bi-x-lg"></i></button>
      <div className="auth-brand-react"><span className="brand-mark"><i className="bi bi-flower1"></i></span><span>AGRIMARKET</span></div>
      <div className="auth-tabs-react">
        <button type="button" className={tab === "login" ? "active" : ""} onClick={() => { setTab("login"); setError(""); }}>Ingresar</button>
        <button type="button" className={tab === "register" ? "active" : ""} onClick={() => { setTab("register"); setError(""); }}>Crear cuenta</button>
      </div>
      {tab === "login" ? <form onSubmit={login}>
        <h2>Qué bueno tenerte aquí.</h2><p>Ingresa para continuar con tus productos favoritos.</p>
        <label>Correo electrónico</label><input className="form-control" name="email" type="email" required />
        <label className="mt-3">Contraseña</label><input className="form-control" name="password" type="password" required />
        <div className="form-error-react">{error}</div>
        <button className="btn btn-primary w-100 mt-2" disabled={busy}>{busy ? "Ingresando..." : "Ingresar a mi cuenta"}</button>
      </form> : <form onSubmit={register}>
        <h2>Creemos comunidad.</h2><p>Regístrate para comprar o vender productos de la región.</p>
        <label>Nombre completo</label><input className="form-control" name="name" required />
        <label className="mt-3">Correo electrónico</label><input className="form-control" name="email" type="email" required />
        <label className="mt-3">Quiero usar AGRIMARKET para</label>
        <select className="form-select" name="role" id="registerRole"><option value="customer">Comprar productos</option><option value="seller">Vender mis productos</option></select>
        <label className="mt-3">Nombre de tu finca o negocio (solo productores)</label><input className="form-control" name="farmName" />
        <label className="mt-3">Contraseña</label><input className="form-control" name="password" type="password" minLength="6" required />
        <div className="form-error-react">{error}</div>
        <button className="btn btn-primary w-100 mt-2" disabled={busy}>{busy ? "Creando..." : "Crear mi cuenta"}</button>
      </form>}
    </div>
  </div>;
}
