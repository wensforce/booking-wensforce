import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import {
  createAdminBodyguardProfile,
  deleteAdminBodyguardPhoto,
  deleteAdminBodyguardProfile,
  updateAdminBodyguardProfile,
  uploadAdminBodyguardPhoto,
} from "../../api/bodyguard.api";
import {
  getBlurredBodyguardPhotoUrl,
  getUnblurredBodyguardPhotoUrl,
} from "../../api/s3.api";
import { pickProfileImage } from "../../lib/pickProfileImage";
import {
  createAdminCar,
  deleteAdminCar,
  deleteAdminCarPhoto,
  getAdminCarFilters,
  updateAdminCar,
  uploadAdminCarPhoto,
} from "../../api/car.api";
import { getProfileOptions } from "../../api/product.api";
import { ADMIN_LISTING_PATH } from "../home/homeServices";
import { getApiErrorMessage } from "../../lib/apiError";
import { CGST_SGST_RATES, IGST_RATES, readGst } from "../../lib/gst";
import Toast from "../../lib/toast";
import Input from "../ui/input";

const compactInputClass = "!rounded-xl !border-neutral-200 !bg-white !px-3 !py-2.5 !text-sm !text-neutral-900";

/**
 * A space finishes the current skill and writes a comma after it.
 *
 * @param {string} value
 * @returns {string}
 */
function skillsWithCommas(value) {
  return value.replace(/([^,\s])[ \t]+/g, "$1, ");
}

/**
 * Capitalizes the first letter of each word. Spaces, hyphens, and apostrophes stay put.
 *
 * @param {string} value
 * @returns {string}
 */
function toTitleCase(value) {
  let result = "";
  let capitalizeNext = true;

  for (const char of value) {
    if (/\s/.test(char) || char === "-" || char === "'") {
      result += char;
      capitalizeNext = true;
      continue;
    }

    result += capitalizeNext ? char.toUpperCase() : char.toLowerCase();
    capitalizeNext = false;
  }

  return result;
}

/**
 * @param {unknown} profile
 * @returns {object}
 */
