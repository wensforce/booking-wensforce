import { Text, TextInput, View } from "react-native";
import Select from "./Select";

/**
 * Phone number field with a country-code prefix and phone-pad keyboard.
 * When `countries` and `onCountryChange` are provided, the prefix opens a
 * searchable picker of country names with dial codes.
 *
 * @param {object} props
 * @param {string} props.value - Current phone number value.
 * @param {(text: string) => void} props.onChangeText - Called when the number changes.
 * @param {string} [props.countryCode="+91"] - Displayed country dial code.
 * @param {string} [props.country] - Selected country name (picker value).
 * @param {(value: string) => void} [props.onCountryChange] - Called when a country is picked.
 * @param {{ label: string; value: string }[]} [props.countries] - Country options with names and dial codes.
 * @param {string} [props.placeholder="Phone Number"] - Placeholder text.
 * @param {boolean} [props.editable=true] - Disables the number field and country picker when false.
 * @param {"dark"|"light"} [props.tone="dark"]
 * @returns {import("react").ReactElement}
 */
export default function PhoneInput({
  value,
  onChangeText,
  countryCode = "+91",
  country,
  onCountryChange,
  countries,
  placeholder = "Phone Number",
  editable = true,
  tone = "dark",
  ...props
}) {
  const canPickCountry =
    Array.isArray(countries) &&
    countries.length > 0 &&
    typeof onCountryChange === "function";

  const shellClass =
    tone === "light"
      ? "flex-row overflow-hidden rounded-xl border border-neutral-200 bg-white"
      : "flex-row overflow-hidden rounded-2xl border border-white/10 bg-surface";
  const dividerClass =
    tone === "light" ? "border-neutral-200" : "border-white/10";

  return (
    <View className={shellClass}>
      {canPickCountry ? (
        <Select
          compact
          className={`shrink-0 border-r ${dividerClass}`}
          value={country}
          onValueChange={onCountryChange}
          items={countries}
          triggerLabel={countryCode}
          placeholder="Select country"
          searchable
          searchPlaceholder="Search country..."
          enabled={editable}
        />
      ) : (
        <View className={`justify-center border-r ${dividerClass} px-4 py-4`}>
          <Text className="text-base text-foreground">{countryCode}</Text>
        </View>
      )}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        keyboardType="phone-pad"
        editable={editable}
        className="flex-1 px-4 py-4 text-base text-foreground"
        {...props}
      />
    </View>
  );
}
