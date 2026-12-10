import { useEffect, useState } from "react";
import { api, resolveAssetUrl } from "../services/api.js";
import Brand from "./Brand.jsx";
import { handleCatalogImageError, money } from "../utils/catalog.js";

export default function Dashboard({ user, onClose, onLogout, notify, onCatalogChanged, onUserUpdated }) {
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
