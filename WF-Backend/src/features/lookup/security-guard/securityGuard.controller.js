import * as securityGuardService from "./securityGuard.service.js";

/**
 * @param {unknown} value
 * @returns {string}
 */
function readQuery(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * GET /security-guards/admin
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function listAdminSecurityGuards(req, res) {
  const data = await securityGuardService.listAdminSecurityGuards({
    q: readQuery(req.query.q),
    name: readQuery(req.query.name),
    id: readQuery(req.query.id),
    city: readQuery(req.query.city),
    sub_category: readQuery(req.query.sub_category),
    page: readQuery(req.query.page),
  });
  return res.json(data);
}
