import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { fitFrame } from "../../lib/imageCrop";
const PRIMARY = "#F5B400";
const CARD_BORDER = "rgba(0, 0, 0, 0.08)";

/**
 * Service tier card — photo + copy + chips. Wide: image left. Compact: image top.
 *
 * @param {object} props
 * @param {import("expo-image").ImageSource} [props.iconImage]
 * @param {string} props.title
 * @param {string} props.description
 * @param {string[]} props.tags
 * @param {import("expo-image").ImageSource} [props.image]
 * @param {"cover"|"contain"} [props.imageFit="cover"]
 * @param {[number, number]} [props.imageAspect]
 * @param {boolean} [props.compact=false]
 * @param {boolean} [props.inactive=false]
 * @param {() => void} [props.onPress]
 * @param {() => void} [props.onEdit]
 * @param {() => void} [props.onDelete]
 * @returns {import("react").ReactElement}
 */
export default function TierCard({
  iconImage,
  title,
  description,
  tags,
  image,
  imageFit = "cover",
  imageAspect,
  compact = false,
  inactive = false,
  onPress,
  onEdit,
  onDelete,
}) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageBounds, setImageBounds] = useState({ width: 0, height: 0 });
  const fitted = imageAspect
    ? fitFrame(imageAspect, imageBounds.width, imageBounds.height)
    : null;
  const copy = (
    <View className={compact ? "gap-1.5 p-2.5" : "min-w-0 flex-1 justify-center gap-2 py-1 pr-1"}>
      <View
        className={`flex-row items-center ${compact ? "gap-2" : "gap-2.5"}`}
        // Reserve the icon's height so the row doesn't grow when the icon loads.
        style={{ minHeight: compact ? 28 : 36 }}
      >
        {iconImage ? (
          <View
            className={`items-center justify-center overflow-hidden rounded-full bg-primary/10 ${
              compact ? "h-7 w-7" : "h-9 w-9"
            }`}
          >
            <Image
              source={iconImage}
              style={{
                width: compact ? 16 : 22,
                height: compact ? 16 : 22,
              }}
              contentFit="contain"
              accessibilityIgnoresInvertColors
            />
          </View>
        ) : null}
        <Text
          className={`min-w-0 flex-1 font-bold text-neutral-900 ${
            compact ? "text-base" : "text-lg md:text-xl"
          }`}
          numberOfLines={2}
        >
          {title}
        </Text>
      </View>

      <Text
        className={`text-neutral-500 ${
          compact ? "text-xs leading-4" : "text-[13px] leading-5 md:text-sm"
        }`}
        numberOfLines={compact ? 2 : 2}
      >
        {description}
      </Text>

      <View className="flex-row items-end gap-2">
        <View className={`min-w-0 flex-1 flex-row flex-wrap ${compact ? "gap-1" : "gap-2"}`}>
          {tags.map((tag) => (
            <View
              key={tag}
              className={`rounded-full border border-primary/40 ${
                compact ? "px-2 py-0.5" : "px-3 py-1"
              }`}
            >
              <Text
                className={`font-semibold text-primary ${
                  compact ? "text-[10px]" : "text-[11px]"
                }`}
              >
                {tag}
              </Text>
            </View>
          ))}
        </View>

        <View
          className={`shrink-0 items-center justify-center rounded-full bg-primary/10 ${
            compact ? "h-7 w-7" : "h-9 w-9"
          }`}
        >
          <Ionicons name="arrow-forward" size={compact ? 14 : 18} color={PRIMARY} />
        </View>
      </View>
      {inactive ? (
        <Text className="text-[11px] font-semibold text-neutral-500">Inactive</Text>
      ) : null}
    </View>
  );

  const actions =
    onEdit || onDelete ? (
      <View className="flex-row gap-2">
        {onEdit ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${title}`}
            onPress={onEdit}
            className="rounded-full border border-neutral-300 px-3 py-1 active:opacity-80"
          >
            <Text className="text-xs font-semibold text-neutral-900">Edit</Text>
          </Pressable>
        ) : null}
        {onDelete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${title}`}
            onPress={onDelete}
            className="rounded-full border border-red-200 px-3 py-1 active:opacity-80"
          >
            <Text className="text-xs font-semibold text-red-600">Delete</Text>
          </Pressable>
        ) : null}
      </View>
    ) : null;

  const cardStyle = {
    borderWidth: 1,
    borderColor: CARD_BORDER,
    ...(Platform.OS === "web"
      ? { boxShadow: "0 4px 16px rgba(0,0,0,0.06)" }
      : {
          shadowColor: "#000",
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 2,
        }),
  };

  return (
    <View
      className={`overflow-hidden rounded-2xl bg-white ${
        compact ? "h-full w-full" : "w-full"
      }`}
      style={cardStyle}
    >
      {compact ? (
        <View className="h-full w-full">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            disabled={!onPress}
            className="min-h-0 flex-1 active:opacity-90"
          >
            <View
              className="min-h-0 w-full items-center justify-center overflow-hidden bg-neutral-100"
              style={{ flexGrow: 1.15, flexShrink: 1, flexBasis: 0 }}
              onLayout={(event) => {
                if (!imageAspect) return;
                const { width, height } = event.nativeEvent.layout;
                setImageBounds((current) => {
                  if (
                    Math.abs(current.width - width) < 1 &&
                    Math.abs(current.height - height) < 1
                  ) {
                    return current;
                  }
                  return { width, height };
                });
              }}
            >
              {image ? (
                <View
                  className="overflow-hidden"
                  style={
                    imageAspect && fitted && fitted.width > 0
                      ? { width: fitted.width, height: fitted.height }
                      : { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }
                  }
                >
                  <Image
                    source={image}
                    contentFit={imageFit}
                    contentPosition="center"
                    transition={0}
                    onLoad={() => setImageLoaded(true)}
                    style={{
                      width: "100%",
                      height: "100%",
                      opacity: imageLoaded ? 1 : 0,
                    }}
                    accessibilityIgnoresInvertColors
                  />
                </View>
              ) : null}
            </View>
            <View className="shrink-0">{copy}</View>
          </Pressable>
          {actions ? <View className="px-2.5 pb-2.5">{actions}</View> : null}
        </View>
      ) : (
        <View className="flex-row items-stretch gap-4 p-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            disabled={!onPress}
            className="overflow-hidden rounded-2xl bg-neutral-100 active:opacity-90"
            style={
              imageAspect
                ? {
                    width: "34%",
                    minWidth: 148,
                    aspectRatio: imageAspect[0] / imageAspect[1],
                    alignSelf: "center",
                  }
                : { width: "34%", minWidth: 148, minHeight: 132 }
            }
          >
            {image ? (
              <Image
                source={image}
                contentFit={imageFit}
                contentPosition="center"
                style={
                  imageAspect
                    ? { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }
                    : { width: "100%", height: "100%", minHeight: 132 }
                }
                accessibilityIgnoresInvertColors
              />
            ) : null}
          </Pressable>
          <View className="min-w-0 flex-1 justify-center gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={title}
              onPress={onPress}
              disabled={!onPress}
              className="active:opacity-90"
            >
              {copy}
            </Pressable>
            {actions}
          </View>
        </View>
      )}
    </View>
  );
}
