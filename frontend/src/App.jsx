import { useEffect, useState } from "react";
import { api, catalogImageFallback, resolveAssetUrl } from "./services/api.js";

const money = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

function handleCatalogImageError(event, name) {
  const image = event.currentTarget;
  const fallback = catalogImageFallback(name);
  if (fallback && image.dataset.fallbackApplied !== "true") {
    image.dataset.fallbackApplied = "true";
    image.src = fallback;
    return;
  }
  image.hidden = true;
}

function Brand({ light = false }) {
  return <a className={`navbar-brand brand ${light ? "brand-light" : ""}`} href="#">
    <span className="brand-mark"><i className="bi bi-flower1"></i></span>
    <span>AGRI<span>MARKET</span><small>CAMPO · SABANA · MESA</small></span>
  </a>;
}

function AuthModal({ open, onClose, onAuthenticated }) {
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

function CartPanel({ open, onClose, cart, setCart, user, openAuth, notify, onPurchased }) {
  if (!open) return null;
  const total = cart.reduce((sum,item) => sum + item.price * item.quantity, 0);
  const count = cart.reduce((sum,item) => sum + item.quantity, 0);

  async function checkout() {
    if (!user) { onClose(); openAuth(); notify("Ingresa o crea una cuenta para registrar tu pedido."); return; }
    try {
      const data = await api("/orders", { method: "POST", body: JSON.stringify({ items: cart.map(item => ({ id:item.id, quantity:item.quantity })) }) });
      setCart([]); onClose();
      notify(`Pedido registrado: ${data.orders.map(order => order.id).join(", ")}`);
      try { await onPurchased(); } catch (e) { notify(`El pedido se registró, pero no se pudo actualizar el catálogo: ${e.message}`); }
    } catch (e) { notify(e.message); }
  }

  function change(id, amount) {
    setCart(items => items.map(item => item.id === id ? { ...item, quantity:item.quantity + amount } : item).filter(item => item.quantity > 0));
  }

  return <>
    <div className="cart-backdrop" onClick={onClose}></div>
    <aside className="cart-panel-react">
      <div className="offcanvas-header px-0"><div><div className="eyebrow">TU SELECCIÓN DE TEMPORADA</div><h2>Mi canasta <span>({count})</span></h2></div><button className="btn-close" onClick={onClose} aria-label="Cerrar"></button></div>
      <div className="cart-items flex-grow-1">
        {cart.length === 0 ? <div className="cart-empty"><i className="bi bi-basket"></i><h3>Tu canasta está vacía</h3><p>Descubre lo mejor de la cosecha local.</p></div> : cart.map(item =>
          <article className="cart-line" key={item.id}><img src={resolveAssetUrl(item.image)} alt={item.name} onError={event => handleCatalogImageError(event,item.name)} />
            <div><h3>{item.name}</h3><p>{money.format(item.price)} / {item.unit}</p>
              <div className="cart-qty"><button onClick={() => change(item.id,-1)}>−</button><span>{item.quantity}</span><button onClick={() => change(item.id,1)}>+</button></div>
            </div>
            <div className="cart-line-price"><strong>{money.format(item.price * item.quantity)}</strong><button className="remove-item" onClick={() => setCart(items => items.filter(entry => entry.id !== item.id))}>Quitar</button></div>
          </article>)}
      </div>
      {cart.length > 0 && <div className="cart-summary"><div className="d-flex justify-content-between"><span>Subtotal</span><strong>{money.format(total)}</strong></div><small>El costo de envío se confirma al coordinar tu pedido.</small><button className="btn btn-primary w-100 mt-3" onClick={checkout}>Continuar con mi pedido <i className="bi bi-arrow-right ms-2"></i></button></div>}
    </aside>
  </>;
}

function Dashboard({ user, onClose, onLogout, notify, onCatalogChanged, onUserUpdated }) {
  const [view, setView] = useState("overview");
  const [data, setData] = useState({ products: [], orders: [], users: [], categories: [], news: [] });
  const [loading, setLoading] = useState(true);
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [newsFormOpen, setNewsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editingNews, setEditingNews] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [savingUser, setSavingUser] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const ordersPath = user.role === "admin" ? "/orders" :
        user.role === "seller" && view !== "my-purchases" ? "/orders/seller" : "/orders/my";
      const [products, orders, users, categories, news] = await Promise.all([
        api("/products"),
        api(ordersPath),
        user.role === "admin" ? api("/users") : Promise.resolve({ users: [] }),
        api("/categories"),
        user.role === "admin" ? api("/news/management") : Promise.resolve({ news: [] })
      ]);
      setData({
        products: products.products || [],
        orders: orders.orders || [],
        users: users.users || [],
        categories: categories.categories || [],
        news: news.news || []
      });
    } catch (e) {
      notify(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, [user, view]);

  async function saveProduct(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (!editingProduct && !formData.get("image")?.size) {
      notify("Selecciona una foto del producto.");
      return;
    }
    try {
      await api(editingProduct ? `/products/${editingProduct.id}` : "/products", {
        method: editingProduct ? "PUT" : "POST",
        body: formData
      });
      setProductFormOpen(false);
      setEditingProduct(null);
      await load();
      await onCatalogChanged();
      notify(editingProduct ? "Producto actualizado." : "Producto publicado.");
    } catch (e) {
      notify(e.message);
    }
  }

  async function deleteProduct(id) {
    if (!window.confirm("¿Eliminar este producto del catálogo?")) return;
    try {
      await api(`/products/${id}`, { method: "DELETE" });
      await load();
      await onCatalogChanged();
      notify("Producto eliminado.");
    } catch (e) {
      notify(e.message);
    }
  }

  async function saveNews(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (!editingNews && !formData.get("image")?.size) {
      notify("Selecciona una imagen para la noticia.");
      return;
    }
    try {
      await api(editingNews ? `/news/${editingNews.id}` : "/news", {
        method: editingNews ? "PUT" : "POST",
        body: formData
      });
      setEditingNews(null);
      setNewsFormOpen(false);
      await load();
      await onCatalogChanged();
      notify(editingNews ? "Noticia actualizada." : "Noticia publicada.");
    } catch (e) {
      notify(e.message);
    }
  }

  async function deleteNews(id) {
    if (!window.confirm("¿Eliminar esta noticia?")) return;
    try {
      await api(`/news/${id}`, { method: "DELETE" });
      await load();
      await onCatalogChanged();
      notify("Noticia eliminada.");
    } catch (e) {
      notify(e.message);
    }
  }

  async function updateStatus(id, status) {
    try {
      await api(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
      notify("Estado actualizado.");
    } catch (e) {
      notify(e.message);
    }
  }

  async function saveUser(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSavingUser(true);
    try {
      await api(`/users/${editingUser.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          role: form.get("role"),
          farmName: form.get("farmName")
        })
      });
      setEditingUser(null);
      await load();
      notify("Información del usuario actualizada.");
    } catch (e) {
      notify(e.message);
    } finally {
      setSavingUser(false);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSavingProfile(true);
    try {
      const result = await api(`/users/${user.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          farmName: form.get("farmName") || ""
        })
      });
      if (result.token) localStorage.setItem("agrimarket_token", result.token);
      localStorage.setItem("agrimarket_user", JSON.stringify(result.user));
      onUserUpdated(result.user);
      notify("Tu información se actualizó correctamente.");
    } catch (e) {
      notify(e.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const newPassword = form.get("newPassword");
    if (newPassword !== form.get("confirmPassword")) {
      notify("Las contraseñas nuevas no coinciden.");
      return;
    }

    setSavingPassword(true);
    try {
      await api("/auth/password", {
        method: "PUT",
        body: JSON.stringify({
          currentPassword: form.get("currentPassword"),
          newPassword
        })
      });
      formElement.reset();
      notify("Contraseña actualizada correctamente.");
    } catch (e) {
      notify(e.message);
    } finally {
      setSavingPassword(false);
    }
  }

  const ownedProducts = user.role === "seller" ? data.products.filter(product => product.ownerId === user.id) : data.products;
  const sales = data.orders.reduce((sum, order) => sum + Number(order.total), 0);
  const dateInput = value => value ? String(value).replace(" ", "T").slice(0, 16) : "";

  return <div className="dashboard-react">
    <div className="dashboard-top"><Brand light /><div className="d-flex align-items-center gap-3"><span className="admin-greeting">{user.name}</span><button className="btn btn-sm btn-outline-light" onClick={onLogout}>Salir</button><button className="btn-close btn-close-white" onClick={onClose} aria-label="Cerrar"></button></div></div>
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <span className="sidebar-label">{user.role === "admin" ? "ADMINISTRACIÓN" : user.role === "seller" ? "PRODUCTOR" : "MI CUENTA"}</span>
        <button className={`dashboard-nav dashboard-nav-react ${view === "overview" ? "active" : ""}`} onClick={() => setView("overview")}><i className="bi bi-grid"></i> Resumen</button>
        <button className={`dashboard-nav dashboard-nav-react ${view === "account" ? "active" : ""}`} onClick={() => setView("account")}><i className="bi bi-person-gear"></i> Mi cuenta</button>
        {user.role === "seller" && <button className={`dashboard-nav dashboard-nav-react ${view === "orders" ? "active" : ""}`} onClick={() => setView("orders")}><i className="bi bi-bag-check"></i> Pedidos de mis productos</button>}
        {(user.role === "customer" || user.role === "admin") && <button className={`dashboard-nav dashboard-nav-react ${view === "orders" ? "active" : ""}`} onClick={() => setView("orders")}><i className="bi bi-bag-check"></i> {user.role === "admin" ? "Pedidos" : "Mis pedidos"}</button>}
        {user.role === "seller" && <button className={`dashboard-nav dashboard-nav-react ${view === "my-purchases" ? "active" : ""}`} onClick={() => setView("my-purchases")}><i className="bi bi-basket"></i> Mis compras</button>}
        {["admin", "seller"].includes(user.role) && <button className={`dashboard-nav dashboard-nav-react ${view === "products" ? "active" : ""}`} onClick={() => setView("products")}><i className="bi bi-box-seam"></i> Productos</button>}
        {user.role === "admin" && <>
          <button className={`dashboard-nav dashboard-nav-react ${view === "users" ? "active" : ""}`} onClick={() => setView("users")}><i className="bi bi-people"></i> Usuarios</button>
          <button className={`dashboard-nav dashboard-nav-react ${view === "news" ? "active" : ""}`} onClick={() => setView("news")}><i className="bi bi-newspaper"></i> Noticias</button>
        </>}
        <div className="sidebar-note"><i className="bi bi-cloud-check"></i><span>Datos almacenados en MySQL.</span></div>
      </aside>

      <main className="dashboard-content-react">
        {loading ? <div className="loading-state"><div className="spinner-border text-success"></div><p className="mt-3">Cargando información...</p></div> : <>
          {view === "overview" && <>
            <div className="dashboard-title"><div><span className="eyebrow">PANEL DE CONTROL</span><h1>Resumen general</h1></div></div>
            <div className="admin-kpis"><article><span>{user.role === "seller" ? "Ventas de mis productos" : "Ventas registradas"}</span><strong>{money.format(sales)}</strong></article><article><span>Pedidos</span><strong>{data.orders.length}</strong></article><article><span>{user.role === "seller" ? "Mis productos" : "Productos"}</span><strong>{ownedProducts.length}</strong></article>{user.role === "admin" && <article><span>Usuarios</span><strong>{data.users.length}</strong></article>}</div>
          </>}

          {view === "account" && <>
            <div className="dashboard-title"><div><span className="eyebrow">CONFIGURACIÓN</span><h1>Mi cuenta</h1><p>Actualiza tus datos y administra tu contraseña de acceso.</p></div></div>
            <div className="account-settings-grid">
              <form className="seller-product-form" onSubmit={saveProfile}>
                <h2>Información personal</h2>
                <div className="row g-3">
                  <div className="col-12"><label>Nombre completo</label><input className="form-control" name="name" defaultValue={user.name} maxLength="120" required /></div>
                  <div className="col-12"><label>Correo electrónico</label><input className="form-control" name="email" type="email" defaultValue={user.email} maxLength="180" required /></div>
                  {user.role === "seller" && <div className="col-12"><label>Finca o negocio</label><input className="form-control" name="farmName" defaultValue={user.farmName || ""} maxLength="180" required /></div>}
                  <div className="col-12"><button className="btn btn-primary" disabled={savingProfile}>{savingProfile ? "Guardando..." : "Guardar información"}</button></div>
                </div>
              </form>
              <form className="seller-product-form" onSubmit={changePassword}>
                <h2>Cambiar contraseña</h2>
                <div className="row g-3">
                  <div className="col-12"><label>Contraseña actual</label><input className="form-control" name="currentPassword" type="password" autoComplete="current-password" required /></div>
                  <div className="col-12"><label>Nueva contraseña</label><input className="form-control" name="newPassword" type="password" autoComplete="new-password" minLength="6" required /></div>
                  <div className="col-12"><label>Confirmar nueva contraseña</label><input className="form-control" name="confirmPassword" type="password" autoComplete="new-password" minLength="6" required /></div>
                  <div className="col-12"><button className="btn btn-primary" disabled={savingPassword}>{savingPassword ? "Actualizando..." : "Cambiar contraseña"}</button></div>
                </div>
              </form>
            </div>
          </>}

          {(view === "orders" || view === "my-purchases") && <>
            <div className="dashboard-title"><div><span className="eyebrow">OPERACIÓN</span><h1>{view === "my-purchases" ? "Mis compras" : user.role === "seller" ? "Pedidos de mis productos" : user.role === "admin" ? "Pedidos" : "Mis pedidos"}</h1></div></div>
            <div className="admin-panel"><div className="table-responsive responsive-admin-table-wrapper"><table className="admin-table-react responsive-admin-table"><thead><tr><th>Pedido</th><th>{user.role === "admin" || view === "my-purchases" ? "Cliente / Tienda" : "Comprador"}</th><th>Fecha</th><th>Total</th><th>Estado</th></tr></thead><tbody>{data.orders.map(order => <tr key={order.id}><td data-label="Pedido"><strong>{order.id}</strong></td><td data-label={user.role === "admin" || view === "my-purchases" ? "Cliente / Tienda" : "Comprador"}>{order.customer}</td><td data-label="Fecha">{new Date(order.created_at).toLocaleDateString("es-CO")}</td><td data-label="Total">{money.format(order.total)}</td><td data-label="Estado"><select className="status-select" value={order.status} disabled={user.role === "customer" || view === "my-purchases"} onChange={e => updateStatus(order.id, e.target.value)}>{["Recibido", "En preparación", "En camino", "Entregado", "Cancelado"].map(status => <option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table>{data.orders.length === 0 && <div className="admin-empty">Aún no hay pedidos para mostrar.</div>}</div></div>
          </>}

          {view === "products" && ["admin", "seller"].includes(user.role) && <>
            <div className="dashboard-title"><div><span className="eyebrow">CATÁLOGO</span><h1>Productos</h1><p>Publica productos con foto, categoría, unidad, precio, existencias y etiqueta.</p></div><button className="btn btn-primary" onClick={() => { setEditingProduct(null); setProductFormOpen(!productFormOpen); }}>Nuevo producto</button></div>
            {productFormOpen && <form className="seller-product-form" onSubmit={saveProduct} key={editingProduct?.id || "new-product"}>
              <h2>{editingProduct ? "Editar producto" : "Nuevo producto"}</h2>
              <div className="row g-3">
                <div className="col-md-4"><label>Nombre del producto</label><input className="form-control" name="name" defaultValue={editingProduct?.name || ""} maxLength="160" required /></div>
                <div className="col-md-2"><label>Precio (COP)</label><input className="form-control" name="price" type="number" min="1" step="1" defaultValue={editingProduct?.price || ""} required /></div>
                <div className="col-md-3"><label>Unidad</label><input className="form-control" name="unit" placeholder="bolsa 1 kg, unidad..." defaultValue={editingProduct?.unit || ""} maxLength="80" required /></div>
                <div className="col-md-3"><label>Categoría</label><input className="form-control" name="category" list="product-categories" placeholder="Selecciona o escribe una categoría" defaultValue={editingProduct?.category || ""} maxLength="60" required /><datalist id="product-categories">{data.categories.map(category => <option key={category.id} value={category.name} />)}</datalist></div>
                {user.role === "admin" && <div className="col-md-4"><label>Productor / finca</label><input className="form-control" name="farmer" defaultValue={editingProduct?.farmer || ""} required /></div>}
                <div className="col-md-3"><label>Inventario disponible</label><input className="form-control" name="inventory" type="number" min="0" step="1" defaultValue={editingProduct?.inventory ?? 0} required /></div>
                <div className="col-md-3"><label>Etiqueta</label><input className="form-control" name="tag" placeholder="De temporada, cosecha fresca..." defaultValue={editingProduct?.tag || ""} maxLength="100" /></div>
                <div className="col-md-5"><label>Foto {editingProduct ? "(opcional para conservar la actual)" : ""}</label><input className="form-control" name="image" type="file" accept="image/jpeg,image/png,image/webp" required={!editingProduct} /></div>
                <div className="col-md-3 d-flex align-items-end gap-2"><button className="btn btn-primary">{editingProduct ? "Guardar cambios" : "Publicar producto"}</button><button className="btn btn-light" type="button" onClick={() => { setProductFormOpen(false); setEditingProduct(null); }}>Cancelar</button></div>
              </div>
            </form>}
            <div className="admin-panel"><div className="table-responsive products-table-responsive"><table className="admin-table-react products-table-react"><thead><tr><th>Foto / producto</th><th>Categoría</th><th>Productor</th><th>Precio / unidad</th><th>Inventario</th><th>Etiqueta</th><th>Acción</th></tr></thead><tbody>{ownedProducts.map(product => <tr key={product.id}><td data-label="Producto"><div className="admin-product-name"><img src={resolveAssetUrl(product.image)} alt="" onError={event => handleCatalogImageError(event,product.name)} /><strong>{product.name}</strong></div></td><td data-label="Categoría">{product.category}</td><td data-label="Productor">{product.farmer}</td><td data-label="Precio / unidad">{money.format(product.price)} / {product.unit}</td><td data-label="Inventario">{product.inventory}</td><td data-label="Etiqueta">{product.tag || "—"}</td><td data-label="Acciones"><button className="btn btn-sm btn-outline-success me-1" onClick={() => { setEditingProduct(product); setProductFormOpen(true); }} aria-label={`Editar ${product.name}`}><i className="bi bi-pencil"></i></button><button className="delete-product" onClick={() => deleteProduct(product.id)} aria-label={`Eliminar ${product.name}`}><i className="bi bi-trash3"></i></button></td></tr>)}</tbody></table>{ownedProducts.length === 0 && <div className="admin-empty">Todavía no tienes productos publicados.</div>}</div></div>
          </>}

          {view === "users" && user.role === "admin" && <>
            <div className="dashboard-title"><div><span className="eyebrow">COMUNIDAD</span><h1>Usuarios</h1></div></div>
            {editingUser && <form className="seller-product-form" onSubmit={saveUser} key={editingUser.id}>
              <h2>Editar usuario</h2>
              <div className="row g-3">
                <div className="col-md-6"><label>Nombre completo</label><input className="form-control" name="name" defaultValue={editingUser.name} maxLength="120" required /></div>
                <div className="col-md-6"><label>Correo electrónico</label><input className="form-control" name="email" type="email" defaultValue={editingUser.email} maxLength="180" required /></div>
                <div className="col-md-4"><label>Tipo de cuenta</label><select className="form-select" name="role" defaultValue={editingUser.role}><option value="customer">Comprador</option><option value="seller">Productor</option></select></div>
                <div className="col-md-5"><label>Finca o negocio</label><input className="form-control" name="farmName" defaultValue={editingUser.farmName || ""} maxLength="180" /></div>
                <div className="col-md-3 d-flex align-items-end gap-2"><button className="btn btn-primary" disabled={savingUser}>{savingUser ? "Guardando..." : "Guardar"}</button><button className="btn btn-light" type="button" onClick={() => setEditingUser(null)}>Cancelar</button></div>
              </div>
            </form>}
            <div className="admin-panel"><div className="table-responsive responsive-admin-table-wrapper"><table className="admin-table-react responsive-admin-table"><thead><tr><th>Nombre</th><th>Correo</th><th>Tipo</th><th>Finca</th><th>Acción</th></tr></thead><tbody>{data.users.map(account => <tr key={account.id}><td data-label="Nombre">{account.name}</td><td data-label="Correo">{account.email}</td><td data-label="Tipo">{account.role === "seller" ? "Productor" : "Comprador"}</td><td data-label="Finca">{account.farmName || "—"}</td><td data-label="Acciones"><button className="btn btn-sm btn-outline-success" onClick={() => setEditingUser(account)} aria-label={`Editar ${account.name}`}><i className="bi bi-pencil"></i></button></td></tr>)}</tbody></table></div></div>
          </>}

          {view === "news" && user.role === "admin" && <>
            <div className="dashboard-title"><div><span className="eyebrow">CONTENIDO EDITORIAL</span><h1>Noticias</h1><p>Programa vigencia de publicaciones y vincúlalas al inventario.</p></div><button className="btn btn-primary" onClick={() => { setEditingNews(null); setNewsFormOpen(!newsFormOpen); }}>Nueva noticia</button></div>
            {newsFormOpen && <form className="seller-product-form" onSubmit={saveNews} key={editingNews?.id || "new-news"}>
              <div className="row g-3">
                <div className="col-md-6"><label>Título</label><input className="form-control" name="title" defaultValue={editingNews?.title || ""} maxLength="180" required /></div>
                <div className="col-md-6"><label>Resumen</label><input className="form-control" name="summary" defaultValue={editingNews?.summary || ""} maxLength="320" required /></div>
                <div className="col-12"><label>Contenido</label><textarea className="form-control" name="content" rows="3" defaultValue={editingNews?.content || ""} required /></div>
                <div className="col-md-4"><label>Producto relacionado</label><select className="form-select" name="productId" defaultValue={editingNews?.productId || ""}><option value="">Sin producto</option>{data.products.map(product => <option key={product.id} value={product.id}>{product.name} ({product.inventory} disponibles)</option>)}</select></div>
                <div className="col-md-4"><label>Publicar desde</label><input className="form-control" name="startsAt" type="datetime-local" defaultValue={dateInput(editingNews?.startsAt)} /></div>
                <div className="col-md-4"><label>Publicar hasta (opcional)</label><input className="form-control" name="publishUntil" type="datetime-local" defaultValue={dateInput(editingNews?.publishUntil)} /></div>
                <div className="col-md-4"><label>Imagen {editingNews ? "(opcional para conservar la actual)" : ""}</label>{editingNews?.image && <img className="news-edit-preview" src={resolveAssetUrl(editingNews.image)} alt="Imagen actual de la noticia" onError={event => handleCatalogImageError(event,editingNews.productName || editingNews.title)} />}<input className="form-control" name="image" type="file" accept="image/jpeg,image/png,image/webp" required={!editingNews} /></div>
                <div className="col-md-5 d-flex flex-column justify-content-center"><label className="form-check"><input className="form-check-input" name="hideWhenOutOfStock" type="checkbox" value="true" defaultChecked={editingNews?.hideWhenOutOfStock ?? false} /> Ocultar cuando el producto relacionado se agote</label><label className="form-check"><input className="form-check-input" name="active" type="checkbox" value="true" defaultChecked={editingNews?.active ?? true} /> Publicación activa</label></div>
                <div className="col-md-3 d-flex align-items-end gap-2"><button className="btn btn-primary">{editingNews ? "Guardar cambios" : "Publicar noticia"}</button><button className="btn btn-light" type="button" onClick={() => { setNewsFormOpen(false); setEditingNews(null); }}>Cancelar</button></div>
              </div>
            </form>}
            <div className="admin-panel"><div className="table-responsive responsive-admin-table-wrapper"><table className="admin-table-react responsive-admin-table"><thead><tr><th>Noticia</th><th>Vigencia</th><th>Producto / stock</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{data.news.map(article => <tr key={article.id}><td data-label="Noticia"><strong>{article.title}</strong><small>{article.summary}</small></td><td data-label="Vigencia">{new Date(article.startsAt).toLocaleDateString("es-CO")} – {article.publishUntil ? new Date(article.publishUntil).toLocaleDateString("es-CO") : "Sin vencimiento"}</td><td data-label="Producto / stock">{article.productName || "—"}{article.hideWhenOutOfStock ? ` (${article.inventory} disponibles)` : ""}</td><td data-label="Estado">{article.active ? "Activa" : "Pausada"}</td><td data-label="Acciones"><button className="btn btn-sm btn-outline-success me-1" onClick={() => { setEditingNews(article); setNewsFormOpen(true); }} aria-label={`Editar ${article.title}`}><i className="bi bi-pencil"></i></button><button className="delete-product" onClick={() => deleteNews(article.id)} aria-label={`Eliminar ${article.title}`}><i className="bi bi-trash3"></i></button></td></tr>)}</tbody></table>{data.news.length === 0 && <div className="admin-empty">No hay noticias registradas.</div>}</div></div>
          </>}
        </>}
      </main>
    </div>
  </div>;
}

export default function App() {
  const [products,setProducts] = useState([]);
  const [categories,setCategories] = useState([]);
  const [news,setNews] = useState([]);
  const [loading,setLoading] = useState(true);
  const [sessionLoading,setSessionLoading] = useState(Boolean(localStorage.getItem("agrimarket_token")));
  const [category,setCategory] = useState("Todos");
  const [search,setSearch] = useState("");
  const [cart,setCart] = useState([]);
  const [cartOpen,setCartOpen] = useState(false);
  const [authOpen,setAuthOpen] = useState(false);
  const [dashboardOpen,setDashboardOpen] = useState(false);
  const [toast,setToast] = useState("");
  const [user,setUser] = useState(null);

  async function loadProducts() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== "Todos") params.set("category",category);
      if (search) params.set("search",search);
      const data = await api(`/products${params.toString() ? `?${params}` : ""}`);
      setProducts(data.products || []);
    } catch (error) { setToast(error.message); } finally { setLoading(false); }
  }

  useEffect(() => { loadProducts(); }, [category,search]);

  async function refreshStorefront() {
    await loadProducts();
    const [categoryData, newsData] = await Promise.all([api("/categories"),api("/news")]);
    setCategories(categoryData.categories || []);
    setNews(newsData.news || []);
  }

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!localStorage.getItem("agrimarket_token")) {
        setSessionLoading(false);
        return;
      }
      try {
        const data = await api("/auth/me");
        if (!active) return;
        setUser(data.user);
        localStorage.setItem("agrimarket_user", JSON.stringify(data.user));
      } catch {
        if (!active) return;
        localStorage.removeItem("agrimarket_token");
        localStorage.removeItem("agrimarket_user");
      } finally {
        if (active) setSessionLoading(false);
      }
    }
    restoreSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    api("/categories").then(data => setCategories(data.categories || [])).catch(error => setToast(error.message));
    api("/news").then(data => setNews(data.news || [])).catch(error => setToast(error.message));
  }, []);

  function notify(message) {
    setToast(message);
    window.clearTimeout(window.__agrimarketToast);
    window.__agrimarketToast = window.setTimeout(() => setToast(""),3000);
  }

  function addToCart(product) {
    if (Number(product.inventory) <= 0) { notify("Este producto no tiene existencias disponibles."); return; }
    setCart(items => {
      const existing = items.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= Number(product.inventory)) { notify("No hay más existencias disponibles."); return items; }
        return items.map(item => item.id === product.id ? {...item,quantity:item.quantity+1} : item);
      }
      return [...items,{...product,quantity:1}];
    });
    notify(`${product.name} se agregó a tu canasta.`);
  }

  function logout() {
    localStorage.removeItem("agrimarket_token");
    localStorage.removeItem("agrimarket_user");
    setUser(null); setDashboardOpen(false); notify("Tu sesión se cerró correctamente.");
  }

  function openAccount() {
    if (sessionLoading) return;
    if (user) setDashboardOpen(true); else setAuthOpen(true);
  }

  const cartCount = cart.reduce((sum,item) => sum + item.quantity,0);
  return <>
    <div className="topline"><div className="container d-flex justify-content-between align-items-center"><span><i className="bi bi-geo-alt me-1"></i>Sabana de Bogotá, Colombia</span><span className="d-none d-md-inline">Del productor a tu hogar, sin intermediarios <span className="topline-heart">♥</span></span><a href="#productores">Conoce a nuestros productores <i className="bi bi-arrow-up-right"></i></a></div></div>
    <nav className="navbar navbar-expand-lg bg-white sticky-top main-nav"><div className="container"><Brand /><button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-label="Abrir navegación"><span className="navbar-toggler-icon"></span></button><div className="collapse navbar-collapse" id="mainNav"><ul className="navbar-nav mx-auto align-items-lg-center"><li className="nav-item"><a className="nav-link" href="#tienda">Tienda</a></li><li className="nav-item"><a className="nav-link" href="#origen">Nuestro origen</a></li><li className="nav-item"><a className="nav-link" href="#productores">Productores</a></li></ul><div className="nav-actions d-flex align-items-center gap-2"><button className="btn btn-link search-toggle" onClick={() => document.getElementById("productSearch")?.focus()} aria-label="Buscar"><i className="bi bi-search"></i></button><button className="btn btn-link account-button" onClick={openAccount}><i className="bi bi-person"></i><span>{user?user.name.split(" ")[0]:"Ingresar"}</span></button><button className="btn cart-button" onClick={() => setCartOpen(true)}><i className="bi bi-basket2"></i><span>Mi canasta</span><b>{cartCount}</b></button></div></div></div></nav>

    <main>
      <section className="hero-wrap" id="origen"><div className="container"><div className="hero"><div className="hero-copy"><div className="eyebrow"><span></span>FRESCO, LOCAL Y CON PROPÓSITO</div><h1>De nuestra tierra,<br/><em>a tu mesa.</em></h1><p>Alimentos frescos de la Sabana de Bogotá, cultivados con dedicación y comprados directamente a quienes los producen.</p><div className="d-flex flex-wrap gap-3 align-items-center"><a className="btn btn-primary btn-lg" href="#tienda">Explorar productos <i className="bi bi-arrow-right ms-2"></i></a><span className="hero-note"><i className="bi bi-truck"></i> Entregas en Bogotá y Sabana</span></div><div className="hero-trust"><div className="trust-avatars"><span>👩🏽‍🌾</span><span>👨🏻‍🌾</span><span>👩🏼‍🌾</span></div><div><strong>Productores de nuestra región</strong><small>Una compra que transforma comunidades</small></div></div></div><div className="hero-art" aria-label="Canasta de productos frescos"><div className="hero-image"></div><div className="hero-sticker"><i className="bi bi-heart-fill"></i><span>100%<small>ORIGEN LOCAL</small></span></div><div className="hero-caption"><span className="caption-dot"></span> Cosechado esta semana <i className="bi bi-arrow-up-right"></i></div></div><div className="hero-deco deco-one"></div><div className="hero-deco deco-two"></div></div></div></section>
      <section className="benefits container"><div className="benefit"><span className="benefit-icon"><i className="bi bi-signpost-2"></i></span><div><strong>Sin intermediarios</strong><small>El valor llega a quien cultiva</small></div></div><div className="benefit"><span className="benefit-icon"><i className="bi bi-brightness-high"></i></span><div><strong>Frescura de temporada</strong><small>De la cosecha a tu hogar</small></div></div><div className="benefit"><span className="benefit-icon"><i className="bi bi-geo"></i></span><div><strong>Origen Sabana</strong><small>Conoce quién y dónde produce</small></div></div><div className="benefit"><span className="benefit-icon"><i className="bi bi-recycle"></i></span><div><strong>Consumo consciente</strong><small>Menos trayectos, más comunidad</small></div></div></section>

      <section className="section-space container" id="tienda"><div className="section-heading"><div><div className="eyebrow">LO BUENO DE NUESTRA TIERRA</div><h2>Fresco para <em>cada día</em></h2><p>Productos seleccionados de pequeños productores de la región.</p></div></div><div className="shop-tools"><div className="category-pills">{[{name:"Todos"},...categories].map(item=><button key={item.name} className={`category-pill ${category===item.name?"active":""}`} onClick={() => setCategory(item.name)}>{item.name==="Todos"?"Todo":item.name}</button>)}</div><label className="search-box"><i className="bi bi-search"></i><input id="productSearch" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="¿Qué se te antoja?" /><kbd>⌘ K</kbd></label></div>{loading?<div className="loading-state">Cargando productos...</div>:products.length===0?<div className="empty-state"><i className="bi bi-search"></i><h3>No hay productos disponibles</h3><p>Prueba otra categoría o vuelve más tarde.</p></div>:<div className="row g-4 product-grid">{products.map(product=><div className="col-6 col-lg-4 col-xl-3" key={product.id}><article className="product-card"><div className="product-image-wrap"><img className="product-image" src={resolveAssetUrl(product.image)} alt={product.name} loading="lazy" onError={event => handleCatalogImageError(event,product.name)}/><span className="product-tag">{product.tag||"Origen local"}</span></div><div className="product-body"><span className="product-category">{product.category}</span><h3 className="product-name">{product.name}</h3><p className="product-farmer"><i className="bi bi-geo-alt"></i> {product.farmer}</p><div className="product-bottom"><span className="product-price">{money.format(product.price)} <small>/ {product.unit}</small></span><button className="add-cart" disabled={Number(product.inventory)<=0} onClick={() => addToCart(product)} aria-label={`Agregar ${product.name} a la canasta`} title={Number(product.inventory)<=0?"Agotado":""}><i className={`bi ${Number(product.inventory)<=0?"bi-x-lg":"bi-plus-lg"}`}></i></button></div></div></article></div>)}</div>}</section>

      <section className="producer-band" id="productores"><div className="container"><div className="stories-heading"><div><div className="eyebrow">DE AQUÍ, DE CERCA</div><h2>Detrás de cada cosecha,<br/><em>una historia que florece.</em></h2></div><div className="stories-intro"><p>Conoce a las personas y huertas que cultivan frutas y verduras frescas en nuestra región.</p></div></div><div className="story-slide"><div className="story-photo"><img src="/assets/images/products/product-img-1.jpg" alt="Cosecha local"/><span className="story-photo-label"><i className="bi bi-geo-alt-fill"></i> Sabana de Bogotá</span></div><div className="story-copy"><span className="story-kicker"><i className="bi bi-sun"></i> CULTIVO DE TEMPORADA</span><h3>La tierra generosa<br/>de <em>El Arrayán.</em></h3><p>En esta finca familiar, la papa sabanera se cultiva con paciencia y se cosecha en su punto para llegar fresca a las cocinas de la región.</p><blockquote>“Cada cosecha lleva un pedacito de nuestra tierra y del trabajo de la familia.”<small>Finca El Arrayán · Productores locales</small></blockquote><a href="#tienda" className="story-link">Descubrir productos <i className="bi bi-arrow-right"></i></a></div></div></div></section>

      <section className="news-section container" id="noticias"><div className="news-heading"><div><div className="eyebrow">NOTICIAS DE LA COSECHA</div><h2>Lo que viene <em>del campo.</em></h2><p>Próximas cosechas, productos de temporada e historias de nuestra comunidad.</p></div></div>{news.length===0?<div className="news-disclaimer"><i className="bi bi-info-circle"></i> En este momento no hay noticias publicadas.</div>:<div className="row g-4 news-grid">{news.map(article=><div className="col-12 col-sm-6 col-lg-3" key={article.id}><article className="news-card"><div className="news-image"><img src={resolveAssetUrl(article.image)} alt={article.title} loading="lazy" onError={event => handleCatalogImageError(event,article.productName || article.title)}/></div><div className="news-body"><time>{new Intl.DateTimeFormat("es-CO",{dateStyle:"medium"}).format(new Date(article.startsAt))}</time><h3>{article.title}</h3><p>{article.summary}</p><p>{article.content}</p>{article.productName&&<a href="#tienda" className="text-link">Ver {article.productName} <i className="bi bi-arrow-right"></i></a>}</div></article></div>)}</div>}</section>
    </main>

    <footer className="site-footer"><div className="container footer-main"><div className="footer-about"><Brand light /><p>Una iniciativa para acercar la riqueza agrícola de la Sabana a tu mesa, de forma justa, fresca y cercana.</p></div><div><h3>Explora</h3><a href="#tienda">Nuestra tienda</a><a href="#origen">Cómo funciona</a><a href="#productores">Productores locales</a></div><div><h3>Estamos cerca</h3><span><i className="bi bi-geo-alt"></i> Sabana de Bogotá, Colombia</span><span><i className="bi bi-envelope"></i> hola@agrimarket.co</span></div></div><div className="footer-bottom"><div className="container d-flex justify-content-between"><span>© {new Date().getFullYear()} AGRIMARKET · Hecho con raíces en la Sabana.</span><span>Directo del campo a la mesa <i className="bi bi-heart-fill"></i></span></div></div></footer>

    <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onAuthenticated={account => { setUser(account); localStorage.setItem("agrimarket_user",JSON.stringify(account)); setDashboardOpen(true); }}/>
    <CartPanel open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} setCart={setCart} user={user} openAuth={() => setAuthOpen(true)} notify={notify} onPurchased={refreshStorefront}/>
    {dashboardOpen && user && <Dashboard user={user} onClose={() => setDashboardOpen(false)} onLogout={logout} notify={notify} onCatalogChanged={refreshStorefront} onUserUpdated={setUser}/>}
    {toast && <div className="toast-container position-fixed bottom-0 end-0 p-3"><div className="toast show"><div className="toast-body"><i className="bi bi-check-circle-fill me-2"></i>{toast}</div></div></div>}
  </>;
}
