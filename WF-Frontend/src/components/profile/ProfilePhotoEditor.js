import { Ionicons } from "@expo/vector-icons";
import { Image, Platform, Pressable, View } from "react-native";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import Button from "../ui/button";

/**
 * Profile photo preview with take / upload actions.
 *
 * @param {object} props
 * @param {string|null|undefined} props.photoUri
 * @param {boolean} props.isUploading
 * @param {boolean} props.disabled
 * @param {() => void} [props.onPhotoPreview]
 * @param {() => void} props.onTakePhoto
 * @param {() => void} props.onUploadPhoto
 * @returns {import("react").ReactElement}
 */
export default function ProfilePhotoEditor({
  photoUri,
  isUploading,
  disabled,
  onPhotoPreview,
  onTakePhoto,
  onUploadPhoto,
}) {
  const busy = disabled || isUploading;
  const trimmedUri = photoUri?.trim();

  const avatar = trimmedUri ? (
    <Image
      source={{ uri: trimmedUri }}
      className="h-28 w-28 rounded-full border border-white/10 bg-background"
      accessibilityLabel="Profile photo"
    />
  ) : (
    <View className="h-28 w-28 items-center justify-center rounded-full border border-white/10 bg-background">
      <Ionicons name="person-outline" size={48} color="#F5B400" />
    </View>
  );

  return (
    <View className="items-center gap-3 py-2">
      <View className="relative">
        {trimmedUri && onPhotoPreview ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View profile photo"
            onPress={onPhotoPreview}
            disabled={busy}
            className="active:opacity-90"
          >
            {avatar}
          </Pressable>
        ) : (
          avatar
        )}

        {isUploading ? (
          <View className="absolute inset-0 items-center justify-center rounded-full bg-black/50">
            <BubbleBufferLoader />
          </View>
        ) : null}
      </View>

      <View
        className={`w-full gap-2 ${Platform.OS === "web" ? "" : "flex-row"}`}
      >
        {Platform.OS !== "web" ? (
          <View className="flex-1">
            <Button
              variant="outline"
              className="!rounded-xl !py-2.5"
              disabled={busy}
              onPress={onTakePhoto}
            >
              Take photo
            </Button>
          </View>
        ) : null}
        <View className={Platform.OS === "web" ? "w-full" : "flex-1"}>
          <Button
            variant="outline"
            className="!rounded-xl !py-2.5"
            disabled={busy}
            onPress={onUploadPhoto}
          >
            Upload photo
          </Button>
        </View>
      </View>
    </View>
  );
}
