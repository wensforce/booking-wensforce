import { SecurityGuardDAO } from "../../../dao/SecurityGuardDAO.js";

const securityGuardDao = new SecurityGuardDAO();

/**
 * @param {unknown} value
 * @returns {number}
 */
function readPage(value) {
  const page = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

/**
 * Admin directory. Every security guard. 20 per page.
 *
 * @param {{ q?: string, name?: string, id?: string, city?: string, sub_category?: string, page?: unknown }} filters
 */
export async function listAdminSecurityGuards(filters = {}) {
  const pageSize = 20;
  const requestedPage = readPage(filters.page);
  const search = {
    q: filters.q,
    name: filters.name,
    id: filters.id,
    city: filters.city,
    sub_category: filters.sub_category,
    page: requestedPage,
    pageSize,
  };
  const { rows, total } = await securityGuardDao.listForAdmin(search);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const security_guards =
    page === requestedPage
      ? rows
      : (await securityGuardDao.listForAdmin({ ...search, page })).rows;

  return { security_guards, page, pageSize, total, pageCount };
}
