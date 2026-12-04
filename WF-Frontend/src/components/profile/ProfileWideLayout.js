import { Ionicons } from "@expo/vector-icons";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import LoginRequiredPrompt from "../auth/LoginRequiredPrompt";
import UnlockedProfilesSection from "./UnlockedProfilesSection";

const CARD_SHADOW = {
  shadowColor: "#0B0B0B",
  shadowOpacity: 0.06,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

/**
 * @param {boolean} compact
 * @returns {import("react-native").ViewStyle}
 */
function cardSurfaceStyle(compact) {
  return compact
    ? {
        ...CARD_SHADOW,
        marginHorizontal: 2,
      }
    : CARD_SHADOW;
}

const ACCENT = "#E5AF25";

/**
 * @param {string|null|undefined} status
 * @returns {string}
 */
function formatAccountStatus(status) {
  const value = status?.trim();
  if (!value) return "Active";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

/**
 * @param {object} props
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.label
 * @param {string} props.value
 * @param {boolean} [props.compact=false]
 * @returns {import("react").ReactElement}
 */
function InfoTile({ icon, label, value, compact = false }) {
  return (
    <View
      className={`flex-row items-start gap-3 rounded-2xl bg-[#F7F4EC] ${
        compact ? "px-3 py-3" : "px-4 py-4"
      }`}
    >
      <View className="mt-0.5 h-9 w-9 items-center justify-center rounded-full bg-white">
        <Ionicons name={icon} size={16} color={ACCENT} />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="text-[10px] font-semibold tracking-[0.14em] text-neutral-400">
          {label}
        </Text>
        <Text
          className="mt-1 text-sm font-semibold text-neutral-900"
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

/**
 * @param {object} props
 * @param {boolean} props.compact
 * @param {string} props.photoUrl
 * @param {string} props.displayName
 * @param {boolean} [props.isAdmin=false]
 * @param {() => void} props.onPhotoPress
 * @param {() => void} props.onEdit
 * @param {() => void} props.onLogout
 * @param {boolean} [props.isLoggingOut=false]
 * @returns {import("react").ReactElement}
 */
function ProfileHero({
  compact,
  photoUrl,
  displayName,
  isAdmin = false,
  onPhotoPress,
  onEdit,
  onLogout,
  isLoggingOut = false,
}) {
  const photo = photoUrl ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="View profile photo"
      onPress={onPhotoPress}
      className="active:opacity-90"
    >
      <Image
        source={{ uri: photoUrl }}
        className={`rounded-full border-2 border-white bg-neutral-100 ${
          compact ? "h-24 w-24" : "h-28 w-28"
        }`}
        accessibilityLabel="Profile photo"
      />
    </Pressable>
  ) : (
    <View
      className={`items-center justify-center rounded-full border-2 border-white bg-neutral-100 ${
        compact ? "h-24 w-24" : "h-28 w-28"
      }`}
    >
      <Ionicons name="person-outline" size={compact ? 36 : 42} color={ACCENT} />
    </View>
  );

  

  const editButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Edit profile"
      onPress={onEdit}
      className={`min-w-0 flex-1 flex-row items-center justify-center gap-2 rounded-full border border-[#E5AF25] bg-white active:opacity-80 ${
        compact ? "px-4 py-2.5" : "px-4 py-2"
      }`}
    >
      <Ionicons name="create-outline" size={16} color={ACCENT} />
      <Text className="text-sm font-semibold text-[#C8960A]">Edit Profile</Text>
    </Pressable>
  );

  const logoutButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Log out"
      disabled={isLoggingOut}
      onPress={onLogout}
      className={`min-w-0 flex-1 flex-row items-center justify-center gap-2 rounded-full border border-red-200 bg-red-50 active:opacity-80 ${
        compact ? "px-4 py-2.5" : "px-4 py-2"
      } ${isLoggingOut ? "opacity-60" : ""}`}
    >
      {isLoggingOut ? (
        <BubbleBufferLoader />
      ) : (
        <Ionicons name="log-out-outline" size={16} color="#B91C1C" />
      )}
      <Text className="text-sm font-semibold text-red-700">Log out</Text>
    </Pressable>
  );

  const heroActions = (
    <View className={`flex-row gap-2 ${compact ? "mt-4 w-full" : ""}`}>
      {editButton}
      {logoutButton}
    </View>
  );

  const adminTag = isAdmin ? (
    <View
      className={`mt-2 rounded-full bg-green-50 px-2.5 py-1 ${
        compact ? "self-center" : "self-start"
      }`}
    >
      <Text className="text-xs font-semibold text-green-700">Admin account</Text>
    </View>
  ) : null;

  if (compact) {
    return (
      <View
        className="items-center overflow-visible rounded-[24px] bg-white px-5 py-6"
        style={cardSurfaceStyle(true)}
      >
        {photo}
        <Text className="mt-4 text-2xl font-bold text-neutral-900">
          {displayName}
        </Text>
        {adminTag}
        {heroActions}
      </View>
    );
  }

  return (
    <View
      className="flex-row items-center overflow-visible rounded-[28px] bg-white px-6 py-6"
      style={cardSurfaceStyle(false)}
    >
      {photo}
      <View className="ml-5 min-w-0 flex-1 gap-3">
        <Text className="text-3xl font-bold text-neutral-900" numberOfLines={1}>
          {displayName}
        </Text>
        {adminTag}
        {heroActions}
      </View>
    </View>
  );
}

/**
 * @param {object} props
 * @param {boolean} props.compact
 * @param {string} props.status
 * @returns {import("react").ReactElement}
 */
function AccountOverview({ compact, status }) {
  const rows = [
    { label: "Account Status", value: formatAccountStatus(status), live: true },
  ];

  return (
    <View
      className={`overflow-visible bg-white ${
        compact ? "rounded-[24px] px-4 py-4" : "rounded-[28px] px-5 py-5"
      }`}
      style={cardSurfaceStyle(compact)}
    >
      <View className="mb-4 flex-row items-center gap-2">
        <View className="h-8 w-8 items-center justify-center rounded-full border border-[#E5AF25]/40 bg-[#FFF8E8]">
          <Ionicons name="shield-checkmark-outline" size={16} color={ACCENT} />
        </View>
        <Text className="text-base font-bold text-neutral-900">
          Account Overview
        </Text>
      </View>

      <View className={compact ? "gap-3" : "gap-4"}>
        {rows.map((row) => (
          <View
            key={row.label}
            className="flex-row items-center justify-between"
          >
            <Text className="text-sm text-neutral-500">{row.label}</Text>
            {row.live ? (
              <View className="flex-row items-center gap-1.5">
                <View className="h-2 w-2 rounded-full bg-[#E5AF25]" />
                <Text className="text-sm font-semibold text-neutral-900">
                  {row.value}
                </Text>
              </View>
            ) : (
              <Text className="text-sm font-semibold text-neutral-900">
                {row.value}
              </Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Profile dashboard — compact (phone / iPad) or wide (desktop) card layout.
 *
 * @param {object} props
 * @param {boolean} [props.compact=false]
 * @param {boolean} props.isLoading
 * @param {string|null} props.loadError
 * @param {() => void} props.onRetry
 * @param {object|null} props.profile
 * @param {string} props.displayName
 * @param {boolean} [props.isAdmin=false]
 * @param {string} props.formattedPhone
 * @param {string} props.locationLine
 * @param {() => void} props.onEdit
 * @param {(uri: string) => void} props.onPhotoPreview
 * @param {boolean} [props.isLoggedIn]
 * @param {() => void} props.onLogout
 * @param {boolean} [props.isLoggingOut]
 * @param {{ id?: string; slug?: string; name?: string }[]} [props.products]
 * @param {string} [props.selectedProductId]
 * @param {(productId: string) => void} [props.onSelectProduct]
 * @param {import("../../api/bodyguard.api").UnlockedBodyguardProfile[]} [props.unlockedProfiles]
 * @param {boolean} [props.unlockedLoading]
 * @param {string|null} [props.unlockedError]
 * @param {() => void} [props.onRetryUnlocked]
 * @param {(profile: import("../../api/bodyguard.api").UnlockedBodyguardProfile) => void} [props.onOpenUnlocked]
 * @param {(profile: import("../../api/bodyguard.api").UnlockedBodyguardProfile) => string} [props.getUnlockedLocation]
 * @param {boolean} [props.hasUnlockEntityType]
 * @returns {import("react").ReactElement}
 */
export default function ProfileWideLayout({
  compact = false,
  isLoggedIn = false,
  isLoading,
  loadError,
  onRetry,
  profile,
  displayName,
  isAdmin = false,
  formattedPhone,
  locationLine,
  onEdit,
  onPhotoPreview,
  onLogout,
  isLoggingOut = false,
  products = [],
  selectedProductId = "",
  onSelectProduct,
  unlockedProfiles = [],
  unlockedLoading = false,
  unlockedError = null,
  onRetryUnlocked,
  onOpenUnlocked,
  getUnlockedLocation,
  hasUnlockEntityType = false,
}) {
  if (!isLoggedIn) {
    return (
      <ScrollView
        className="min-w-0 flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerClassName={compact ? "pb-8 pt-1" : "pb-10 pt-2"}
        contentContainerStyle={compact ? { paddingHorizontal: 6 } : undefined}
      >
        <View
          className={`overflow-visible bg-white ${
            compact ? "rounded-[24px]" : "rounded-[28px]"
          }`}
          style={cardSurfaceStyle(compact)}
        >
          <LoginRequiredPrompt
            compact={compact}
            title="Sign in to view your profile"
            message="Manage your account details, photo, and contact info after you sign in."
          />
        </View>
      </ScrollView>
    );
  }

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center">
        <BubbleBufferLoader />
        <Text className="mt-3 text-sm text-neutral-500">Loading profile...</Text>
      </View>
    );
  }

  if (loadError || !profile) {
    return (
      <View className="flex-1 items-center justify-center px-6">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-[#FFF8E8]">
          <Ionicons name="alert-circle-outline" size={24} color={ACCENT} />
        </View>
        <Text className="mt-3 text-center text-sm text-neutral-500">
          {loadError ?? "Could not load your profile."}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          className="mt-3 active:opacity-80"
        >
          <Text className="text-sm font-semibold text-[#C8960A]">Try again</Text>
        </Pressable>
      </View>
    );
  }

  const photoUrl = profile.profile_photo_url?.trim() ?? "";
  const infoTiles = [
    {
      icon: /** @type {const} */ ("call-outline"),
      label: "PHONE",
      value: formattedPhone || "Not set",
    },
    {
      icon: /** @type {const} */ ("mail-outline"),
      label: "EMAIL",
      value: profile.email?.trim() || "Not set",
    },
    {
      icon: /** @type {const} */ ("location-outline"),
      label: "LOCATION",
      value: locationLine,
    },
    {
      icon: /** @type {const} */ ("navigate-outline"),
      label: "PINCODE",
      value: profile.pincode?.trim() || "Not set",
    },
  ];

  const personalInfo = (
    <View
      className={`overflow-visible bg-white ${
        compact ? "rounded-[24px] px-3 py-3" : "rounded-[28px] px-5 py-5"
      }`}
      style={cardSurfaceStyle(compact)}
    >
      {!compact ? (
        <Text className="mb-4 text-lg font-bold text-neutral-900">
          Personal Information
        </Text>
      ) : null}
      {compact ? (
        <View className="gap-2.5">
          {infoTiles.map((tile) => (
            <InfoTile
              key={tile.label}
              compact
              icon={tile.icon}
              label={tile.label}
              value={tile.value}
            />
          ))}
        </View>
      ) : (
        <View className="gap-3">
          {infoTiles.map((tile) => (
            <InfoTile
              key={tile.label}
              icon={tile.icon}
              label={tile.label}
              value={tile.value}
            />
          ))}
        </View>
      )}
    </View>
  );

  const unlockedSection = onSelectProduct ? (
    <UnlockedProfilesSection
      compact={compact}
      products={products}
      selectedProductId={selectedProductId}
      onSelectProduct={onSelectProduct}
      profiles={unlockedProfiles}
      isLoading={unlockedLoading}
      loadError={unlockedError}
      onRetry={onRetryUnlocked ?? (() => {})}
      onOpenProfile={onOpenUnlocked ?? (() => {})}
      getLocationLabel={getUnlockedLocation ?? (() => "Location unavailable")}
      hasEntityType={hasUnlockEntityType}
    />
  ) : null;

  return (
    <ScrollView
      className="min-w-0 flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerClassName={compact ? "gap-3 pb-8 pt-1" : "gap-4 pb-10 pt-2"}
      contentContainerStyle={compact ? { paddingHorizontal: 6 } : undefined}
    >
      

      {compact ? (
        <>
          <ProfileHero
            compact
            photoUrl={photoUrl}
            displayName={displayName}
            isAdmin={isAdmin}
            onPhotoPress={() => {
              if (photoUrl) onPhotoPreview(photoUrl);
            }}
            onEdit={onEdit}
            onLogout={onLogout}
            isLoggingOut={isLoggingOut}
          />
          {personalInfo}
          <AccountOverview compact status={profile.status} />
          {unlockedSection}
        </>
      ) : (
        <View className="w-full flex-row items-start gap-4">
          <View className="min-w-0 flex-1 gap-4">
            <ProfileHero
              compact={false}
              photoUrl={photoUrl}
              displayName={displayName}
              isAdmin={isAdmin}
              onPhotoPress={() => {
                if (photoUrl) onPhotoPreview(photoUrl);
              }}
              onEdit={onEdit}
              onLogout={onLogout}
              isLoggingOut={isLoggingOut}
            />
            {personalInfo}
          </View>
          <View className="min-w-0 flex-1 gap-4">
            {unlockedSection}
            <AccountOverview compact={false} status={profile.status} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}
