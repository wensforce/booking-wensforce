import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useNavigation } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchCatalog,
  resetCatalog,
} from "../../app/store/slices/catalog.slice";
import {
  createCatalogEntry,
  deleteCatalogEntry,
  updateCatalogEntry,
} from "../../api/product.api";
import { getApiErrorMessage } from "../../lib/apiError";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import { useIsAdmin } from "../../hooks/useIsAdmin";
import { useResolvedCatalogAssets } from "../../hooks/useResolvedImageSources";
import { useSubCategory } from "../../hooks/useSubCategory";
import { useIsWideAppLayout } from "../../lib/useIsWideAppLayout";
import { s3Key } from "../../lib/s3Key";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import CatalogDeleteDialog from "./CatalogDeleteDialog";
import CatalogEntryForm from "./CatalogEntryForm";
import CatalogMediaForm from "./CatalogMediaForm";
import ComingSoon from "./ComingSoon";

const NAVY = "#1B3A6B";
const PRIMARY = "#F5B400";
const IDLE_BORDER = "rgba(27, 58, 107, 0.12)";
const TITLE_FONT_MAX = 14;
const TITLE_FONT_MIN = 8;
const TITLE_LINE = 18;
const TITLE_GAP = 4;
const TILE_PAD_X = 8;
const TILE_PAD_BOTTOM = 8;

/**
 * Shrinks the label until the full title fits on one line inside the tile.
 *
 * @param {object} props
 * @param {string} props.text
 * @param {string} props.color
 * @param {number} props.maxWidth
 * @returns {import("react").ReactElement}
 */
function FittedTitle({ text, color, maxWidth }) {
  const [fontSize, setFontSize] = useState(TITLE_FONT_MAX);
  const boxWidth = useRef(maxWidth);

  useEffect(() => {
    setFontSize(TITLE_FONT_MAX);
  }, [text, maxWidth]);

  return (
    <View
      onLayout={(event) => {
        boxWidth.current = event.nativeEvent.layout.width;
      }}
      style={{
        width: "100%",
        height: TITLE_LINE,
        marginTop: TITLE_GAP,
        overflow: "hidden",
      }}
    >
      <Text
        onTextLayout={(event) => {
          const limit = boxWidth.current || maxWidth;
          const lines = event.nativeEvent.lines ?? [];
          const overflows =
            lines.length > 1 ||
            lines.some((line) => line.width > limit + 0.5);
          if (overflows && fontSize > TITLE_FONT_MIN) {
            setFontSize((current) => Math.max(TITLE_FONT_MIN, current - 1));
          }
        }}
        style={{
          width: "100%",
          color,
          fontSize,
          lineHeight: TITLE_LINE,
          fontWeight: "600",
          textAlign: "center",
        }}
      >
        {text}
      </Text>
    </View>
  );
}

/**
 * @param {object} props
 * @param {boolean} props.visible
 * @param {string} [props.categoryId]
 * @param {string} props.title
 * @param {(item: { key: string; title: string }) => void} props.onSelect
 * @param {() => void} props.onClose
 * @returns {import("react").ReactElement}
 */
