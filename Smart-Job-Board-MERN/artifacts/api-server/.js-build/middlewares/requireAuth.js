export function requireAuth(req, res, next) {
    const sess = req.session;
    if (!sess.userId) {
        res.status(401).json({ error: "Not authenticated" });
        return;
    }
    next();
}
