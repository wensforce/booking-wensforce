import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { useEffect, useRef, useState } from "react";
import { Image, PanResponder, Platform, Pressable, Text, View } from "react-native";
import {
  centeredTranslate,
  clamp,
  clampTranslate,
  coverScale,
  fitFrame,
  outputWidth,
  sourceCropRect,
} from "../../lib/imageCrop";

/**
 * @param {[number, number]} aspect
 * @returns {string}
 */
function aspectLabel(aspect) {
  return `${aspect[0]}:${aspect[1]}`;
}

/**
 * Admin crop step. The frame is locked to the card ratio; drag and zoom
 * choose which part of the photo is saved.
 *
 * @param {object} props
 * @param {string} props.uri
 * @param {[number, number]} props.aspect
 * @param {string} props.title
 * @param {(picked: { uri: string, mimeType: string, fileName: string }) => void} props.onConfirm
 * @param {() => void} props.onCancel
 * @returns {import("react").ReactElement}
 */
export default function ImageCropper({ uri, aspect, title, onConfirm, onCancel }) {
  const frame = fitFrame(aspect, 260, 360);
  const [natural, setNatural] = useState(null);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const naturalRef = useRef(null);
  const frameRef = useRef(frame);
  const scaleRef = useRef(1);
  const translateRef = useRef({ x: 0, y: 0 });
  const grantRef = useRef({ x: 0, y: 0 });

  frameRef.current = frame;
  scaleRef.current = scale;
  translateRef.current = translate;

  useEffect(() => {
    let cancelled = false;
    setNatural(null);
    setError("");

    Image.getSize(
      uri,
      (width, height) => {
        if (cancelled || width <= 0 || height <= 0) return;
        const size = { width, height };
        const nextFrame = frameRef.current;
        const nextScale = coverScale(width, height, nextFrame.width, nextFrame.height);
        const nextTranslate = centeredTranslate(nextScale, size, nextFrame);
        naturalRef.current = size;
        scaleRef.current = nextScale;
        translateRef.current = nextTranslate;
        setNatural(size);
        setScale(nextScale);
        setTranslate(nextTranslate);
      },
      () => {
        if (!cancelled) setError("Could not read that photo.");
      },
    );

    return () => {
      cancelled = true;
    };
  }, [uri]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        grantRef.current = translateRef.current;
      },
      onPanResponderMove: (_event, gesture) => {
        const image = naturalRef.current;
        if (!image) return;
        const next = clampTranslate(
          {
            x: grantRef.current.x + gesture.dx,
            y: grantRef.current.y + gesture.dy,
          },
          scaleRef.current,
          image,
          frameRef.current,
        );
        translateRef.current = next;
        setTranslate(next);
      },
    }),
  ).current;

  const changeZoom = (factor) => {
    const image = naturalRef.current;
    if (!image) return;
    const current = scaleRef.current;
    const min = coverScale(image.width, image.height, frame.width, frame.height);
    const nextScale = clamp(current * factor, min, min * 4);
    const ratio = nextScale / current;
    const nextTranslate = clampTranslate(
      {
        x: frame.width / 2 - (frame.width / 2 - translateRef.current.x) * ratio,
        y: frame.height / 2 - (frame.height / 2 - translateRef.current.y) * ratio,
      },
      nextScale,
      image,
      frame,
    );
    scaleRef.current = nextScale;
    translateRef.current = nextTranslate;
    setScale(nextScale);
    setTranslate(nextTranslate);
  };

  const confirm = async () => {
    if (!natural || busy) return;
    setBusy(true);
    setError("");
    try {
      const rect = sourceCropRect(translate, scale, natural, frame);
      const width = outputWidth(rect);
      /** @type {import("expo-image-manipulator").Action[]} */
      const actions = [{ crop: rect }];
      if (width < rect.width) actions.push({ resize: { width } });

      const result = await manipulateAsync(uri, actions, {
        compress: 0.9,
        format: SaveFormat.JPEG,
      });

      onConfirm({
        uri: result.uri,
        mimeType: "image/jpeg",
        fileName: `category-${Date.now()}.jpg`,
      });
    } catch (cropError) {
      setError(cropError instanceof Error ? cropError.message : "Could not crop that photo.");
      setBusy(false);
    }
  };

  return (
    <View className="gap-3">
      <Text className="text-lg font-bold text-neutral-900">{title}</Text>
      <Text className="text-sm text-neutral-500">
        Drag the photo to frame it. The saved image is {aspectLabel(aspect)}.
      </Text>
      <View className="items-center">
        <View
          accessibilityLabel="Crop frame"
          style={{
            width: frame.width,
            height: frame.height,
            overflow: "hidden",
            borderRadius: 16,
            backgroundColor: "#171717",
            borderWidth: 2,
            borderColor: "#F5B400",
            ...(Platform.OS === "web" ? { touchAction: "none" } : null),
          }}
          {...panResponder.panHandlers}
        >
          {natural ? (
            <Image
              source={{ uri }}
              style={{
                position: "absolute",
                width: natural.width * scale,
                height: natural.height * scale,
                left: translate.x,
                top: translate.y,
              }}
            />
          ) : null}
        </View>
      </View>
      <View className="flex-row justify-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Zoom out"
          disabled={!natural || busy}
          onPress={() => changeZoom(1 / 1.15)}
          className="h-10 w-10 items-center justify-center rounded-full border border-neutral-300 active:opacity-80"
        >
          <Text className="text-lg font-bold text-neutral-900">−</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Zoom in"
          disabled={!natural || busy}
          onPress={() => changeZoom(1.15)}
          className="h-10 w-10 items-center justify-center rounded-full border border-neutral-300 active:opacity-80"
        >
          <Text className="text-lg font-bold text-neutral-900">+</Text>
        </Pressable>
      </View>
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      <View className="flex-row justify-end gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel crop"
          disabled={busy}
          onPress={onCancel}
          className="rounded-xl px-4 py-2.5 active:opacity-70"
        >
          <Text className="text-sm font-semibold text-neutral-600">Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Use crop"
          disabled={!natural || busy}
          onPress={() => void confirm()}
          className={`rounded-xl bg-primary px-4 py-2.5 active:opacity-90 ${
            !natural || busy ? "opacity-60" : ""
          }`}
        >
          <Text className="text-sm font-semibold text-neutral-900">
            {busy ? "Cropping" : "Use crop"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
