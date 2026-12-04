import { Pressable, Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { clearRoleLookup, selectRoleError } from "../../app/store/slices/auth.slice";

/**
 * Shown when the profile read that decides admin vs client failed.
 * Stops the full-screen spinner and offers a retry.
 *
 * @returns {import("react").ReactElement|null}
 */
export default function RoleLookupError() {
  const dispatch = useDispatch();
  const roleError = useSelector(selectRoleError);

  if (!roleError) return null;

  return (
    <View className="flex-1 items-center justify-center gap-3 bg-white px-6">
      <Text className="text-center text-sm text-neutral-600">{roleError}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => dispatch(clearRoleLookup())}
        className="active:opacity-80"
      >
        <Text className="text-sm font-semibold text-neutral-900">Try again</Text>
      </Pressable>
    </View>
  );
}
