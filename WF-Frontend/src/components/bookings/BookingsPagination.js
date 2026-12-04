import { Pressable, Text, View } from "react-native";

/**
 * @param {object} props
 * @param {number} props.page
 * @param {number} props.pageCount
 * @param {number} props.total
 * @param {number} props.pageSize
 * @param {(page: number) => void} props.onPageChange
 * @param {boolean} [props.compact=false]
 * @param {string} [props.noun="bookings"]
 * @returns {import("react").ReactElement}
 */
export default function BookingsPagination({
  page,
  pageCount,
  total,
  pageSize,
  onPageChange,
  compact = false,
  noun = "bookings",
}) {
  if (total === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1);
  const visiblePages =
    pages.length <= 5
      ? pages
      : pages.filter(
          (value) =>
            value === 1 ||
            value === pageCount ||
            Math.abs(value - page) <= 1,
        );

  return (
    <View
      className={`mt-1 gap-3 ${
        compact ? "" : "flex-row items-center justify-between"
      }`}
    >
      <Text className="text-xs text-neutral-400">
        Showing {start} – {end} of {total} {noun}
      </Text>
      <View className="flex-row items-center gap-1.5">
        <Pressable
          disabled={page <= 1}
          onPress={() => onPageChange(page - 1)}
          className="h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white"
          style={{ opacity: page <= 1 ? 0.4 : 1 }}
        >
          <Text className="text-sm text-neutral-900">‹</Text>
        </Pressable>
        {visiblePages.map((value) => {
          const active = value === page;
          return (
            <Pressable
              key={value}
              onPress={() => onPageChange(value)}
              className="h-8 min-w-8 items-center justify-center rounded-lg px-2"
              style={{
                backgroundColor: active ? "#171717" : "#FFFFFF",
                borderWidth: 1,
                borderColor: active ? "#171717" : "#E5E5E5",
              }}
            >
              <Text
                className="text-xs font-semibold"
                style={{ color: active ? "#FFFFFF" : "#171717" }}
              >
                {value}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          disabled={page >= pageCount}
          onPress={() => onPageChange(page + 1)}
          className="h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white"
          style={{ opacity: page >= pageCount ? 0.4 : 1 }}
        >
          <Text className="text-sm text-neutral-900">›</Text>
        </Pressable>
      </View>
    </View>
  );
}
