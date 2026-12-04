import { Pressable, Text, View } from "react-native";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";

/**
 * @param {object} props
 * @param {number} props.credits
 * @param {string} props.price
 * @param {string|null} [props.comparePrice]
 * @param {string|null} [props.discountLabel]
 * @param {string} props.perCredit
 * @param {boolean} [props.compact=false]
 * @param {boolean} [props.bestValue=false]
 * @param {boolean} [props.loading=false]
 * @param {boolean} [props.disabled=false]
 * @param {() => void} [props.onBuy]
 * @returns {import("react").ReactElement}
 */
export default function CreditPackageCard({
  credits,
  price,
  comparePrice = null,
  discountLabel = null,
  perCredit,
  compact = false,
  bestValue = false,
  loading = false,
  disabled = false,
  onBuy,
}) {
  const isDisabled = disabled || loading;

  if (compact) {
    return (
      <View
        className={`rounded-2xl border bg-white px-3 py-3 ${
          bestValue ? "border-[#F5B400] bg-[#FFFBF0]" : "border-neutral-200"
        }`}
      >
        <View className="flex-row items-center gap-3">
          <View className="w-[52px] items-center">
            <Text className="text-xl font-bold text-[#F5B400]">{credits}</Text>
            <Text className="text-[10px] font-medium uppercase tracking-wide text-neutral-400">
              Credits
            </Text>
          </View>

          <View className="min-w-0 flex-1">
            {discountLabel || bestValue ? (
              <View className="mb-1 flex-row flex-wrap items-center gap-1">
                {discountLabel ? (
                  <View className="rounded bg-amber-100 px-1.5 py-0.5">
                    <Text className="text-[10px] font-bold tracking-wide text-[#B45309]">
                      {discountLabel}
                    </Text>
                  </View>
                ) : null}
                {bestValue ? (
                  <View className="rounded bg-[#F5B400] px-1.5 py-0.5">
                    <Text className="text-[10px] font-bold tracking-wide text-black">
                      BEST VALUE
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            <View className="flex-row items-baseline gap-1.5">
              <Text className="text-base font-bold text-neutral-900" numberOfLines={1}>
                {price}
              </Text>
              {comparePrice ? (
                <Text className="text-xs text-neutral-400 line-through" numberOfLines={1}>
                  {comparePrice}
                </Text>
              ) : null}
            </View>
            <Text className="mt-0.5 text-[11px] text-neutral-500" numberOfLines={1}>
              {perCredit}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Buy ${credits} credits`}
            accessibilityState={{ disabled: isDisabled }}
            disabled={isDisabled}
            onPress={onBuy}
            className={`h-10 min-w-[68px] items-center justify-center rounded-xl px-3 active:opacity-80 ${
              bestValue ? "bg-[#F5B400]" : "border border-neutral-300 bg-white"
            } ${isDisabled ? "opacity-50" : ""}`}
          >
            {loading ? (
              <BubbleBufferLoader />
            ) : (
              <Text
                className={`text-sm font-semibold ${
                  bestValue ? "text-neutral-900" : "text-neutral-700"
                }`}
              >
                Buy
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View
      className={`relative min-w-[30%] flex-1 rounded-2xl border bg-white px-3 pb-4 pt-5 ${
        bestValue ? "border-[#F5B400]" : "border-neutral-200"
      }`}
    >
      {bestValue ? (
        <View className="absolute -top-2.5 right-3 rounded bg-[#F5B400] px-2 py-0.5">
          <Text className="text-[10px] font-bold tracking-wide text-black">
            BEST VALUE
          </Text>
        </View>
      ) : null}

      <Text className="text-center text-lg font-bold text-[#F5B400]">
        {credits}
      </Text>
      <Text className="text-center text-[11px] font-medium text-neutral-400">
        Credits
      </Text>

      {discountLabel ? (
        <Text className="mt-3 text-center text-[11px] font-bold tracking-wide text-[#B45309]">
          {discountLabel}
        </Text>
      ) : (
        <View className="mt-3 h-4" />
      )}
      {comparePrice ? (
        <Text className="text-center text-xs text-neutral-400 line-through">
          {comparePrice}
        </Text>
      ) : null}
      <Text className="text-center text-base font-bold text-neutral-900">{price}</Text>
      <Text className="mt-1 text-center text-[11px] text-neutral-500">{perCredit}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Buy ${credits} credits`}
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        onPress={onBuy}
        className={`mt-4 items-center rounded-xl py-2.5 active:opacity-80 ${
          bestValue ? "bg-[#F5B400]" : "border border-neutral-300 bg-white"
        } ${isDisabled ? "opacity-50" : ""}`}
      >
        {loading ? (
          <BubbleBufferLoader />
        ) : (
          <Text
            className={`text-sm font-semibold ${
              bestValue ? "text-neutral-900" : "text-neutral-700"
            }`}
          >
            Buy
          </Text>
        )}
      </Pressable>
    </View>
  );
}
