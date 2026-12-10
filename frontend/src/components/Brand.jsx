export default function Brand({ light = false }) {
  return <a className={`navbar-brand brand ${light ? "brand-light" : ""}`} href="#">
    <span className="brand-mark"><i className="bi bi-flower1"></i></span>
    <span>AGRI<span>MARKET</span><small>CAMPO · SABANA · MESA</small></span>
  </a>;
}
