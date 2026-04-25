import type { Request, Response, NextFunction } from "express";

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const sess = req.session as { userId?: number };
  if (!sess.userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}
