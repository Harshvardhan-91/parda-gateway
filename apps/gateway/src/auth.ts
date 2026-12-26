import type { RequestHandler } from "express";

/** Returns the project that owns the key, or undefined if the key is not valid. */
export type FindProject = (key: string) => Promise<number | undefined>;

/** Lets a request in only with a valid key: "Authorization: Bearer parda_...". */
export function requireKey(findProject: FindProject): RequestHandler {
  return async (req, res, next) => {
    const key = /^Bearer +(\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    let projectId: number | undefined;
    try {
      projectId = key ? await findProject(key) : undefined;
    } catch {
      // Fail closed: if we can't check the key, nobody gets in.
      res.status(503).json({ error: "key_check_failed" });
      return;
    }

    if (projectId === undefined) {
      res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "invalid_api_key" });
      return;
    }
    res.locals.projectId = projectId;
    next();
  };
}
