import type { RequestHandler } from "express";

/** The project that owns the key. `hiddenTypes` is null when the app hides every type. */
export type ProjectAccess = { id: number; hiddenTypes: string[] | null };

/** Returns the project that owns the key, or undefined if the key is not valid. */
export type FindProject = (key: string) => Promise<ProjectAccess | number | undefined>;

/** Lets a request in only with a valid key: "Authorization: Bearer parda_...". */
export function requireKey(findProject: FindProject): RequestHandler {
  return async (req, res, next) => {
    const key = /^Bearer +(\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    let found: ProjectAccess | number | undefined;
    try {
      found = key ? await findProject(key) : undefined;
    } catch {
      // Fail closed: if we can't check the key, nobody gets in.
      res.status(503).json({ error: "key_check_failed" });
      return;
    }

    if (found === undefined) {
      res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "invalid_api_key" });
      return;
    }
    const project = typeof found === "number" ? { id: found, hiddenTypes: null } : found;
    res.locals.projectId = project.id;
    res.locals.hiddenTypes = project.hiddenTypes;
    next();
  };
}
