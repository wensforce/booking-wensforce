import api from "./axios";

/**
 * GET /security-guards/admin — every security guard for an admin.
 *
 * @param {{ q?: string, city?: string, sub_category?: string, page?: number }} [params]
 */
export async function getAdminSecurityGuards({
  q,
  city,
  sub_category,
  page = 1,
} = {}) {
  const response = await api.get("/security-guards/admin", {
    params: {
      page,
      ...(q ? { q } : {}),
      ...(city ? { city } : {}),
      ...(sub_category ? { sub_category } : {}),
    },
  });
  const data = response.data ?? {};
  const items = Array.isArray(data.security_guards) ? data.security_guards : [];
  return {
    items,
    page: Number(data.page) || page,
    pageSize: Number(data.pageSize) || 20,
    total: Number(data.total) || items.length,
    pageCount: Math.max(1, Number(data.pageCount) || 1),
  };
}
