import jwt from "jsonwebtoken";

export function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Debes iniciar sesión." });
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "La sesión no es válida o expiró." });
  }

  req.app.locals.pool.execute(
    "SELECT id,name,email,role,farm_name FROM users WHERE id = ?",
    [claims.id]
  ).then(([rows]) => {
    if (!rows.length) return res.status(401).json({ message: "La cuenta asociada a esta sesión ya no existe." });
    const user = rows[0];
    req.user = { id: user.id, name: user.name, email: user.email, role: user.role, farmName: user.farm_name || "" };
    next();
  }).catch(next);
}

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "No tienes permiso para realizar esta acción." });
    }
    next();
  };
}
