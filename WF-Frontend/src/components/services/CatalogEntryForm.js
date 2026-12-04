import { useState } from "react";
import { Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { uploadAdminBodyguardPhoto } from "../../api/bodyguard.api";
import { updateCatalogEntry } from "../../api/product.api";
import { getApiErrorMessage } from "../../lib/apiError";
import { pickProfileImage } from "../../lib/pickProfileImage";
import ImageCropper from "./ImageCropper";

const INPUT_CLASS =
  "rounded-xl border border-neutral-200 bg-white px-3 py-3 text-base text-neutral-900";

/**
 * @param {string} name
 * @param {string} [prefix]
 * @returns {string}
 */
export function catalogSlugFromName(name, prefix = "") {
  const part = (value) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const namePart = part(name).slice(0, 80) || "item";
  const head = part(prefix);
  if (!head) return namePart;
  const room = Math.max(1, 79 - head.length);
  return `${head}-${namePart.slice(0, room)}`.slice(0, 80);
}

/**
 * Fields an admin can set on `product_categories`.
 * `id`, `type`, and `parent_id` are chosen by the screen that opens the form.
 *
 * @typedef {object} CatalogEntryInput
 * @property {string} name
 * @property {string} slug
 * @property {string|null} description
 * @property {string|null} image_key
 * @property {string|null} image_wide_key
 * @property {string|null} icon
 * @property {string[]} tags
 * @property {number} sort_order
 * @property {boolean} is_active
 */

/**
 * @param {object} props
 * @param {string} props.label
 * @param {import("react").ReactNode} props.children
 */
function Field({ label, children }) {
  return (
    <View className="gap-1">
      <Text className="text-xs font-semibold text-neutral-500">{label}</Text>
      {children}
    </View>
  );
}

/**
 * @param {string} value
 * @returns {string|null}
 */
function emptyToNull(value) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function readCreatedId(value) {
  if (!value || typeof value !== "object") return "";
  const id = /** @type {{ id?: unknown }} */ (value).id;
  return typeof id === "string" ? id.trim() : "";
}

/**
 * Local photo chosen before the catalog row exists.
 *
 * @param {object} props
 * @param {string} props.label
 * @param {string} [props.localUri]
 * @param {boolean} props.busy
 * @param {[number, number]} [props.previewAspect]
 * @param {() => void} props.onUpload
 * @param {() => void} props.onRemove
 */
function PhotoPickRow({ label, localUri, busy, previewAspect, onUpload, onRemove }) {
  const wide = !previewAspect && label.startsWith("Wide photo");
  const thumbHeight = 56;
  const thumbWidth = previewAspect
    ? Math.max(36, Math.round(thumbHeight * (previewAspect[0] / previewAspect[1])))
    : wide
      ? 96
      : 56;
  const thumbStyle = {
    width: wide ? 96 : thumbWidth,
    height: wide ? 54 : thumbHeight,
    borderRadius: 10,
    backgroundColor: "#E5E5E5",
  };

  return (
    <View className="flex-row items-center gap-3 rounded-xl border border-neutral-200 px-3 py-3">
      {localUri ? (
        <Image
          source={{ uri: localUri }}
          style={thumbStyle}
          resizeMode="contain"
        />
      ) : (
        <View
          className="items-center justify-center rounded-[10px] bg-neutral-100"
          style={thumbStyle}
        >
          <Text className="text-[10px] text-neutral-400">No photo</Text>
        </View>
      )}
      <View className="min-w-0 flex-1 gap-2">
        <Text className="text-xs font-semibold text-neutral-500">{label}</Text>
        <View className="flex-row flex-wrap gap-2">
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onUpload}
            className={`rounded-full bg-primary px-3 py-1.5 ${busy ? "opacity-60" : "active:opacity-80"}`}
          >
            <Text className="text-xs font-bold text-neutral-900">
              {busy ? "Working..." : localUri ? "Replace" : "Upload"}
            </Text>
          </Pressable>
          {localUri ? (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onRemove}
              className={`rounded-full border border-neutral-300 px-3 py-1.5 ${
                busy ? "opacity-60" : "active:opacity-80"
              }`}
            >
              <Text className="text-xs font-semibold text-neutral-700">Remove</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/**
 * Create form matching the ProductCategory columns an admin fills in.
 *
 * @param {object} props
 * @param {string} props.title
 * @param {string} props.submitLabel
 * @param {string} [props.slugPrefix=""]
 * @param {number} [props.defaultSortOrder=0]
 * @param {(value: CatalogEntryInput) => Promise<unknown> | unknown} props.onSubmit
 * @param {() => void | Promise<void>} [props.onFinished]
 * @param {boolean} [props.allowPhotos=true]
 * @param {boolean} [props.allowIcon=false]
 * @param {{ image?: [number, number], wide?: [number, number] }} [props.cropAspects]
 * @param {() => void} props.onCancel
 * @returns {import("react").ReactElement}
 */
export default function CatalogEntryForm({
  title,
  submitLabel,
  slugPrefix = "",
  defaultSortOrder = 0,
  onSubmit,
  onFinished,
  allowPhotos = true,
  allowIcon = false,
  cropAspects,
  onCancel,
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [pendingWide, setPendingWide] = useState(null);
  const [pendingIcon, setPendingIcon] = useState(null);
  const [createdId, setCreatedId] = useState("");
  const [tags, setTags] = useState("");
  const [sortOrder, setSortOrder] = useState(String(defaultSortOrder));
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [cropSession, setCropSession] = useState(null);

  /**
   * @param {"image"|"wide"|"icon"} slot
   * @param {"upload"|"remove"} action
   */
  const changePhoto = async (slot, action) => {
    if (submitting) return;

    if (action === "remove") {
      if (slot === "wide") setPendingWide(null);
      else if (slot === "icon") setPendingIcon(null);
      else setPendingPhoto(null);
      return;
    }

    const aspect =
      slot === "wide" ? cropAspects?.wide : slot === "image" ? cropAspects?.image : null;

    let picked = null;
    try {
      picked = await pickProfileImage("library", aspect ?? (slot === "wide" ? [16, 9] : [1, 1]), {
        allowsEditing: !aspect,
      });
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : "Could not open photos.");
      return;
    }
    if (!picked) return;

    setError("");
    if (aspect) {
      setCropSession({ picked, aspect, slot });
      return;
    }
    if (slot === "wide") setPendingWide(picked);
    else if (slot === "icon") setPendingIcon(picked);
    else setPendingPhoto(picked);
  };

  const applyCrop = (picked) => {
    if (!cropSession) return;
    if (cropSession.slot === "wide") setPendingWide(picked);
    else if (cropSession.slot === "icon") setPendingIcon(picked);
    else setPendingPhoto(picked);
    setCropSession(null);
  };

  const handleNameChange = (value) => {
    setName(value);
    if (!slugEdited) {
      setSlug(catalogSlugFromName(value, slugPrefix));
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    if (!trimmedName) {
      setError("Name is required.");
      return;
    }
    if (trimmedName.length > 100) {
      setError("Name must be 100 characters or fewer.");
      return;
    }
    if (!trimmedSlug) {
      setError("Slug is required.");
      return;
    }
    if (trimmedSlug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmedSlug)) {
      setError("Slug must be lowercase letters, numbers, and hyphens, up to 80 characters.");
      return;
    }
    if (description.trim().length > 255) {
      setError("Description must be 255 characters or fewer.");
      return;
    }
    if (!/^\d+$/.test(sortOrder.trim())) {
      setError("Sort order must be a whole number.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      let id = createdId;
      if (!id) {
        const created = await onSubmit({
          name: trimmedName,
          slug: trimmedSlug,
          description: emptyToNull(description),
          image_key: null,
          image_wide_key: null,
          icon: null,
          tags: tags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
          sort_order: Number(sortOrder.trim()),
          is_active: isActive,
        });
        id = readCreatedId(created);
        if (id) setCreatedId(id);
      }

      if ((pendingPhoto || pendingWide || (allowIcon && pendingIcon)) && !id) {
        throw new Error("Could not save the photo.");
      }

      let imageKey = null;
      let imageWideKey = null;
      let iconKey = null;
      if (allowPhotos && id && pendingPhoto) {
        const result = await uploadAdminBodyguardPhoto(
          "assets",
          id,
          "assets",
          pendingPhoto,
          "image",
        );
        imageKey = typeof result.key === "string" ? result.key : null;
      }
      if (allowPhotos && id && pendingWide) {
        const result = await uploadAdminBodyguardPhoto(
          "assets",
          id,
          "assets",
          pendingWide,
          "wide",
        );
        imageWideKey = typeof result.key === "string" ? result.key : null;
      }
      if (allowIcon && id && pendingIcon) {
        const result = await uploadAdminBodyguardPhoto("assets", id, "icons", pendingIcon);
        iconKey = typeof result.key === "string" ? result.key : null;
      }
      if (id && (imageKey || imageWideKey || iconKey)) {
        await updateCatalogEntry(id, {
          image_key: imageKey,
          image_wide_key: imageWideKey,
          ...(iconKey ? { icon: iconKey } : {}),
          is_active: isActive,
        });
      }
      if (!id) {
        throw new Error("Could not save.");
      }
      await onFinished?.();
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, "Could not save."));
    } finally {
      setSubmitting(false);
    }
  };

  if (cropSession) {
    return (
      <ImageCropper
        uri={cropSession.picked.uri}
        aspect={cropSession.aspect}
        title={cropSession.slot === "wide" ? "Crop wide photo" : "Crop photo"}
        onCancel={() => setCropSession(null)}
        onConfirm={applyCrop}
      />
    );
  }

  return (
    <View className="gap-3">
      <Text className="text-lg font-bold text-neutral-900">{title}</Text>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 420 }}
        contentContainerClassName="gap-3"
        showsVerticalScrollIndicator={false}
      >
        <Field label="Name">
          <TextInput
            value={name}
            onChangeText={handleNameChange}
            placeholder="Name"
            placeholderTextColor="#A3A3A3"
            autoCapitalize="words"
            maxLength={100}
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Slug">
          <TextInput
            value={slug}
            onChangeText={(value) => {
              setSlugEdited(true);
              setSlug(value.toLowerCase());
            }}
            placeholder="permanent-bodyguard"
            placeholderTextColor="#A3A3A3"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={80}
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Description">
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Short description"
            placeholderTextColor="#A3A3A3"
            multiline
            maxLength={255}
            className={`min-h-[72px] ${INPUT_CLASS}`}
            style={{ textAlignVertical: "top" }}
          />
        </Field>
        {allowPhotos ? (
          <>
            <PhotoPickRow
              label={cropAspects?.image ? `Photo · ${cropAspects.image[0]}:${cropAspects.image[1]}` : "Photo"}
              localUri={pendingPhoto?.uri}
              busy={submitting}
              previewAspect={cropAspects?.image}
              onUpload={() => void changePhoto("image", "upload")}
              onRemove={() => void changePhoto("image", "remove")}
            />
            <PhotoPickRow
              label={
                cropAspects?.wide
                  ? `Wide photo · ${cropAspects.wide[0]}:${cropAspects.wide[1]}`
                  : "Wide photo"
              }
              localUri={pendingWide?.uri}
              busy={submitting}
              previewAspect={cropAspects?.wide}
              onUpload={() => void changePhoto("wide", "upload")}
              onRemove={() => void changePhoto("wide", "remove")}
            />
          </>
        ) : null}
        {allowIcon ? (
          <PhotoPickRow
            label="Icon"
            localUri={pendingIcon?.uri}
            busy={submitting}
            onUpload={() => void changePhoto("icon", "upload")}
            onRemove={() => void changePhoto("icon", "remove")}
          />
        ) : null}
        <Field label="Tags">
          <TextInput
            value={tags}
            onChangeText={setTags}
            placeholder="Armed, Event, Night"
            placeholderTextColor="#A3A3A3"
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Sort order">
          <TextInput
            value={sortOrder}
            onChangeText={setSortOrder}
            placeholder="0"
            placeholderTextColor="#A3A3A3"
            keyboardType="number-pad"
            className={INPUT_CLASS}
          />
        </Field>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isActive }}
          accessibilityLabel="Active"
          onPress={() => setIsActive((current) => !current)}
          className="flex-row items-center justify-between rounded-xl border border-neutral-200 px-3 py-3 active:opacity-80"
        >
          <Text className="text-sm font-semibold text-neutral-900">Active</Text>
          <Text className="text-sm text-neutral-600">{isActive ? "Yes" : "No"}</Text>
        </Pressable>
      </ScrollView>
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      <View className="flex-row justify-end gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          onPress={onCancel}
          className="rounded-xl px-4 py-2.5 active:opacity-70"
        >
          <Text className="text-sm font-semibold text-neutral-600">Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={submitLabel}
          disabled={submitting}
          onPress={() => void handleSubmit()}
          className={`rounded-xl bg-primary px-4 py-2.5 active:opacity-90 ${submitting ? "opacity-60" : ""}`}
        >
          <Text className="text-sm font-semibold text-neutral-900">
            {submitting ? "Saving" : submitLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
