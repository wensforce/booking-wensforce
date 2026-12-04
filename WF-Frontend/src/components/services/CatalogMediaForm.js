import { useEffect, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import {
  deleteAdminBodyguardPhoto,
  uploadAdminBodyguardPhoto,
} from "../../api/bodyguard.api";
import { resolveImageUrl } from "../../api/s3.api";
import { getApiErrorMessage } from "../../lib/apiError";
import { pickProfileImage } from "../../lib/pickProfileImage";
import ImageCropper from "./ImageCropper";

/**
 * @param {string} value
 * @returns {string|null}
 */
function emptyToNull(value) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * Edit photos and active status for a category or sub-category.
 *
 * @param {object} props
 * @param {string} props.title
 * @param {string} [props.entryId] - category or sub-category id; names the S3 file
 * @param {string} [props.imageKey=""]
 * @param {string} [props.imageWideKey=""]
 * @param {string} [props.iconKey=""]
 * @param {boolean} [props.allowPhotos=true]
 * @param {boolean} [props.allowIcon=false]
 * @param {boolean} [props.isActive=true]
 * @param {{ image?: [number, number], wide?: [number, number] }} [props.cropAspects]
 * @param {(value: { image_key: string|null, image_wide_key: string|null, icon?: string|null, is_active: boolean }) => void | Promise<void>} props.onSubmit
 * @param {() => void} props.onCancel
 * @returns {import("react").ReactElement}
 */
function CatalogPhotoSlot({ label, photoKey, localUri, busy, previewAspect, onUpload, onRemove }) {
  const [previewUrl, setPreviewUrl] = useState(null);

  useEffect(() => {
    if (localUri) {
      setPreviewUrl(localUri);
      return undefined;
    }

    let cancelled = false;
    resolveImageUrl(photoKey)
      .then((url) => {
        if (!cancelled) setPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [localUri, photoKey]);

  const thumbHeight = 56;
  const thumbWidth = previewAspect
    ? Math.max(36, Math.round(thumbHeight * (previewAspect[0] / previewAspect[1])))
    : 56;

  return (
    <View className="flex-row items-center gap-3 rounded-xl border border-neutral-200 px-3 py-3">
      {previewUrl ? (
        <Image
          source={{ uri: previewUrl }}
          style={{
            width: thumbWidth,
            height: thumbHeight,
            borderRadius: 10,
            backgroundColor: "#E5E5E5",
          }}
          resizeMode="contain"
        />
      ) : (
        <View
          className="items-center justify-center rounded-[10px] bg-neutral-100"
          style={{ width: thumbWidth, height: thumbHeight }}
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
              {busy ? "Working..." : previewUrl ? "Replace" : "Upload"}
            </Text>
          </Pressable>
          {photoKey || localUri ? (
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

export default function CatalogMediaForm({
  title,
  entryId = "",
  imageKey = "",
  imageWideKey = "",
  iconKey = "",
  allowPhotos = true,
  allowIcon = false,
  isActive = true,
  cropAspects,
  onSubmit,
  onCancel,
}) {
  const [photo, setPhoto] = useState(imageKey);
  const [widePhoto, setWidePhoto] = useState(imageWideKey);
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [pendingWide, setPendingWide] = useState(null);
  const [icon, setIcon] = useState(iconKey);
  const [pendingIcon, setPendingIcon] = useState(null);
  const [active, setActive] = useState(isActive);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [cropSession, setCropSession] = useState(null);

  /**
   * @param {"image"|"wide"|"icon"} slot
   * @param {"upload"|"remove"} action
   */
  const changePhoto = async (slot, action) => {
    if (!entryId || submitting) return;

    if (action === "remove") {
      if (slot === "wide") {
        setPendingWide(null);
        setWidePhoto("");
      } else if (slot === "icon") {
        setPendingIcon(null);
        setIcon("");
      } else {
        setPendingPhoto(null);
        setPhoto("");
      }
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

  const handleSubmit = async () => {
    if (submitting) return;

    setError("");
    setSubmitting(true);
    try {
      let nextPhoto = photo;
      let nextWide = widePhoto;
      let nextIcon = icon;
      let iconChanged = false;

      if (allowPhotos && pendingPhoto) {
        const result = await uploadAdminBodyguardPhoto(
          "assets",
          entryId,
          "assets",
          pendingPhoto,
          "image",
        );
        nextPhoto = typeof result.key === "string" ? result.key : photo;
      } else if (allowPhotos && imageKey && !photo) {
        await deleteAdminBodyguardPhoto("assets", entryId, "assets", "image");
      }

      if (allowPhotos && pendingWide) {
        const result = await uploadAdminBodyguardPhoto(
          "assets",
          entryId,
          "assets",
          pendingWide,
          "wide",
        );
        nextWide = typeof result.key === "string" ? result.key : widePhoto;
      } else if (allowPhotos && imageWideKey && !widePhoto) {
        await deleteAdminBodyguardPhoto("assets", entryId, "assets", "wide");
      }

      if (allowIcon && pendingIcon) {
        const result = await uploadAdminBodyguardPhoto(
          "assets",
          entryId,
          "icons",
          pendingIcon,
        );
        nextIcon = typeof result.key === "string" ? result.key : icon;
        iconChanged = true;
      } else if (allowIcon && iconKey && !icon) {
        await deleteAdminBodyguardPhoto("assets", entryId, "icons");
        nextIcon = "";
        iconChanged = true;
      }

      await onSubmit({
        ...(allowPhotos
          ? {
              image_key: emptyToNull(nextPhoto),
              image_wide_key: emptyToNull(nextWide),
            }
          : {}),
        ...(iconChanged ? { icon: emptyToNull(nextIcon) } : {}),
        is_active: active,
      });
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
      {entryId ? (
        <>
          {allowPhotos ? (
            <>
              <CatalogPhotoSlot
                label={cropAspects?.image ? `Photo · ${cropAspects.image[0]}:${cropAspects.image[1]}` : "Photo"}
                photoKey={photo}
                localUri={pendingPhoto?.uri}
                busy={submitting}
                previewAspect={cropAspects?.image}
                onUpload={() => void changePhoto("image", "upload")}
                onRemove={() => void changePhoto("image", "remove")}
              />
              <CatalogPhotoSlot
                label={
                  cropAspects?.wide
                    ? `Wide photo · ${cropAspects.wide[0]}:${cropAspects.wide[1]}`
                    : "Wide photo"
                }
                photoKey={widePhoto}
                localUri={pendingWide?.uri}
                busy={submitting}
                previewAspect={cropAspects?.wide}
                onUpload={() => void changePhoto("wide", "upload")}
                onRemove={() => void changePhoto("wide", "remove")}
              />
            </>
          ) : null}
          {allowIcon ? (
            <CatalogPhotoSlot
              label="Icon"
              photoKey={icon}
              localUri={pendingIcon?.uri}
              busy={submitting}
              onUpload={() => void changePhoto("icon", "upload")}
              onRemove={() => void changePhoto("icon", "remove")}
            />
          ) : null}
        </>
      ) : null}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: active }}
        accessibilityLabel="Active"
        onPress={() => setActive((current) => !current)}
        className="flex-row items-center justify-between rounded-xl border border-neutral-200 px-3 py-3 active:opacity-80"
      >
        <Text className="text-sm font-semibold text-neutral-900">Active</Text>
        <Text className="text-sm text-neutral-600">{active ? "Yes" : "No"}</Text>
      </Pressable>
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
          accessibilityLabel="Save"
          disabled={submitting}
          onPress={() => void handleSubmit()}
          className={`rounded-xl bg-primary px-4 py-2.5 active:opacity-90 ${submitting ? "opacity-60" : ""}`}
        >
          <Text className="text-sm font-semibold text-neutral-900">
            {submitting ? "Saving" : "Save"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