function draftFromProfile(profile) {
  const source = profile && typeof profile === "object" ? profile : {};
  const skills = Array.isArray(source.skills)
    ? source.skills.filter((skill) => typeof skill === "string" && skill.trim())
    : [];
  const price = source.selling_price ?? source.price;

  return {
    name: toTitleCase(
      typeof source.car_name === "string" && source.car_name.trim()
        ? source.car_name
        : typeof source.name === "string"
          ? source.name
          : "",
    ),
    brand_name: typeof source.brand_name === "string" ? source.brand_name : "",
    car_model: typeof source.car_model === "string" ? source.car_model : "",
    year_of_manufacture:
      source.year_of_manufacture == null ? "" : String(source.year_of_manufacture),
    seating_capacity: source.seating_capacity == null ? "" : String(source.seating_capacity),
    city: typeof source.city === "string" ? source.city : "",
    state: typeof source.state === "string" ? source.state : "",
    vendor_name: typeof source.vendor_name === "string" ? source.vendor_name : "",
    vendor_phone: typeof source.vendor_phone === "string" ? source.vendor_phone : "",
    car_status:
      source.status === "approved" ||
      source.status === "rejected" ||
      source.status === "pending"
        ? source.status
        : "approved",
    gender:
      typeof source.gender === "string" &&
      (source.gender.trim().toLowerCase() === "male" ||
        source.gender.trim().toLowerCase() === "female")
        ? source.gender.trim().toLowerCase()
        : "",
    phone: typeof source.phone === "string" ? source.phone : "",
    email: typeof source.email === "string" ? source.email : "",
    experience: typeof source.experience === "string" ? source.experience : "",
    army_regime: typeof source.army_regime === "string" ? source.army_regime : "",
    category: typeof source.category === "string" ? source.category : "",
    sub_category: typeof source.sub_category === "string" ? source.sub_category : "",
    type:
      source.type === "free" || source.type === "paid" || source.type === "in_house"
        ? source.type
        : "paid",
    status: source.status === "occupied" ? "occupied" : "idle",
    selling_price: typeof price === "number" ? String(price) : "",
    skills: skills.join(", "),
    locked: source.type === "in_house" ? false : source.locked !== false,
    credit: typeof source.credit === "number" ? String(source.credit) : "0",
    gst_mode: readGst(source)?.mode ?? "",
    gst_rate: readGst(source)?.rate ?? "",
  };
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 * @param {{ value: string, label: string }[]} props.options
 * @param {(value: string) => void} props.onChange
 * @param {string[]} [props.disabledValues]
 */
function ChoiceField({ label, value, options, onChange, disabledValues = [] }) {
  return (
    <View className="gap-1.5">
      <Text className="text-[10px] font-semibold tracking-wider text-neutral-500">
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map((option) => {
          const selected = value === option.value;
          const disabled = disabledValues.includes(option.value);
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => {
                if (!disabled) onChange(option.value);
              }}
              className={`rounded-full border px-3 py-1.5 ${
                disabled
                  ? "border-neutral-200 bg-neutral-100 opacity-50"
                  : selected
                    ? "border-primary bg-primary"
                    : "border-neutral-200 bg-white"
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  selected && !disabled ? "text-black" : "text-neutral-700"
                }`}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * @param {unknown} pricing
 * @returns {{ hours: string, km: string, price: string }[]}
 */
function packagesFromPricing(pricing) {
  if (!pricing || typeof pricing !== "object" || Array.isArray(pricing)) {
    return [{ hours: "", km: "", price: "" }];
  }
  const rows = Object.entries(pricing)
    .map(([key, amount]) => {
      const match = /^(\d+)hr_(\d+)km$/.exec(key);
      const amountNumber = typeof amount === "number" ? amount : Number(amount);
      if (!match || !Number.isInteger(amountNumber) || amountNumber < 0) return null;
      return { hours: match[1], km: match[2], price: String(amountNumber) };
    })
    .filter((row) => row != null);
  return rows.length > 0 ? rows : [{ hours: "", km: "", price: "" }];
}

/**
 * @param {{ hours: string, km: string, price: string }[]} rows
 * @returns {{ pricing: Record<string, number>|null, error: string|null }}
 */
function pricingFromPackages(rows) {
  /** @type {Record<string, number>} */
  const pricing = {};
  for (const row of rows) {
    const hours = row.hours.replace(/[^\d]/g, "");
    const km = row.km.replace(/[^\d]/g, "");
    const price = row.price.replace(/[^\d]/g, "");
    if (!hours && !km && !price) continue;
    if (!hours || !km || !price) {
      return { pricing: null, error: "Each package needs hours, km, and a price" };
    }
    const key = `${Number(hours)}hr_${Number(km)}km`;
    if (Object.prototype.hasOwnProperty.call(pricing, key)) {
      return { pricing: null, error: `${key} is listed more than once` };
    }
    pricing[key] = Number(price);
  }
  return { pricing: Object.keys(pricing).length > 0 ? pricing : null, error: null };
}

const GST_MODE_OPTIONS = [
  { value: "cgst_sgst", label: "CGST + SGST" },
  { value: "igst", label: "IGST" },
];

/**
 * @param {string} mode
 * @returns {{ value: string, label: string }[]}
 */
function gstRateOptions(mode) {
  const rates = mode === "igst" ? IGST_RATES : CGST_SGST_RATES;
  return rates.map((rate) => ({
    value: rate,
    label: mode === "igst" ? `IGST ${rate}%` : `CGST ${rate}% + SGST ${rate}%`,
  }));
}

/**
 * @param {string} mode
 * @param {string} rate
 * @returns {{ mode: "cgst_sgst"|"igst", rate: string }|null}
 */
function gstChoice(mode, rate) {
  const options = gstRateOptions(mode);
  if (!options.some((option) => option.value === rate)) return null;
  return mode === "igst"
    ? { mode: "igst", rate }
    : { mode: "cgst_sgst", rate };
}

/**
 * Light dropdown used on the admin profile form.
 *
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 * @param {{ value: string, label: string }[]} props.options
 * @param {(value: string) => void} props.onChange
 * @param {string} props.placeholder
 */
function DropdownField({ label, value, options, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <View className="gap-1.5">
      <Text className="text-[10px] font-semibold tracking-wider text-neutral-500">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        className="flex-row items-center justify-between rounded-xl border border-neutral-200 bg-white px-3 py-2.5"
      >
        <Text
          className={`text-sm ${selected ? "font-semibold text-neutral-900" : "text-neutral-400"}`}
        >
          {selected?.label ?? placeholder}
        </Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color="#737373" />
      </Pressable>
      {open ? (
        <View className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          {options.map((option) => {
            const active = option.value === value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`px-3 py-2.5 ${active ? "bg-amber-50" : "active:bg-neutral-50"}`}
              >
                <Text
                  className={`text-sm ${active ? "font-semibold text-neutral-900" : "text-neutral-700"}`}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function Field({ label, children }) {
  return (
    <View className="gap-1">
      <Text className="text-[10px] font-semibold tracking-wider text-neutral-500">
        {label}
      </Text>
      {children}
    </View>
  );
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isBodyguardKey(value) {
  return String(value || "").trim().toLowerCase() === "bodyguard";
}

/**
 * Name or slug sent to the options API and the profile save.
 *
 * @param {string} productName
 * @param {string} productSlug
 * @returns {string}
 */
function profileProductKey(productName, productSlug) {
  const slug = productSlug.trim();
  const name = productName.trim();
  if (isBodyguardKey(slug)) return slug;
  if (isBodyguardKey(name)) return name;
  return name || slug || "bodyguard";
}

const GALLERY_CATEGORIES = ["Personal Photo", "Work Photo"];

/**
 * @param {unknown} profile
 * @returns {{ key: string, category: string }[]}
 */
function galleryFromProfile(profile) {
  const images =
    profile && typeof profile === "object"
      ? profile.images ?? profile.images_key
      : null;
  if (!Array.isArray(images)) return [];
  return images.flatMap((item) => {
    if (typeof item === "string" && item.trim()) {
      return [{ key: item.trim(), category: "Photo" }];
    }
    if (!item || typeof item !== "object") return [];
    const key = typeof item.key === "string" ? item.key.trim() : "";
    if (!key) return [];
    const category =
      typeof item.category === "string" && item.category.trim()
        ? item.category.trim()
        : "Work Photo";
    return [{ key, category }];
  });
}

/**
 * @param {unknown} profile
 * @param {"photo_url"|"photo_blurred_key"|"photo_key"} field
 * @returns {string|null}
 */
function storedPhotoKey(profile, field) {
  const value =
    profile && typeof profile === "object" && typeof profile[field] === "string"
      ? profile[field].trim()
      : "";
  return value || null;
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {string|null} props.photoKey
 * @param {string} [props.localUri]
 * @param {"unblurred"|"blurred"} props.kind
 * @param {boolean} props.busy
 * @param {() => void} props.onUpload
 * @param {() => void} props.onRemove
 */
function AdminPhotoSlot({ label, photoKey, localUri, kind, busy, onUpload, onRemove }) {
  const [previewUrl, setPreviewUrl] = useState(null);

  useEffect(() => {
    if (localUri) {
      setPreviewUrl(localUri);
      return undefined;
    }

    let cancelled = false;

    async function load() {
      try {
        const url =
          kind === "blurred"
            ? await getBlurredBodyguardPhotoUrl(photoKey)
            : await getUnblurredBodyguardPhotoUrl(photoKey);
        if (!cancelled) setPreviewUrl(url);
      } catch {
        if (!cancelled) setPreviewUrl(null);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [kind, localUri, photoKey]);

  return (
    <View className="gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3">
      <Text className="text-[10px] font-semibold tracking-wider text-neutral-500">
        {label}
      </Text>
      <View className="flex-row items-center gap-3">
        {previewUrl ? (
          <Image
            source={{ uri: previewUrl }}
            style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: "#E5E5E5" }}
            resizeMode="cover"
          />
        ) : (
          <View className="h-[72px] w-[72px] items-center justify-center rounded-xl bg-white">
            <Text className="text-[10px] text-neutral-400">No photo</Text>
          </View>
        )}
        <View className="min-w-0 flex-1 gap-2">
          <View className="flex-row flex-wrap gap-2">
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onUpload}
              className={`rounded-full bg-primary px-3 py-1.5 ${busy ? "opacity-60" : "active:opacity-80"}`}
            >
              <Text className="text-xs font-bold text-black">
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
    </View>
  );
}

/**
 * @param {object} props
 * @param {{ key: string, category: string, localUri?: string }} props.item
 * @param {boolean} props.busy
 * @param {() => void} props.onRemove
 */
function GalleryThumb({ item, busy, onRemove }) {
  const [previewUrl, setPreviewUrl] = useState(null);

  useEffect(() => {
    if (item.localUri) {
      setPreviewUrl(item.localUri);
      return undefined;
    }

    let cancelled = false;
    getUnblurredBodyguardPhotoUrl(item.key)
      .then((url) => {
        if (!cancelled) setPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [item.key, item.localUri]);

  return (
    <View className="w-[88px] gap-1">
      {previewUrl ? (
        <Image
          source={{ uri: previewUrl }}
          style={{ width: 88, height: 88, borderRadius: 12, backgroundColor: "#E5E5E5" }}
          resizeMode="cover"
        />
      ) : (
        <View className="h-[88px] w-[88px] items-center justify-center rounded-xl bg-white">
          <Text className="text-[10px] text-neutral-400">Photo</Text>
        </View>
      )}
      <Text className="text-[10px] text-neutral-500" numberOfLines={1}>
        {item.category}
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={onRemove}
        className={`rounded-full border border-neutral-300 px-2 py-1 ${busy ? "opacity-60" : "active:opacity-80"}`}
      >
        <Text className="text-center text-[10px] font-semibold text-neutral-700">
          {busy ? "..." : "Remove"}
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * @param {object} props
 * @param {"real"|"dummy"} props.catalog
 * @param {object|null} props.profile
 * @param {(profile: object) => void} props.onSaved
 * @param {(profile: object) => void} [props.onProfilePatch] - photo upload/delete without closing the sheet
 * @param {string} [props.productName] - catalog product name; selects which profile save to call
 * @param {string} [props.productSlug]
 * @param {"bodyguard"|"car"|string} [props.entityType]
 */
export default function AdminProfileEditSheet({
  catalog,
  profile,
  onSaved,
  onProfilePatch,
  productName = "bodyguard",
  productSlug = "",
  entityType = "",
}) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const productKey = profileProductKey(productName, productSlug);
  const isCar =
    entityType === "car" ||
    productSlug === "car" ||
    productSlug === "car-booking" ||
    profile?.entity_type === "car";
  const isBodyguard = !isCar && isBodyguardKey(productKey);
  const [draft, setDraft] = useState(() => draftFromProfile(profile));
  const [packages, setPackages] = useState(() => packagesFromPricing(profile?.pricing));
  const [unblurredKey, setUnblurredKey] = useState(() => storedPhotoKey(profile, "photo_url"));
  const [blurredKey, setBlurredKey] = useState(() =>
    storedPhotoKey(profile, "photo_blurred_key"),
  );
  const [gallery, setGallery] = useState(() => galleryFromProfile(profile));
  const [pendingUnblurred, setPendingUnblurred] = useState(null);
  const [pendingBlurred, setPendingBlurred] = useState(null);
  const [pendingGallery, setPendingGallery] = useState([]);
  const [savedId, setSavedId] = useState(() =>
    profile && typeof profile.id === "string" ? profile.id : "",
  );
  const [galleryCategory, setGalleryCategory] = useState("Work Photo");
  const [photoBusy, setPhotoBusy] = useState(/** @type {string} */ (""));
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(isBodyguard || isCar);
  const [optionsError, setOptionsError] = useState(
    isBodyguard || isCar ? "" : "This entity cannot be edited here.",
  );

  const applyStoredMedia = (next) => {
    setUnblurredKey(
      storedPhotoKey(next, "photo_url") || storedPhotoKey(next, "photo_key"),
    );
    setBlurredKey(storedPhotoKey(next, "photo_blurred_key"));
    setGallery(galleryFromProfile(next));
  };

  useEffect(() => {
    applyStoredMedia(profile);
  }, [profile]);

  /**
   * @param {"unblurred"|"blurred"} kind
   * @param {"upload"|"remove"} action
   */
  const changePhoto = async (kind, action) => {
    if (photoBusy) return;
    const profileId = savedId || (typeof profile?.id === "string" ? profile.id : "");

    if (isCar) {
      if (!profileId) {
        if (action === "remove") {
          setPendingUnblurred(null);
          return;
        }
        let picked = null;
        try {
          picked = await pickProfileImage("library");
        } catch (error) {
          Toast.show({
            type: "error",
            text1: "Could not open photos",
            text2: error instanceof Error ? error.message : "Please try again.",
          });
          return;
        }
        if (picked) setPendingUnblurred(picked);
        return;
      }

      let picked = null;
      if (action === "upload") {
        try {
          picked = await pickProfileImage("library");
        } catch (error) {
          Toast.show({
            type: "error",
            text1: "Could not open photos",
            text2: error instanceof Error ? error.message : "Please try again.",
          });
          return;
        }
        if (!picked) return;
      }

      setPhotoBusy("unblurred");
      try {
        const result =
          action === "upload"
            ? await uploadAdminCarPhoto(catalog, profileId, "photo", picked)
            : await deleteAdminCarPhoto(catalog, profileId, "photo");
        if (result.car) {
          applyStoredMedia(result.car);
          onProfilePatch?.(result.car);
        }
        Toast.show({
          type: "success",
          text1: action === "upload" ? "Photo uploaded" : "Photo removed",
        });
      } catch (error) {
        Toast.show({
          type: "error",
          text1: action === "upload" ? "Could not upload photo" : "Could not remove photo",
          text2: getApiErrorMessage(error, "Please try again."),
        });
      } finally {
        setPhotoBusy("");
      }
      return;
    }

    const folder = kind === "unblurred" && catalog === "dummy" ? "dummy" : kind;

    if (!profileId) {
      if (action === "remove") {
        if (kind === "blurred") setPendingBlurred(null);
        else setPendingUnblurred(null);
        return;
      }

      let picked = null;
      try {
        picked = await pickProfileImage("library");
      } catch (error) {
        Toast.show({
          type: "error",
          text1: "Could not open photos",
          text2: error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      if (!picked) return;
      if (kind === "blurred") setPendingBlurred(picked);
      else setPendingUnblurred(picked);
      return;
    }

    let picked = null;
    if (action === "upload") {
      try {
        picked = await pickProfileImage("library");
      } catch (error) {
        Toast.show({
          type: "error",
          text1: "Could not open photos",
          text2: error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      if (!picked) return;
    }

    setPhotoBusy(kind);
    try {
      const result =
        action === "upload"
          ? await uploadAdminBodyguardPhoto(catalog, profileId, folder, picked)
          : await deleteAdminBodyguardPhoto(catalog, profileId, folder);
      const next = result.profile;
      if (next) {
        setUnblurredKey(storedPhotoKey(next, "photo_url"));
        setBlurredKey(storedPhotoKey(next, "photo_blurred_key"));
        setGallery(galleryFromProfile(next));
        onProfilePatch?.(next);
      }
      Toast.show({
        type: "success",
        text1: action === "upload" ? "Photo uploaded" : "Photo removed",
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: action === "upload" ? "Could not upload photo" : "Could not remove photo",
        text2: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setPhotoBusy("");
    }
  };

  /**
   * @param {"upload"|"remove"} action
   * @param {string} [objectKey]
   */
  const changeGallery = async (action, objectKey) => {
    if (photoBusy) return;
    const profileId = savedId || (typeof profile?.id === "string" ? profile.id : "");

    if (isCar) {
      if (!profileId) {
        if (action === "remove") {
          setPendingGallery((current) => current.filter((item) => item.key !== objectKey));
          return;
        }
        let picked = null;
        try {
          picked = await pickProfileImage("library");
        } catch (error) {
          Toast.show({
            type: "error",
            text1: "Could not open photos",
            text2: error instanceof Error ? error.message : "Please try again.",
          });
          return;
        }
        if (!picked) return;
        setPendingGallery((current) => [
          ...current,
          {
            key: `local-${Date.now()}-${current.length}`,
            category: "Photo",
            picked,
            localUri: picked.uri,
          },
        ]);
        return;
      }

      let picked = null;
      if (action === "upload") {
        try {
          picked = await pickProfileImage("library");
        } catch (error) {
          Toast.show({
            type: "error",
            text1: "Could not open photos",
            text2: error instanceof Error ? error.message : "Please try again.",
          });
          return;
        }
        if (!picked) return;
      }

      setPhotoBusy(action === "remove" ? objectKey || "gallery" : "gallery");
      try {
        const result =
          action === "upload"
            ? await uploadAdminCarPhoto(catalog, profileId, "gallery", picked)
            : await deleteAdminCarPhoto(catalog, profileId, "gallery", objectKey);
        if (result.car) {
          applyStoredMedia(result.car);
          onProfilePatch?.(result.car);
        }
        Toast.show({
          type: "success",
          text1: action === "upload" ? "Photo added" : "Photo removed",
        });
      } catch (error) {
        Toast.show({
          type: "error",
          text1: action === "upload" ? "Could not add photo" : "Could not remove photo",
          text2: getApiErrorMessage(error, "Please try again."),
        });
      } finally {
        setPhotoBusy("");
      }
      return;
    }

    if (!profileId) {
      if (action === "remove") {
        setPendingGallery((current) => current.filter((item) => item.key !== objectKey));
        return;
      }

      let picked = null;
      try {
        picked = await pickProfileImage("library");
      } catch (error) {
        Toast.show({
          type: "error",
          text1: "Could not open photos",
          text2: error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      if (!picked) return;
      setPendingGallery((current) => [
        ...current,
        {
          key: `local-${Date.now()}-${current.length}`,
          category: galleryCategory,
          picked,
          localUri: picked.uri,
        },
      ]);
      return;
    }

    let picked = null;
    if (action === "upload") {
      try {
        picked = await pickProfileImage("library");
      } catch (error) {
        Toast.show({
          type: "error",
          text1: "Could not open photos",
          text2: error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      if (!picked) return;
    }

    setPhotoBusy(action === "remove" ? objectKey || "gallery" : "gallery");
    try {
      const result =
        action === "upload"
          ? await uploadAdminBodyguardPhoto(
              catalog,
              profileId,
              "photos",
              picked,
              undefined,
              galleryCategory,
            )
          : await deleteAdminBodyguardPhoto(
              catalog,
              profileId,
              "photos",
              undefined,
              objectKey,
            );
      const next = result.profile;
      if (next) {
        setGallery(galleryFromProfile(next));
        onProfilePatch?.(next);
      }
      Toast.show({
        type: "success",
        text1: action === "upload" ? "Photo added" : "Photo removed",
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: action === "upload" ? "Could not add photo" : "Could not remove photo",
        text2: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setPhotoBusy("");
    }
  };

  useEffect(() => {
    if (!isBodyguard && !isCar) {
      setCategoryOptions([]);
      setOptionsError("This entity cannot be edited here.");
      setOptionsLoading(false);
      return undefined;
    }

    let cancelled = false;
    setOptionsLoading(true);
    setOptionsError("");

    const loadOptions = isCar
      ? Promise.all([
          getProfileOptions(productSlug || "car-booking").catch(() => null),
          getAdminCarFilters({ catalog: catalog === "dummy" ? "dummy" : "real" }),
        ]).then(([catalogData, filters]) => {
          const fromCatalog = Array.isArray(catalogData?.categories)
            ? catalogData.categories
            : [];
          if (fromCatalog.length > 0) return { categories: fromCatalog };
          const subs = (filters.sub_categories ?? []).map((value) => ({
            value,
            name: value,
          }));
          return {
            categories: (filters.categories ?? []).map((value) => ({
              value,
              name: value,
              sub_categories: subs,
            })),
          };
        })
      : getProfileOptions(productKey);

    loadOptions
      .then((data) => {
        if (cancelled) return;
        const categories = Array.isArray(data?.categories)
          ? data.categories.flatMap((row) => {
              if (!row || typeof row.value !== "string" || !row.value.trim()) return [];
              const subCategories = Array.isArray(row.sub_categories)
                ? row.sub_categories.flatMap((sub) => {
                    if (!sub || typeof sub.value !== "string" || !sub.value.trim()) return [];
                    const label =
                      typeof sub.name === "string" && sub.name.trim() ? sub.name.trim() : sub.value;
                    return [{ value: sub.value, label }];
                  })
                : [];
              const label =
                typeof row.name === "string" && row.name.trim() ? row.name.trim() : row.value;
              return [{ value: row.value, label, subCategories }];
            })
          : [];
        setCategoryOptions(categories);
        setDraft((current) => {
          const isNew = !profile?.id;
          const categoryMatch = categories.find((row) => row.value === current.category);
          const category = categoryMatch?.value || (isNew ? categories[0]?.value || "" : current.category);
          const owner = categories.find((row) => row.value === category);
          const subs = owner?.subCategories ?? [];
          const subMatch = subs.find((row) => row.value === current.sub_category);
          const subCategory = subMatch
            ? current.sub_category
            : isNew
              ? subs[0]?.value || ""
              : current.sub_category;
          if (category === current.category && subCategory === current.sub_category) return current;
          return { ...current, category, sub_category: subCategory };
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setCategoryOptions([]);
        setOptionsError(getApiErrorMessage(error, "Could not load categories."));
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [catalog, isBodyguard, isCar, productKey, productSlug, profile?.id]);

  /**
   * @param {string} key
   * @param {string|boolean} value
   */
  const setField = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const selectedCategory = categoryOptions.find((row) => row.value === draft.category);
  const subCategoryOptions = selectedCategory?.subCategories ?? [];

  const handleSave = async () => {
    if (!profile || isSaving || optionsLoading) return;

    if (isCar) {
      const name = draft.name.trim();
      if (!name) {
        Toast.show({ type: "error", text1: "Name is required" });
        return;
      }
      if (!draft.category) {
        Toast.show({ type: "error", text1: optionsError || "Choose a category" });
        return;
      }
      const whole = (value) => {
        const text = String(value ?? "").replace(/[^\d]/g, "");
        return text === "" ? null : Number(text);
      };
      const built = pricingFromPackages(packages);
      if (built.error) {
        Toast.show({ type: "error", text1: built.error });
        return;
      }
      const body = {
        name,
        brand_name: draft.brand_name.trim() || null,
        car_model: draft.car_model.trim() || null,
        year_of_manufacture: whole(draft.year_of_manufacture),
        seating_capacity: whole(draft.seating_capacity),
        category: draft.category,
        sub_category: draft.sub_category || null,
        city: draft.city.trim() || null,
        state: draft.state.trim() || null,
        vendor_name: draft.vendor_name.trim() || null,
        vendor_phone: draft.vendor_phone.trim() || null,
        selling_price: whole(draft.selling_price) ?? built.pricing?.["8hr_80km"] ?? null,
        pricing: built.pricing,
        status: draft.car_status || "approved",
        gst: gstChoice(draft.gst_mode, draft.gst_rate),
      };
      if (!body.gst) {
        Toast.show({ type: "error", text1: "Choose GST: CGST + SGST, or IGST" });
        return;
      }
      const existingId = savedId || (typeof profile.id === "string" ? profile.id : "");
      setIsSaving(true);
      try {
        const result = existingId
          ? await updateAdminCar(catalog, existingId, body)
          : await createAdminCar(catalog, body);
        let latest = result.car;
        const carId =
          latest && typeof latest.id === "string" && latest.id ? latest.id : existingId;
        if (carId) setSavedId(carId);
        if (carId && pendingUnblurred) {
          const uploaded = await uploadAdminCarPhoto(catalog, carId, "photo", pendingUnblurred);
          setPendingUnblurred(null);
          if (uploaded.car) latest = uploaded.car;
        }
        if (carId && pendingGallery.length > 0) {
          const queued = [...pendingGallery];
          for (const item of queued) {
            const uploaded = await uploadAdminCarPhoto(catalog, carId, "gallery", item.picked);
            setPendingGallery((current) => current.filter((row) => row.key !== item.key));
            if (uploaded.car) latest = uploaded.car;
          }
        }
        if (latest) {
          applyStoredMedia(latest);
          onSaved(latest);
        }
        Toast.show({
          type: "success",
          text1: existingId ? "Car updated" : "Car added",
        });
      } catch (error) {
        Toast.show({
          type: "error",
          text1: existingId ? "Could not update car" : "Could not add car",
          text2: getApiErrorMessage(error, "Please try again."),
        });
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (!isBodyguard) {
      Toast.show({ type: "error", text1: "This entity cannot be saved here" });
      return;
    }

    if (!selectedCategory) {
      Toast.show({
        type: "error",
        text1: optionsError || "Choose a category from the list",
      });
      return;
    }

    if (
      subCategoryOptions.length > 0 &&
      !subCategoryOptions.some((row) => row.value === draft.sub_category)
    ) {
      Toast.show({ type: "error", text1: "Choose a sub-category from the list" });
      return;
    }

    const name = draft.name.trim();
    if (!name) {
      Toast.show({ type: "error", text1: "Name is required" });
      return;
    }

    const priceText = draft.selling_price.replace(/[^\d]/g, "");
    const sellingPrice = priceText === "" ? null : Number(priceText);
    if (sellingPrice !== null && (!Number.isInteger(sellingPrice) || sellingPrice < 0)) {
      Toast.show({
        type: "error",
        text1: "Selling price must be a whole amount in rupees",
      });
      return;
    }

    /** @type {Record<string, unknown>} */
    const body = {
      name,
      gender: draft.gender === "male" || draft.gender === "female" ? draft.gender : null,
      phone: draft.phone.trim() || null,
      experience: draft.experience.trim() || null,
      army_regime: draft.army_regime.trim() || null,
      product: productKey,
      category: draft.category,
      sub_category: draft.sub_category || null,
      type: draft.type,
      status: draft.status,
      selling_price: sellingPrice,
      skills: draft.skills
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean),
      gst: gstChoice(draft.gst_mode, draft.gst_rate),
    };
    if (!body.gst) {
      Toast.show({ type: "error", text1: "Choose GST: CGST + SGST, or IGST" });
      return;
    }

    const initialLocked = draftFromProfile(profile).locked;
    if (draft.type === "in_house") {
      body.locked = false;
    } else if (draft.locked !== initialLocked) {
      body.locked = draft.locked;
    }

    if (catalog === "real") {
      body.email = draft.email.trim() || null;
    } else {
      const credit = Number(draft.credit.trim() === "" ? "0" : draft.credit);
      if (!Number.isInteger(credit) || credit < 0) {
        Toast.show({ type: "error", text1: "Credit must be a whole number" });
        return;
      }
      body.credit = credit;
    }

    const existingId = savedId || (typeof profile.id === "string" ? profile.id : "");
    let profileStored = Boolean(existingId);
    setIsSaving(true);
    try {
      const result = existingId
        ? await updateAdminBodyguardProfile(catalog, existingId, body)
        : await createAdminBodyguardProfile(catalog, body);
      let latest = result.profile;
      const profileId =
        latest && typeof latest.id === "string" && latest.id
          ? latest.id
          : existingId;
      if (profileId) {
        profileStored = true;
        setSavedId(profileId);
      }

      const unblurredFolder = catalog === "dummy" ? "dummy" : "unblurred";
      if (profileId && pendingUnblurred) {
        const uploaded = await uploadAdminBodyguardPhoto(
          catalog,
          profileId,
          unblurredFolder,
          pendingUnblurred,
        );
        setPendingUnblurred(null);
        if (uploaded.profile) latest = uploaded.profile;
      }
      if (profileId && pendingBlurred) {
        const uploaded = await uploadAdminBodyguardPhoto(
          catalog,
          profileId,
          "blurred",
          pendingBlurred,
        );
        setPendingBlurred(null);
        if (uploaded.profile) latest = uploaded.profile;
      }
      if (profileId && pendingGallery.length > 0) {
        const queued = [...pendingGallery];
        for (const item of queued) {
          const uploaded = await uploadAdminBodyguardPhoto(
            catalog,
            profileId,
            "photos",
            item.picked,
            undefined,
            item.category,
          );
          setPendingGallery((current) => current.filter((row) => row.key !== item.key));
          if (uploaded.profile) latest = uploaded.profile;
        }
      }

      if (latest) onSaved(latest);
      Toast.show({
        type: "success",
        text1: existingId ? "Profile updated" : "Profile added",
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: profileStored
          ? existingId
            ? "Could not update profile"
            : "Could not upload photo"
          : "Could not add profile",
        text2: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const leaveSheet = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    const readParam = (value) => {
      if (typeof value === "string" && value.trim()) return value.trim();
      if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim()) {
        return value[0].trim();
      }
      return "";
    };
    router.replace({
      pathname: ADMIN_LISTING_PATH,
      params: {
        catalog,
        productSlug: readParam(params.productSlug) || "bodyguard",
        ...(readParam(params.productId) ? { productId: readParam(params.productId) } : {}),
        ...(readParam(params.productName) ? { productName: readParam(params.productName) } : {}),
      },
    });
  };

  const handleDelete = async () => {
    const profileId = typeof profile?.id === "string" ? profile.id : "";
    if (!profileId || isDeleting || isSaving) return;

    setIsDeleting(true);
    try {
      if (isCar) {
        await deleteAdminCar(catalog, profileId);
      } else {
        await deleteAdminBodyguardProfile(catalog, profileId);
      }
      Toast.show({
        type: "success",
        text1: isCar ? "Car deleted" : "Profile deleted",
      });
      leaveSheet();
    } catch (error) {
      Toast.show({
        type: "error",
        text1: isCar ? "Could not delete car" : "Could not delete profile",
        text2: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <View className="min-h-0 min-w-0 w-full flex-1 bg-white">
      <View className="flex-row items-center justify-between border-b border-neutral-200 px-4 py-3">
        <View>
          <Text className="text-base font-bold text-neutral-900">
            {isCar
              ? profile?.id
                ? "Edit car"
                : "Add car"
              : profile?.id
                ? "Edit profile"
                : "Add profile"}
          </Text>
          <Text className="text-[11px] text-neutral-500">
            {catalog === "dummy" ? "Dummy catalog" : "Real catalog"}
            {typeof profile?.codename === "string" && profile.codename.trim()
              ? ` · ${profile.codename.trim()}`
              : ""}
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center justify-end gap-2">
          {profile?.id ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isCar ? "Delete car" : "Delete profile"}
              disabled={isSaving || isDeleting}
              onPress={() => setConfirmDelete(true)}
              className={`rounded-full border border-red-200 px-3 py-1.5 ${
                isSaving || isDeleting ? "opacity-60" : "active:opacity-80"
              }`}
            >
              <Text className="text-xs font-semibold text-red-600">Delete</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={isSaving || isDeleting}
            onPress={leaveSheet}
            className="rounded-full border border-neutral-200 px-3 py-1.5 active:opacity-80"
          >
            <Text className="text-xs font-semibold text-neutral-600">Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={isSaving || isDeleting || optionsLoading || (!isBodyguard && !isCar)}
            onPress={() => void handleSave()}
            className={`rounded-full bg-primary px-4 py-1.5 ${
              isSaving || isDeleting || optionsLoading || (!isBodyguard && !isCar)
                ? "opacity-60"
                : "active:opacity-80"
            }`}
          >
            <Text className="text-xs font-bold text-black">
              {isSaving ? "Saving..." : "Save"}
            </Text>
          </Pressable>
        </View>
      </View>

      {confirmDelete && profile?.id ? (
        <View className="flex-row flex-wrap items-center justify-between gap-2 border-b border-red-100 bg-red-50 px-4 py-3">
          <Text className="min-w-0 flex-1 text-sm text-neutral-800">
            {isCar
              ? "Delete this car? This cannot be undone."
              : "Delete this profile? This cannot be undone."}
          </Text>
          <View className="flex-row gap-2">
            <Pressable
              accessibilityRole="button"
              disabled={isDeleting}
              onPress={() => setConfirmDelete(false)}
              className="rounded-full px-3 py-1.5 active:opacity-70"
            >
              <Text className="text-xs font-semibold text-neutral-600">Keep</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isDeleting}
              onPress={() => void handleDelete()}
              className={`rounded-full bg-red-600 px-3 py-1.5 ${isDeleting ? "opacity-60" : "active:opacity-90"}`}
            >
              <Text className="text-xs font-semibold text-white">
                {isDeleting ? "Deleting..." : "Delete"}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <KeyboardAwareScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <View className="gap-3 px-4 py-4">
          {isCar ? (
            <>
              <AdminPhotoSlot
                label="Main photo"
                photoKey={unblurredKey}
                localUri={pendingUnblurred?.uri}
                kind="unblurred"
                busy={photoBusy === "unblurred"}
                onUpload={() => void changePhoto("unblurred", "upload")}
                onRemove={() => void changePhoto("unblurred", "remove")}
              />
              <View className="gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3">
                <Text className="text-[10px] font-semibold tracking-wider text-neutral-500">
                  More photos
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={Boolean(photoBusy)}
                  onPress={() => void changeGallery("upload")}
                  className={`self-start rounded-full bg-primary px-3 py-1.5 ${
                    photoBusy ? "opacity-60" : "active:opacity-80"
                  }`}
                >
                  <Text className="text-xs font-bold text-black">
                    {photoBusy === "gallery" ? "Working..." : "Add photo"}
                  </Text>
                </Pressable>
                {(pendingGallery.length > 0 ? pendingGallery : gallery).length > 0 ? (
                  <View className="flex-row flex-wrap gap-2">
                    {(pendingGallery.length > 0 ? pendingGallery : gallery).map((item) => (
                      <GalleryThumb
                        key={item.key}
                        item={item}
                        busy={photoBusy === item.key}
                        onRemove={() => void changeGallery("remove", item.key)}
                      />
                    ))}
                  </View>
                ) : (
                  <Text className="text-xs text-neutral-400">No extra photos yet.</Text>
                )}
              </View>
            </>
          ) : (
          <>
              <AdminPhotoSlot
                label="Unblurred photo"
                photoKey={unblurredKey}
                localUri={pendingUnblurred?.uri}
                kind="unblurred"
                busy={photoBusy === "unblurred"}
                onUpload={() => void changePhoto("unblurred", "upload")}
                onRemove={() => void changePhoto("unblurred", "remove")}
              />
              <AdminPhotoSlot
                label="Blurred photo"
                photoKey={blurredKey}
                localUri={pendingBlurred?.uri}
                kind="blurred"
                busy={photoBusy === "blurred"}
                onUpload={() => void changePhoto("blurred", "upload")}
                onRemove={() => void changePhoto("blurred", "remove")}
              />
              <View className="gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3">
                <Text className="text-[10px] font-semibold tracking-wider text-neutral-500">
                  More photos
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {GALLERY_CATEGORIES.map((category) => {
                    const selected = galleryCategory === category;
                    return (
                      <Pressable
                        key={category}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setGalleryCategory(category)}
                        className={`rounded-full border px-3 py-1.5 ${
                          selected ? "border-primary bg-primary" : "border-neutral-200 bg-white"
                        }`}
                      >
                        <Text className={`text-xs font-semibold ${selected ? "text-black" : "text-neutral-700"}`}>
                          {category}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={Boolean(photoBusy)}
                  onPress={() => void changeGallery("upload")}
                  className={`self-start rounded-full bg-primary px-3 py-1.5 ${
                    photoBusy ? "opacity-60" : "active:opacity-80"
                  }`}
                >
                  <Text className="text-xs font-bold text-black">
                    {photoBusy === "gallery" ? "Working..." : "Add photo"}
                  </Text>
                </Pressable>
                {(pendingGallery.length > 0 ? pendingGallery : gallery).length > 0 ? (
                  <View className="flex-row flex-wrap gap-2">
                    {(pendingGallery.length > 0 ? pendingGallery : gallery).map((item) => (
                      <GalleryThumb
                        key={item.key}
                        item={item}
                        busy={photoBusy === item.key}
                        onRemove={() => void changeGallery("remove", item.key)}
                      />
                    ))}
                  </View>
                ) : (
                  <Text className="text-xs text-neutral-400">No extra photos yet.</Text>
                )}
              </View>
          </>
          )}
          <Field label="Name">
            <Input
              value={draft.name}
              onChangeText={(value) => setField("name", toTitleCase(value))}
              autoCapitalize="words"
              className={compactInputClass}
            />
          </Field>
          {isCar ? (
            <>
              <Field label="Brand">
                <Input
                  value={draft.brand_name}
                  onChangeText={(value) => setField("brand_name", value)}
                  autoCapitalize="words"
                  className={compactInputClass}
                />
              </Field>
              <Field label="Model">
                <Input
                  value={draft.car_model}
                  onChangeText={(value) => setField("car_model", value)}
                  className={compactInputClass}
                />
              </Field>
              <Field label="Year">
                <Input
                  value={draft.year_of_manufacture}
                  onChangeText={(value) =>
                    setField("year_of_manufacture", value.replace(/[^\d]/g, "").slice(0, 4))
                  }
                  keyboardType="number-pad"
                  placeholder="2024"
                  className={compactInputClass}
                />
              </Field>
              <Field label="Seats">
                <Input
                  value={draft.seating_capacity}
                  onChangeText={(value) =>
                    setField("seating_capacity", value.replace(/[^\d]/g, ""))
                  }
                  keyboardType="number-pad"
                  className={compactInputClass}
                />
              </Field>
              <Field label="City">
                <Input
                  value={draft.city}
                  onChangeText={(value) => setField("city", value)}
                  autoCapitalize="words"
                  className={compactInputClass}
                />
              </Field>
              <Field label="State">
                <Input
                  value={draft.state}
                  onChangeText={(value) => setField("state", value)}
                  autoCapitalize="words"
                  className={compactInputClass}
                />
              </Field>
              <Field label="Vendor name">
                <Input
                  value={draft.vendor_name}
                  onChangeText={(value) => setField("vendor_name", value)}
                  autoCapitalize="words"
                  className={compactInputClass}
                />
              </Field>
              <Field label="Vendor phone">
                <Input
                  value={draft.vendor_phone}
                  onChangeText={(value) => setField("vendor_phone", value)}
                  keyboardType="phone-pad"
                  className={compactInputClass}
                />
              </Field>
            </>
          ) : (
            <>
          <ChoiceField
            label="Gender"
            value={draft.gender}
            options={[
              { value: "male", label: "Male" },
              { value: "female", label: "Female" },
            ]}
            onChange={(value) => setField("gender", value)}
          />
          <Field label="Phone">
            <Input
              value={draft.phone}
              onChangeText={(value) => setField("phone", value)}
              keyboardType="phone-pad"
              className={compactInputClass}
            />
          </Field>
          {catalog === "real" ? (
            <Field label="Email">
              <Input
                value={draft.email}
                onChangeText={(value) => setField("email", value)}
                autoCapitalize="none"
                keyboardType="email-address"
                className={compactInputClass}
              />
            </Field>
          ) : null}
          <Field label="Experience">
            <Input
              value={draft.experience}
              onChangeText={(value) => setField("experience", value)}
              className={compactInputClass}
            />
          </Field>
          <Field label="Background">
            <Input
              value={draft.army_regime}
              onChangeText={(value) => setField("army_regime", value)}
              className={compactInputClass}
            />
          </Field>
          <Field label="Skills">
            <Input
              value={draft.skills}
              onChangeText={(value) => setField("skills", skillsWithCommas(value))}
              onBlur={() => {
                setDraft((current) => {
                  const formatted = skillsWithCommas(current.skills).replace(/\s+$/, "");
                  if (!formatted || formatted.endsWith(",")) return current;
                  return { ...current, skills: `${formatted}, ` };
                });
              }}
              placeholder="Type a skill, then space"
              autoCapitalize="words"
              className={compactInputClass}
            />
            <Text className="text-[11px] text-neutral-500">
              Make sure to add a comma and space after each skill.
            </Text>
          </Field>
            </>
          )}
          {isCar ? null : (
          <Field label="Selling price (₹)">
            <View className="flex-row items-center gap-2">
              <Text className="text-base font-semibold text-neutral-900">₹</Text>
              <View className="min-w-0 flex-1">
                <Input
                  value={draft.selling_price}
                  onChangeText={(value) =>
                    setField("selling_price", value.replace(/[^\d]/g, ""))
                  }
                  keyboardType="number-pad"
                  placeholder="0"
                  className={compactInputClass}
                />
              </View>
            </View>
          </Field>
          )}
          {isCar ? (
            <View className="gap-2">
              <Text className="text-[10px] font-semibold tracking-wider text-neutral-500">
                PACKAGES
              </Text>
              {packages.map((row, index) => (
                <View key={`package-${index}`} className="gap-2 rounded-xl border border-neutral-200 p-3">
                  <View className="flex-row flex-wrap gap-2">
                    <View className="min-w-[88px] flex-1">
                      <Field label="Hours">
                        <Input
                          value={row.hours}
                          onChangeText={(value) =>
                            setPackages((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, hours: value.replace(/[^\d]/g, "") }
                                  : item,
                              ),
                            )
                          }
                          keyboardType="number-pad"
                          placeholder="4"
                          className={compactInputClass}
                        />
                      </Field>
                    </View>
                    <View className="min-w-[88px] flex-1">
                      <Field label="Km">
                        <Input
                          value={row.km}
                          onChangeText={(value) =>
                            setPackages((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, km: value.replace(/[^\d]/g, "") }
                                  : item,
                              ),
                            )
                          }
                          keyboardType="number-pad"
                          placeholder="40"
                          className={compactInputClass}
                        />
                      </Field>
                    </View>
                    <View className="min-w-[110px] flex-1">
                      <Field label="Price (₹)">
                        <Input
                          value={row.price}
                          onChangeText={(value) =>
                            setPackages((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, price: value.replace(/[^\d]/g, "") }
                                  : item,
                              ),
                            )
                          }
                          keyboardType="number-pad"
                          placeholder="2500"
                          className={compactInputClass}
                        />
                      </Field>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove package"
                    onPress={() =>
                      setPackages((current) =>
                        current.length === 1
                          ? [{ hours: "", km: "", price: "" }]
                          : current.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                    className="self-start rounded-full border border-neutral-300 px-3 py-1 active:opacity-80"
                  >
                    <Text className="text-[11px] font-semibold text-neutral-600">Remove</Text>
                  </Pressable>
                </View>
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  setPackages((current) => [...current, { hours: "", km: "", price: "" }])
                }
                className="self-start rounded-full border border-primary px-3 py-1.5 active:opacity-80"
              >
                <Text className="text-xs font-semibold text-primary">Add package</Text>
              </Pressable>
              <Text className="text-[11px] text-neutral-500">
                Saved as 4hr_40km style keys. An 8 hour / 80 km package also sets the standard rate.
              </Text>
            </View>
          ) : null}
          {!isCar && catalog === "dummy" ? (
            <Field label="Unlock credit">
              <Input
                value={draft.credit}
                onChangeText={(value) => setField("credit", value)}
                keyboardType="number-pad"
                className={compactInputClass}
              />
            </Field>
          ) : null}
          <ChoiceField
            label="Category"
            value={draft.category}
            options={categoryOptions.map((row) => ({ value: row.value, label: row.label }))}
            onChange={(value) => {
              const next = categoryOptions.find((row) => row.value === value);
              const subs = next?.subCategories ?? [];
              const stillValid = subs.some((row) => row.value === draft.sub_category);
              setDraft((current) => ({
                ...current,
                category: value,
                sub_category: stillValid ? current.sub_category : subs[0]?.value || "",
              }));
            }}
          />
          {optionsLoading ? (
            <Text className="text-[11px] text-neutral-500">Loading categories...</Text>
          ) : null}
          {optionsError ? (
            <Text className="text-[11px] text-red-600">{optionsError}</Text>
          ) : null}
          {!optionsLoading && !optionsError && categoryOptions.length === 0 ? (
            <Text className="text-[11px] text-neutral-500">
              No categories are set up for this product.
            </Text>
          ) : null}
          <ChoiceField
            label="Sub-category"
            value={draft.sub_category}
            options={subCategoryOptions.map((row) => ({ value: row.value, label: row.label }))}
            onChange={(value) => setField("sub_category", value)}
          />
          {isCar ? null : (
          <ChoiceField
            label="Type"
            value={draft.type}
            options={[
              { value: "paid", label: "Paid" },
              { value: "free", label: "Free" },
              { value: "in_house", label: "In-house" },
            ]}
            onChange={(value) => {
              setDraft((current) => ({
                ...current,
                type: value,
                locked: value === "in_house" ? false : current.locked,
              }));
            }}
          />
          )}
          <ChoiceField
            label="Status"
            value={isCar ? draft.car_status : draft.status}
            options={
              isCar
                ? [
                    { value: "pending", label: "Pending" },
                    { value: "approved", label: "Approved" },
                    { value: "rejected", label: "Rejected" },
                  ]
                : [
                    { value: "idle", label: "Available" },
                    { value: "occupied", label: "Occupied" },
                  ]
            }
            onChange={(value) => setField(isCar ? "car_status" : "status", value)}
          />
          {isCar ? null : (
          <ChoiceField
            label="Locked"
            value={draft.type === "in_house" || !draft.locked ? "no" : "yes"}
            options={[
              { value: "yes", label: "Locked" },
              { value: "no", label: "Unlocked" },
            ]}
            disabledValues={draft.type === "in_house" ? ["yes"] : []}
            onChange={(value) => {
              if (draft.type === "in_house") return;
              setField("locked", value === "yes");
            }}
          />
          )}
          <DropdownField
            label="GST"
            value={draft.gst_mode}
            placeholder="Choose CGST + SGST, or IGST"
            options={GST_MODE_OPTIONS}
            onChange={(value) => {
              setDraft((current) => ({
                ...current,
                gst_mode: value,
                gst_rate: gstChoice(value, current.gst_rate) ? current.gst_rate : "",
              }));
            }}
          />
          {draft.gst_mode ? (
            <DropdownField
              label={draft.gst_mode === "igst" ? "IGST" : "CGST and SGST"}
              value={draft.gst_rate}
              placeholder={
                draft.gst_mode === "igst"
                  ? "Choose an IGST percent"
                  : "Choose a CGST and SGST percent"
              }
              options={gstRateOptions(draft.gst_mode)}
              onChange={(value) => setField("gst_rate", value)}
            />
          ) : null}
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}
