import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { useSelector } from "react-redux";
import { getAdminBodyguardFilters, getAdminBodyguards } from "../../api/bodyguard.api";
import { getAdminCarFilters, getAdminCars, getDummyCars } from "../../api/car.api";
import { getAllGuestBodyguards } from "../../api/guest.api";
import { getAdminSecurityGuards } from "../../api/securityguard.api";
import {
  EMPTY_ADMIN_FILTERS,
  isAdminFiltersActive,
} from "./AdminFilters";
import AdminEntityListingLayout from "./AdminEntityListingLayout";
import { PRODUCT_SLUG_TO_TYPE_PATH } from "../home/homeServices";
import RoleLookupError from "../auth/RoleLookupError";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import { useIsAdmin } from "../../hooks/useIsAdmin";
import { getApiErrorMessage } from "../../lib/apiError";
import { adminEntityTypeFromProductSlug } from "../../lib/productEntityType";
import { useIsWideAppLayout } from "../../lib/useIsWideAppLayout";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
  selectRoleError,
  selectRoleResolved,
} from "../../app/store/slices/auth.slice";

const PAGE_SIZE = 20;
const ADMIN_PROFILE_PATH = "/(main)/(tabs)/(home)/bodyguard/admin-bodyguard";
const ADMIN_CAR_PATH = "/(main)/(tabs)/(home)/car/admin-car";
const CAR_VIEW_PATH = "/(main)/(tabs)/(home)/car/car.view";

/** @type {Record<string, string>} */
const PRODUCT_NOUN = {
  bodyguard: "bodyguards",
  "car-booking": "cars",
  "security-guard": "guards",
  "gourmet-chef": "chefs",
};

/**
 * @typedef {object} AdminListingProduct
 * @property {string} slug
 * @property {string} [id]
 * @property {string} [name]
 */

/**
 * @param {unknown} value
 * @returns {string|null}
 */
function cityFromGuestRow(value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!Array.isArray(value)) return null;

  for (const item of value) {
    if (typeof item === "string" && item.trim()) return item.trim();
    if (item && typeof item === "object") {
      const city = item.city ?? item.name ?? item.label;
      if (typeof city === "string" && city.trim()) return city.trim();
    }
  }

  return null;
}

/**
 * @param {unknown} row
 * @returns {object}
 */
function mapListingRow(row) {
  const rawName = typeof row?.name === "string" ? row.name.trim() : "";
  const rawCode = typeof row?.codename === "string" ? row.codename.trim() : "";
  const name = rawName || rawCode || "Listing";
  return {
    ...row,
    name,
    codename: rawCode || name,
    photo_url: row?.photo_url ?? null,
  };
}

/**
 * @param {{ q?: string, page: number, city?: string, type?: string, category?: string, sub_category?: string }} query
 */
async function loadDummyListing(query) {
  const data = await getAllGuestBodyguards({
    ...(query.type ? { type: query.type } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(query.sub_category ? { sub_category: query.sub_category } : {}),
  });
  const rows = Array.isArray(data?.profiles) ? data.profiles : [];
  const needle = typeof query.q === "string" ? query.q.trim().toLowerCase() : "";
  const cityNeedle =
    typeof query.city === "string" ? query.city.trim().toLowerCase() : "";

  const matched = rows.filter((row) => {
    if (needle) {
      const name = typeof row?.name === "string" ? row.name.toLowerCase() : "";
      const codename =
        typeof row?.codename === "string" ? row.codename.toLowerCase() : "";
      const id = typeof row?.id === "string" ? row.id.toLowerCase() : "";
      if (
        !name.includes(needle) &&
        !codename.includes(needle) &&
        !id.includes(needle)
      ) {
        return false;
      }
    }
    if (cityNeedle) {
      const city = cityFromGuestRow(row?.preferred_job_locations ?? row?.location);
      if (!city || city.toLowerCase() !== cityNeedle) return false;
    }
    return true;
  });

  const total = matched.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE) || 1);
  const page = Math.min(Math.max(1, query.page), pageCount);
  const start = (page - 1) * PAGE_SIZE;

  return {
    items: matched.slice(start, start + PAGE_SIZE).map(mapListingRow),
    total,
    page,
    pageCount,
  };
}

