import { useEffect, useState } from "react";
import { api, resolveAssetUrl } from "./services/api.js";
import AuthModal from "./components/AuthModal.jsx";
import Brand from "./components/Brand.jsx";
import CartPanel from "./components/CartPanel.jsx";
import Dashboard from "./components/Dashboard.jsx";
import { handleCatalogImageError, money } from "./utils/catalog.js";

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
