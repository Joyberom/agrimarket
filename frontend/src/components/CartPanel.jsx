import { api, resolveAssetUrl } from "../services/api.js";
import { handleCatalogImageError, money } from "../utils/catalog.js";

export default function CartPanel({ open, onClose, cart, setCart, user, openAuth, notify, onPurchased }) {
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