export default function SubCategoryPopup({
  visible,
  categoryId,
  title,
  onSelect,
  onClose,
}) {
  const dispatch = useDispatch();
  const isAdmin = useIsAdmin();
  const { subCategories, isLoading, error, hasLoaded } = useSubCategory(
    visible ? categoryId : undefined,
  );
  const categorySlug = useSelector((state) => {
    const row = state?.catalog?.byId?.[categoryId];
    return typeof row?.slug === "string" ? row.slug : "";
  });
  const [adding, setAdding] = useState(false);
  const [dismissedEmptyForm, setDismissedEmptyForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);

  const items = useMemo(
    () =>
      subCategories
        .filter((row) => isAdmin || row.is_active !== false)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((row) => {
          const key = row.slug ?? row.id ?? "";
          const rawIcon =
            typeof row.icon === "string" ? row.icon.trim() : "";
          const iconIsS3Key = rawIcon.includes("/");

          return {
            id: row.id,
            key,
            title: row.name ?? "Option",
            ionicon: iconIsS3Key ? undefined : rawIcon || undefined,
            iconKey: iconIsS3Key ? s3Key(rawIcon) : undefined,
            imageKey: s3Key(row.image_key) ?? "",
            imageWideKey: s3Key(row.image_wide_key) ?? "",
            isActive: row.is_active !== false,
          };
        }),
    [isAdmin, subCategories],
  );

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isWideLayout = useIsWideAppLayout();
  const photoAssetItems = useMemo(
    () =>
      items.map((item) => ({
        key: item.key,
        iconKey: item.iconKey,
      })),
    [items],
  );
  const { iconSources: itemIcons } = useResolvedCatalogAssets(photoAssetItems);
  const navigation = useNavigation();
  const onCloseRef = useRef(onClose);
  const skipHistoryBackRef = useRef(false);
  onCloseRef.current = onClose;

  const iconMetrics = useMemo(() => {
    if (isWideLayout) return { ionicon: 48 };
    if (windowWidth >= 640) return { ionicon: 44 };
    return { ionicon: 40 };
  }, [isWideLayout, windowWidth]);

  const [selectedKey, setSelectedKey] = useState("");
  const [pressedKey, setPressedKey] = useState("");
  const selectTimeoutRef = useRef(/** @type {ReturnType<typeof setTimeout>|null} */ (null));

  useEffect(() => {
    if (!visible) {
      setAdding(false);
      setDismissedEmptyForm(false);
      setEditingItem(null);
      setPendingDelete(null);
      setDeleteError("");
      return undefined;
    }

    setSelectedKey("");
    setPressedKey("");

    return () => {
      if (selectTimeoutRef.current) {
        clearTimeout(selectTimeoutRef.current);
        selectTimeoutRef.current = null;
      }
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      return undefined;
    }

    const closePopup = () => {
      onCloseRef.current?.();
    };

    const backSubscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        closePopup();
        return true;
      },
    );

    const removeBeforeRemove = navigation.addListener("beforeRemove", (event) => {
      const actionType = event.data?.action?.type;
      if (
        actionType !== "GO_BACK" &&
        actionType !== "POP" &&
        actionType !== "POP_TO_TOP"
      ) {
        return;
      }

      event.preventDefault();
      closePopup();
    });

    let removePopState = () => {};
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const marker = { wfSubCategoryPopup: true };
      window.history.pushState(marker, "");
      let closedFromBrowserBack = false;
      const onPopState = () => {
        closedFromBrowserBack = true;
        closePopup();
      };
      window.addEventListener("popstate", onPopState);
      removePopState = () => {
        window.removeEventListener("popstate", onPopState);
        if (
          !closedFromBrowserBack &&
          !skipHistoryBackRef.current &&
          window.history.state?.wfSubCategoryPopup
        ) {
          window.history.back();
        }
        skipHistoryBackRef.current = false;
      };
    }

    return () => {
      backSubscription.remove();
      removeBeforeRemove();
      removePopState();
    };
  }, [visible, navigation]);

  const emptyForAdmin =
    isAdmin && hasLoaded && !isLoading && !error && items.length === 0;
  const showForm = isAdmin && (adding || (emptyForAdmin && !dismissedEmptyForm));

  const handleCreateSubCategory = async (entry) => {
    if (!categoryId) return null;
    return createCatalogEntry({
      type: "sub_category",
      parent_id: categoryId,
      ...entry,
    });
  };

  const finishCreateSubCategory = async () => {
    dispatch(resetCatalog());
    await dispatch(fetchCatalog());
    setAdding(false);
    setDismissedEmptyForm(false);
  };

  const reloadCatalog = async () => {
    dispatch(resetCatalog());
    await dispatch(fetchCatalog());
  };

  const handleEditSubCategory = async (entry) => {
    if (!editingItem?.id) return;
    await updateCatalogEntry(editingItem.id, entry);
    await reloadCatalog();
    setEditingItem(null);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete?.id || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await deleteCatalogEntry(pendingDelete.id);
      await reloadCatalog();
      setPendingDelete(null);
    } catch (deleteFailure) {
      setDeleteError(
        getApiErrorMessage(
          deleteFailure,
          "Profiles still use this category. Edit or delete those profiles first.",
        ),
      );
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View
        className="flex-1"
        style={Platform.OS === "web" ? { minHeight: "100%" } : undefined}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close sub-category popup"
          onPress={onClose}
          className="absolute inset-0 bg-black/45"
        />
        <KeyboardAwareScrollView className="flex-1" contentContainerClassName="grow items-center justify-center px-4">
        <View
          className="w-full max-w-[440px] rounded-3xl bg-white p-5"
          style={
            Platform.OS === "web"
              ? { boxShadow: "0 16px 40px rgba(0,0,0,0.18)" }
              : {
                shadowColor: "#000",
                shadowOpacity: 0.18,
                shadowRadius: 24,
                elevation: 8,
              }
          }
        >
          <View className="mb-3 flex-row items-center justify-end">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              className="h-8 w-8 items-center justify-center rounded-full active:opacity-70"
            >
              <Ionicons name="close" size={22} color={NAVY} />
            </Pressable>
          </View>

          <Text
            className="mb-5 font-bold"
            style={{ color: NAVY, fontSize: 26, lineHeight: 32 }}
          >
            {title}
          </Text>

          {editingItem ? (
            <CatalogMediaForm
              key={editingItem.id}
              title={`Edit ${editingItem.title}`}
              entryId={editingItem.id}
              imageKey={editingItem.imageKey}
              imageWideKey={editingItem.imageWideKey}
              iconKey={editingItem.iconKey || ""}
              allowPhotos={false}
              allowIcon
              isActive={editingItem.isActive !== false}
              onSubmit={handleEditSubCategory}
              onCancel={() => setEditingItem(null)}
            />
          ) : pendingDelete ? (
            <CatalogDeleteDialog
              name={pendingDelete.title}
              error={deleteError}
              busy={deleteBusy}
              onCancel={() => {
                if (!deleteBusy) setPendingDelete(null);
              }}
              onConfirm={() => void handleConfirmDelete()}
            />
          ) : null}

          {isAdmin && categoryId && !showForm && !editingItem && !pendingDelete ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add sub-category"
              onPress={() => setAdding(true)}
              className="mb-4 flex-row items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-300 px-4 py-3 active:opacity-80"
            >
              <Ionicons name="add" size={18} color={NAVY} />
              <Text className="text-sm font-semibold" style={{ color: NAVY }}>
                Add sub-category
              </Text>
            </Pressable>
          ) : null}

          {showForm ? (
            <CatalogEntryForm
              title="Add sub-category"
              submitLabel="Add sub-category"
              slugPrefix={categorySlug}
              defaultSortOrder={items.length}
              onSubmit={handleCreateSubCategory}
              onFinished={finishCreateSubCategory}
              allowPhotos={false}
              allowIcon
              onCancel={() => {
                setAdding(false);
                if (items.length === 0) setDismissedEmptyForm(true);
              }}
            />
          ) : null}

          {isLoading ? (
            <View className="items-center py-10">
              <BubbleBufferLoader />
            </View>
          ) : error ? (
            <Text className="py-6 text-center text-sm text-neutral-600">
              {error instanceof Error
                ? error.message
                : "Could not load options."}
            </Text>
          ) : showForm || editingItem || pendingDelete ? null : items.length === 0 ? (
            <ComingSoon/>
          ) : (
            <ScrollView
              className="hide-scrollbar"
              style={{ maxHeight: Math.min(windowHeight * 0.55, 520) }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: 8,
              }}
            >
              {items.map((item) => {
                const selected = item.key === selectedKey;
                const highlighted = selected || pressedKey === item.key;
                const photoWidth = isWideLayout ? 112 : 96;
                const photoHeight = isWideLayout ? 72 : 64;
                const tileWidth = isWideLayout ? 148 : 132;
                const cardHeight =
                  photoHeight +
                  TITLE_GAP +
                  TITLE_LINE +
                  TILE_PAD_BOTTOM +
                  (item.isActive === false ? 16 : 0);

                return (
                  <View
                    key={item.id || item.key}
                    className="min-w-0"
                    style={{ width: tileWidth, flexGrow: 0, flexShrink: 0 }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      disabled={Boolean(selectedKey)}
                      onPressIn={() => setPressedKey(item.key)}
                      onPressOut={() => setPressedKey("")}
                      onPress={() => {
                        if (selectedKey) return;
                        setSelectedKey(item.key);
                        selectTimeoutRef.current = setTimeout(() => {
                          skipHistoryBackRef.current = true;
                          onSelect(item);
                        }, 220);
                      }}
                    >
                      <View
                        className="w-full items-center overflow-hidden rounded-2xl"
                        style={{
                          height: cardHeight,
                          paddingHorizontal: TILE_PAD_X,
                          paddingBottom: TILE_PAD_BOTTOM,
                          borderWidth: 2,
                          borderColor: highlighted ? PRIMARY : IDLE_BORDER,
                          backgroundColor: "#FFFFFF",
                        }}
                      >
                        <View
                          className="items-center justify-center overflow-hidden"
                          style={{
                            width: photoWidth,
                            height: photoHeight,
                          }}
                        >
                          {itemIcons[item.key] ? (
                            <Image
                              source={itemIcons[item.key]}
                              style={{ width: photoWidth, height: photoHeight }}
                              contentFit="contain"
                              contentPosition="center"
                              accessibilityIgnoresInvertColors
                            />
                          ) : item.ionicon ? (
                            <Ionicons
                              name={
                                /** @type {keyof typeof Ionicons.glyphMap} */ (
                                  item.ionicon
                                )
                              }
                              size={iconMetrics.ionicon}
                              color={NAVY}
                            />
                          ) : null}
                        </View>
                        <FittedTitle
                          text={item.title}
                          color={NAVY}
                          maxWidth={tileWidth - TILE_PAD_X * 2}
                        />
                        {item.isActive === false ? (
                          <Text className="mt-1 text-center text-[11px] font-semibold text-neutral-500">
                            Inactive
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                    {isAdmin ? (
                      <View className="mt-2 flex-row justify-center gap-2">
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${item.title}`}
                          onPress={() => setEditingItem(item)}
                          className="rounded-full border border-neutral-300 px-3 py-1 active:opacity-80"
                        >
                          <Text className="text-xs font-semibold text-neutral-900">
                            Edit
                          </Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${item.title}`}
                          onPress={() => {
                            setDeleteError("");
                            setPendingDelete(item);
                          }}
                          className="rounded-full border border-red-200 px-3 py-1 active:opacity-80"
                        >
                          <Text className="text-xs font-semibold text-red-600">
                            Delete
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  );
}