/** @type {Record<string, (query: object) => Promise<{ items: object[], total: number, page: number, pageCount: number }>>} */
const ADMIN_LIST_LOADERS = {
  bodyguard: async (query) => {
    const data = await getAdminBodyguards(query);
    return { ...data, items: data.bodyguards };
  },
  car: getAdminCars,
  security_guard: getAdminSecurityGuards,
};

/**
 * @param {string} entityType
 * @param {{ q?: string, page: number, city?: string, type?: string, category?: string, sub_category?: string, vendor_name?: string }} query
 * @param {"dummy"|"real"} catalog
 */
async function loadProductListing(entityType, query, catalog) {
  if (catalog === "dummy" && entityType === "car") {
    const data = await getDummyCars({
      page: query.page,
      ...(query.q ? { q: query.q } : {}),
      ...(query.city ? { city: query.city } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.sub_category ? { sub_category: query.sub_category } : {}),
      ...(query.vendor_name ? { vendor_name: query.vendor_name } : {}),
    });
    const rows = Array.isArray(data?.items) ? data.items : [];
    return {
      items: rows.map(mapListingRow),
      total: Number(data?.total) || 0,
      page: Math.max(1, Number(data?.page) || query.page),
      pageCount: Math.max(1, Number(data?.pageCount) || 1),
    };
  }

  if (catalog === "dummy") {
    return loadDummyListing(query);
  }

  const load = ADMIN_LIST_LOADERS[entityType];
  if (!load) {
    return { items: [], total: 0, page: 1, pageCount: 1 };
  }

  const data = await load({
    page: query.page,
    ...(query.q ? { q: query.q } : {}),
    ...(query.city ? { city: query.city } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(query.sub_category ? { sub_category: query.sub_category } : {}),
    ...(query.vendor_name ? { vendor_name: query.vendor_name } : {}),
  });
  const rows = Array.isArray(data?.items) ? data.items : [];
  return {
    items: rows.map(mapListingRow),
    total: Number(data?.total) || 0,
    page: Math.max(1, Number(data?.page) || query.page),
    pageCount: Math.max(1, Number(data?.pageCount) || 1),
  };
}

/**
 * Shared admin directory. `entity_type` picks which entity API to call.
 *
 * @param {object} props
 * @param {AdminListingProduct} props.product
 * @param {"bodyguard"|"security_guard"|"car"|string|null} [props.entity_type]
 * @param {"dummy"|"real"} [props.catalog="real"]
 * @returns {import("react").ReactElement}
 */
export default function AdminListingPage({
  product,
  entity_type = null,
  catalog = "real",
}) {
  const router = useRouter();
  const isWideLayout = useIsWideAppLayout();
  const isAdmin = useIsAdmin();
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const roleResolved = useSelector(selectRoleResolved);
  const roleError = useSelector(selectRoleError);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [draftFilters, setDraftFilters] = useState(EMPTY_ADMIN_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_ADMIN_FILTERS);
  const [filterOptions, setFilterOptions] = useState({
    cities: [],
    types: [],
    categories: [],
    sub_categories: [],
    vendors: [],
  });
  const [filterOptionsLoading, setFilterOptionsLoading] = useState(false);
  const [filterOptionsError, setFilterOptionsError] = useState(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const slug = product?.slug ?? "";
  const entityType =
    (typeof entity_type === "string" && entity_type.trim()) ||
    adminEntityTypeFromProductSlug(slug) ||
    "";
  const isDummyCatalog = catalog === "dummy";
  const title = isDummyCatalog
    ? `${product?.name?.trim() || "Product"} · Dummy`
    : product?.name?.trim() || "Product";
  const noun = isDummyCatalog
    ? `dummy ${PRODUCT_NOUN[slug] || "listings"}`
    : PRODUCT_NOUN[slug] || "listings";
  const clientPath = PRODUCT_SLUG_TO_TYPE_PATH[slug];
  const isCar = entityType === "car";
  const filtersEnabled = isCar || isDummyCatalog || slug === "bodyguard";

  const productKey = useMemo(
    () => `${slug}:${entityType}:${product?.id ?? ""}:${catalog}`,
    [catalog, entityType, product?.id, slug],
  );

  const openClientFlow = useCallback(() => {
    if (clientPath) {
      router.replace({
        pathname: clientPath,
        params: product?.id ? { productId: product.id } : {},
      });
      return;
    }
    router.replace("/(main)/(tabs)/home");
  }, [clientPath, product?.id, router]);

  useEffect(() => {
    if (!sessionReady) return;
    if (roleError) return;
    if (!loggedIn || (roleResolved && !isAdmin)) {
      openClientFlow();
    }
  }, [isAdmin, loggedIn, openClientFlow, roleError, roleResolved, sessionReady]);

  useEffect(() => {
    setQuery("");
    setAppliedQuery("");
    setDraftFilters(EMPTY_ADMIN_FILTERS);
    setAppliedFilters(EMPTY_ADMIN_FILTERS);
    setPage(1);
  }, [productKey]);

  const loadFilterOptions = useCallback(async () => {
    if (!filtersEnabled || !sessionReady || !loggedIn || !roleResolved || !isAdmin) {
      return;
    }
    setFilterOptionsLoading(true);
    setFilterOptionsError(null);
    try {
      const options = isCar
        ? await getAdminCarFilters({
            catalog: isDummyCatalog ? "dummy" : "real",
          })
        : await getAdminBodyguardFilters({
            catalog: isDummyCatalog ? "guest" : "real",
          });
      setFilterOptions(options);
    } catch (error) {
      setFilterOptionsError(
        getApiErrorMessage(error, "Could not load filter options."),
      );
    } finally {
      setFilterOptionsLoading(false);
    }
  }, [
    filtersEnabled,
    isAdmin,
    isCar,
    isDummyCatalog,
    loggedIn,
    roleResolved,
    sessionReady,
  ]);

  useEffect(() => {
    void loadFilterOptions();
  }, [loadFilterOptions]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedQuery(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const loadItems = useCallback(async () => {
    if (!sessionReady || !loggedIn || !roleResolved || !isAdmin) {
      return;
    }

    if (!slug) {
      setItems([]);
      setTotal(0);
      setPageCount(1);
      setLoadError("Missing product.");
      setIsLoading(false);
      return;
    }

    if (!isDummyCatalog && !entityType) {
      setItems([]);
      setTotal(0);
      setPageCount(1);
      setLoadError("This product has no admin directory.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await loadProductListing(
        entityType,
        {
          page,
          ...(appliedQuery ? { q: appliedQuery } : {}),
          ...(appliedFilters.city ? { city: appliedFilters.city } : {}),
          ...(appliedFilters.type ? { type: appliedFilters.type } : {}),
          ...(appliedFilters.category ? { category: appliedFilters.category } : {}),
          ...(appliedFilters.subCategory
            ? { sub_category: appliedFilters.subCategory }
            : {}),
          ...(appliedFilters.vendor ? { vendor_name: appliedFilters.vendor } : {}),
        },
        catalog,
      );
      setItems(data.items);
      setTotal(data.total);
      setPageCount(data.pageCount);
      if (data.page !== page) setPage(data.page);
    } catch (error) {
      setItems([]);
      setTotal(0);
      setPageCount(1);
      setLoadError(getApiErrorMessage(error, `Could not load ${noun}.`));
    } finally {
      setIsLoading(false);
    }
  }, [
    appliedFilters.category,
    appliedFilters.city,
    appliedFilters.subCategory,
    appliedFilters.type,
    appliedFilters.vendor,
    appliedQuery,
    catalog,
    entityType,
    isAdmin,
    isDummyCatalog,
    loggedIn,
    noun,
    page,
    product?.id,
    roleResolved,
    sessionReady,
    slug,
  ]);

  useFocusEffect(
    useCallback(() => {
      void loadItems();
    }, [loadItems]),
  );

  const openItem = useCallback(
    (item) => {
      if (!item?.id) return;
      if (isCar) {
        const category = typeof item.category === "string" ? item.category.trim() : "";
        const subCategory =
          typeof item.sub_category === "string" ? item.sub_category.trim() : "";
        if (!category || !subCategory) return;
        router.push({
          pathname: CAR_VIEW_PATH,
          params: {
            carId: String(item.id),
            category,
            sub_category: subCategory,
            ...(product?.id ? { productId: product.id } : {}),
            ...(slug ? { productSlug: slug } : {}),
            ...(product?.name ? { productName: product.name } : {}),
            catalog: isDummyCatalog ? "dummy" : "real",
          },
        });
        return;
      }
      if (!isDummyCatalog && slug !== "bodyguard") return;
      router.push({
        pathname: ADMIN_PROFILE_PATH,
        params: {
          bodyguardId: item.id,
          catalog: isDummyCatalog ? "dummy" : "real",
          ...(product?.id ? { productId: product.id } : {}),
          ...(slug ? { productSlug: slug } : {}),
          ...(product?.name ? { productName: product.name } : {}),
        },
      });
    },
    [isCar, isDummyCatalog, product?.id, product?.name, router, slug],
  );

  const openCarEditor = useCallback(
    (extra) => {
      router.push({
        pathname: ADMIN_CAR_PATH,
        params: {
          catalog: isDummyCatalog ? "dummy" : "real",
          ...(product?.id ? { productId: product.id } : {}),
          ...(slug ? { productSlug: slug } : {}),
          ...(product?.name ? { productName: product.name } : {}),
          ...extra,
        },
      });
    },
    [isDummyCatalog, product?.id, product?.name, router, slug],
  );

  if (roleError) {
    return <RoleLookupError />;
  }

  if (!sessionReady || (loggedIn && !roleResolved) || !isAdmin) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <BubbleBufferLoader />
      </View>
    );
  }

  return (
    <View className="min-h-0 flex-1 bg-white">
      <AdminEntityListingLayout
        compact={!isWideLayout}
        title={title}
        noun={noun}
        isLoading={isLoading}
        loadError={loadError}
        onRetry={() => void loadItems()}
        query={query}
        onQueryChange={setQuery}
        onSubmitSearch={() => {
          setAppliedQuery(query.trim());
          setPage(1);
        }}
        filtersEnabled={filtersEnabled}
        draftFilters={draftFilters}
        onDraftFiltersChange={setDraftFilters}
        onApplyFilters={() => {
          setAppliedFilters(draftFilters);
          setAppliedQuery(query.trim());
          setPage(1);
        }}
        filterOptions={filterOptions}
        filterOptionsLoading={filterOptionsLoading}
        filterOptionsError={filterOptionsError}
        showType={!isCar}
        entityType={entityType || "bodyguard"}
        catalog={isDummyCatalog ? "dummy" : "real"}
        onRetryFilterOptions={() => void loadFilterOptions()}
        items={items}
        hasQuery={Boolean(appliedQuery) || isAdminFiltersActive(appliedFilters)}
        onSelect={openItem}
        onEditItem={isCar ? (item) => openCarEditor({ carId: String(item.id) }) : undefined}
        page={page}
        pageCount={pageCount}
        total={total}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        onAddCar={isCar ? () => openCarEditor({ create: "1" }) : undefined}
        onAddProfile={
          isCar
            ? undefined
            : () => {
                router.push({
                  pathname: ADMIN_PROFILE_PATH,
                  params: {
                    create: "1",
                    catalog: isDummyCatalog ? "dummy" : "real",
                    ...(product?.id ? { productId: product.id } : {}),
                    ...(slug ? { productSlug: slug } : {}),
                    ...(product?.name ? { productName: product.name } : {}),
                  },
                });
              }
        }
        onBack={() => {
          if (router.canGoBack()) {
            router.back();
            return;
          }
          router.replace("/(main)/(tabs)/home");
        }}
      />
    </View>
  );
}
