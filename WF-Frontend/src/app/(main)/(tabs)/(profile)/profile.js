import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSelector } from "react-redux";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
  selectClientId,
} from "../../../store/slices/auth.slice";
import { getUnlockedProfiles } from "../../../../api/profile.api";
import {
  getClientProfile,
  sendProfileEmailOtp,
  updateClientProfile,
  uploadClientProfilePhoto,
} from "../../../../api/client.api";
import ScreenContainer, {
  HOME_SHELL_BACKGROUND,
} from "../../../../components/layout/ScreenContainer";
import EmailOtpVerifySheet from "../../../../components/profile/EmailOtpVerifySheet";
import ProfileEditSheet from "../../../../components/profile/ProfileEditSheet";
import ProfilePhotoPreviewModal from "../../../../components/profile/ProfilePhotoPreviewModal";
import ProfileWideLayout from "../../../../components/profile/ProfileWideLayout";
import { useIsAdmin } from "../../../../hooks/useIsAdmin";
import { useProducts } from "../../../../hooks/useProducts";
import { pickProfileImage } from "../../../../lib/pickProfileImage";
import { getApiErrorMessage } from "../../../../lib/apiError";
import { logoutSession } from "../../../../lib/logoutSession";
import { navigateWhenReady, prefetchRoute } from "../../../../lib/navigateWhenReady";
import {
  entityTypeFromProduct,
  formatUnlockedProfileLocation,
} from "../../../../lib/productEntityType";
import Toast from "../../../../lib/toast";
import {
  useCompactTabBarHeight,
  useIsWideAppLayout,
} from "../../../../lib/useIsWideAppLayout";

const UNLOCKED_PROFILE_PATH = "/(main)/(tabs)/(profile)/unlocked.profile";

/**
 * @param {string|null|undefined} value
 * @returns {string}
 */
function normalizeEmail(value) {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase();
}

/**
 * @param {object|null} profile
 * @returns {{ firstName: string; lastName: string; email: string; profilePhotoUrl: string }}
 */
function formFromProfile(profile) {
  return {
    firstName: profile?.first_name?.trim() ?? "",
    lastName: profile?.last_name?.trim() ?? "",
    email: profile?.email?.trim() ?? "",
    profilePhotoUrl: profile?.profile_photo_url?.trim() ?? "",
  };
}

/**
 * Native profile screen — read-only view; edit opens a modal sheet.
 *
 * @returns {import("react").ReactElement}
 */
export default function ProfileScreen() {
  const isWideLayout = useIsWideAppLayout();
  const tabBarHeight = useCompactTabBarHeight();
  const router = useRouter();
  const loggedIn = useSelector(selectIsLoggedIn);
  const clientId = useSelector(selectClientId);
  const sessionReady = useSelector(selectIsAuthReady);
  const profileOwnerRef = useRef(clientId);
  const adminFromSession = useIsAdmin();
  const { products } = useProducts();
  const [profile, setProfile] = useState(null);
  const isAdmin = adminFromSession || profile?.role === "admin";
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [unlockedProfiles, setUnlockedProfiles] = useState(
    /** @type {import("../../../../api/bodyguard.api").UnlockedBodyguardProfile[]} */ (
      []
    ),
  );
  const unlockedCountRef = useRef(0);
  unlockedCountRef.current = unlockedProfiles.length;
  const [unlockedLoading, setUnlockedLoading] = useState(false);
  const [unlockedError, setUnlockedError] = useState(null);

  const [editSheetVisible, setEditSheetVisible] = useState(false);
  const [photoPreviewUri, setPhotoPreviewUri] = useState(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [profilePhotoUrl, setProfilePhotoUrl] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [emailOtpSentFor, setEmailOtpSentFor] = useState(null);
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [emailOtp, setEmailOtp] = useState("");
  const [emailOtpError, setEmailOtpError] = useState(null);
  const [isResendingOtp, setIsResendingOtp] = useState(false);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  /** Cropped image waiting for Save changes (local uri + upload metadata). */
  const [pendingPhoto, setPendingPhoto] = useState(
    /** @type {import("../../../../lib/pickProfileImage.js").PickedProfileImage | null} */ (
      null
    ),
  );

  const loadProfile = useCallback(async () => {
    if (profileOwnerRef.current !== clientId) {
      profileOwnerRef.current = clientId;
      setProfile(null);
      setLoadError(null);
    }

    if (!sessionReady) {
      return;
    }

    if (!loggedIn) {
      setProfile(null);
      setLoadError(null);
      setIsLoading(false);
      setEditSheetVisible(false);
      setPhotoPreviewUri(null);
      setOtpModalVisible(false);
      return;
    }

    const ownerAtStart = clientId;
    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await getClientProfile();
      if (profileOwnerRef.current !== ownerAtStart) return;
      if (!data?.profile?.id) {
        throw new Error("Invalid profile data received from server.");
      }

      setProfile(data.profile);
      const form = formFromProfile(data.profile);
      setFirstName(form.firstName);
      setLastName(form.lastName);
      setEmail(form.email);
      setProfilePhotoUrl(form.profilePhotoUrl);
    } catch (error) {
      if (profileOwnerRef.current !== ownerAtStart) return;
      setLoadError(getApiErrorMessage(error, "Could not load your profile."));
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  }, [clientId, loggedIn, sessionReady]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const catalogProducts = useMemo(
    () =>
      products
        .filter((product) => product.is_active !== false)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [products],
  );

  useEffect(() => {
    if (catalogProducts.length === 0) return;

    const stillExists = catalogProducts.some(
      (product) => (product.id ?? product.slug) === selectedProductId,
    );
    if (stillExists) return;

    const preferred =
      catalogProducts.find((product) => entityTypeFromProduct(product)) ??
      catalogProducts[0];
    setSelectedProductId(preferred.id ?? preferred.slug ?? "");
  }, [catalogProducts, selectedProductId]);

  const selectedProduct = useMemo(
    () =>
      catalogProducts.find(
        (product) => (product.id ?? product.slug) === selectedProductId,
      ) ?? null,
    [catalogProducts, selectedProductId],
  );

  const selectedEntityType = useMemo(
    () => entityTypeFromProduct(selectedProduct),
    [selectedProduct],
  );

  const unlockOwnerRef = useRef(clientId);
  const unlockRequestOwnerRef = useRef(clientId);
  unlockRequestOwnerRef.current = clientId;

  const loadUnlockedProfiles = useCallback(async () => {
    if (unlockOwnerRef.current !== clientId) {
      unlockOwnerRef.current = clientId;
      unlockedCountRef.current = 0;
      setUnlockedProfiles([]);
      setUnlockedError(null);
    }

    if (!sessionReady || !loggedIn || (loggedIn && !clientId)) {
      setUnlockedProfiles([]);
      setUnlockedError(null);
      setUnlockedLoading(false);
      return;
    }

    if (!selectedEntityType) {
      setUnlockedProfiles([]);
      setUnlockedError(null);
      setUnlockedLoading(false);
      return;
    }

    // Only show the loading state on the first load; refreshes on focus happen
    // silently so the list doesn't flicker and new unlocks just appear.
    const ownerAtStart = clientId;
    const hasExisting = unlockedCountRef.current > 0;
    if (!hasExisting) setUnlockedLoading(true);
    setUnlockedError(null);

    try {
      const data = await getUnlockedProfiles({
        entity_type: selectedEntityType,
      });
      if (unlockRequestOwnerRef.current !== ownerAtStart) return;
      setUnlockedProfiles(Array.isArray(data) ? data : []);
    } catch (error) {
      if (!hasExisting) setUnlockedProfiles([]);
      setUnlockedError(
        hasExisting
          ? null
          : getApiErrorMessage(error, "Could not load unlocked profiles."),
      );
    } finally {
      setUnlockedLoading(false);
    }
  }, [clientId, loggedIn, selectedEntityType, sessionReady]);

  // Refetch every time the profile tab gains focus — profiles unlocked on the
  // listing page show up immediately, no manual reload needed.
  useFocusEffect(
    useCallback(() => {
      void loadUnlockedProfiles();
    }, [loadUnlockedProfiles]),
  );

  const getUnlockedLocation = useCallback((unlockedProfile) => {
    return formatUnlockedProfileLocation(
      unlockedProfile?.preferred_job_locations,
      unlockedProfile,
    );
  }, []);

  const handleOpenUnlocked = useCallback(
    async (unlockedProfile) => {
      if (!unlockedProfile?.id) return;

      const href = {
        pathname: UNLOCKED_PROFILE_PATH,
        params: {
          profileId: unlockedProfile.id,
          locationLabel: getUnlockedLocation(unlockedProfile),
          category:
            typeof unlockedProfile.category === "string"
              ? unlockedProfile.category
              : "",
        },
      };

      await prefetchRoute(router, href);
      navigateWhenReady(() => {
        router.push(href);
      });
    },
    [getUnlockedLocation, router],
  );

  const formattedPhone = useMemo(() => {
    if (!profile) {
      return "";
    }

    const code = profile.country_code?.trim();
    const phone = profile.phone?.trim();

    if (code && phone) {
      return `${code} ${phone}`;
    }

    return phone ?? "";
  }, [profile]);

  const locationLine = useMemo(() => {
    if (!profile) {
      return "Not set";
    }

    const parts = [profile.city, profile.state, profile.country]
      .map((part) => part?.trim())
      .filter(Boolean);

    return parts.length > 0 ? parts.join(", ") : "Not set";
  }, [profile]);

  const emailChanged = useMemo(() => {
    if (!profile) return false;
    return normalizeEmail(email) !== normalizeEmail(profile.email);
  }, [email, profile]);

  const hasEditChanges = useMemo(() => {
    if (!profile) return false;
    if (pendingPhoto) return true;
    if (emailChanged) return true;
    if (firstName.trim() !== (profile.first_name?.trim() ?? "")) return true;
    if (lastName.trim() !== (profile.last_name?.trim() ?? "")) return true;
    return false;
  }, [profile, pendingPhoto, emailChanged, firstName, lastName]);

  const resetEditForm = useCallback(() => {
    const form = formFromProfile(profile);
    setFirstName(form.firstName);
    setLastName(form.lastName);
    setEmail(form.email);
    setProfilePhotoUrl(form.profilePhotoUrl);
    setEmailOtpSentFor(null);
    setEmailOtp("");
    setEmailOtpError(null);
    setOtpModalVisible(false);
    setPendingPhoto(null);
  }, [profile]);

  const handleLogout = useCallback(async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    try {
      resetEditForm();
      setEditSheetVisible(false);
      setPhotoPreviewUri(null);
      setOtpModalVisible(false);
      await logoutSession();
      Toast.show({
        type: "success",
        text1: "Signed out",
        text2: "You have been logged out of your account.",
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not log out",
        text2: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setIsLoggingOut(false);
    }
  }, [isLoggingOut, resetEditForm]);

  const handleOpenEdit = () => {
    resetEditForm();
    setEditSheetVisible(true);
  };

  const handleCloseEdit = () => {
    resetEditForm();
    setEditSheetVisible(false);
  };

  const buildUpdatePayload = useCallback(
    (/** @type {string|undefined} */ otp) => {
      /** @type {Parameters<typeof updateClientProfile>[0]} */
      const payload = {};

      const trimmedFirst = firstName.trim();
      const trimmedLast = lastName.trim();
      const trimmedEmail = email.trim();

      if (trimmedFirst && trimmedFirst !== profile?.first_name?.trim()) {
        payload.first_name = trimmedFirst;
      }
      if (trimmedLast && trimmedLast !== profile?.last_name?.trim()) {
        payload.last_name = trimmedLast;
      }

      if (emailChanged && trimmedEmail) {
        payload.email = trimmedEmail;
        if (otp) {
          payload.email_otp = otp;
        }
      }

      return payload;
    },
    [email, emailChanged, firstName, lastName, profile],
  );

  const handlePickPhoto = async (/** @type {"camera"|"library"} */ source) => {
    if (isPickingPhoto || isSaving) return;

    setIsPickingPhoto(true);
    try {
      const picked = await pickProfileImage(source);
      if (!picked) return;

      setPendingPhoto(picked);
      setProfilePhotoUrl(picked.uri);
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not open photo",
        text2: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setIsPickingPhoto(false);
    }
  };

  const handleSendEmailOtp = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      Toast.show({
        type: "error",
        text1: "Email required",
        text2: "Enter a new email address first.",
      });
      return;
    }

    setIsSendingOtp(true);
    try {
      const data = await sendProfileEmailOtp({ email: trimmedEmail });
      setEmailOtpSentFor(normalizeEmail(trimmedEmail));
      setEmailOtp("");
      setEmailOtpError(null);
      setOtpModalVisible(true);
      Toast.show({
        type: "success",
        text1: "OTP sent",
        text2: data?.message ?? "Check your email for the verification code.",
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not send OTP",
        text2: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleResendEmailOtp = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;

    setIsResendingOtp(true);
    try {
      await sendProfileEmailOtp({ email: trimmedEmail });
      setEmailOtpSentFor(normalizeEmail(trimmedEmail));
      setEmailOtpError(null);
      Toast.show({
        type: "success",
        text1: "OTP resent",
        text2: "A new code was sent to your email.",
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not resend OTP",
        text2: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setIsResendingOtp(false);
    }
  };

  const submitProfileUpdate = async (/** @type {string|undefined} */ otp) => {
    const payload = buildUpdatePayload(otp);
    const hasFieldChanges = Object.keys(payload).length > 0;
    const hasPendingPhoto = pendingPhoto !== null;

    if (!hasFieldChanges && !hasPendingPhoto) {
      Toast.show({
        type: "error",
        text1: "No changes",
        text2: "Update at least one field before saving.",
      });
      return;
    }

    if (emailChanged && hasFieldChanges && !otp) {
      Toast.show({
        type: "error",
        text1: "Verification required",
        text2: "Send an OTP and verify your new email.",
      });
      return;
    }

    setIsSaving(true);
    try {
      if (hasPendingPhoto && pendingPhoto) {
        const photoData = await uploadClientProfilePhoto(pendingPhoto);
        setPendingPhoto(null);
        if (photoData?.profile) {
          setProfile(photoData.profile);
          setProfilePhotoUrl(photoData.profile.profile_photo_url?.trim() ?? "");
        }
      }

      if (hasFieldChanges) {
        const data = await updateClientProfile(payload);
        if (data?.profile) {
          setProfile(data.profile);
          const form = formFromProfile(data.profile);
          setFirstName(form.firstName);
          setLastName(form.lastName);
          setEmail(form.email);
          setProfilePhotoUrl(form.profilePhotoUrl);
        }
      }

      setEditSheetVisible(false);
      setOtpModalVisible(false);
      setEmailOtp("");
      setEmailOtpError(null);
      setEmailOtpSentFor(null);
      Toast.show({
        type: "success",
        text1: "Profile updated",
        text2: "Your changes have been saved.",
      });
    } catch (error) {
      const message = getApiErrorMessage(error, "Please try again.");
      if (otp) {
        setEmailOtpError(message);
      } else {
        Toast.show({
          type: "error",
          text1: "Could not save profile",
          text2: message,
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveProfile = async () => {
    const hasFieldChanges = Object.keys(buildUpdatePayload(undefined)).length > 0;

    if (emailChanged && hasFieldChanges) {
      const sentFor = emailOtpSentFor;
      const current = normalizeEmail(email);
      if (!sentFor || sentFor !== current) {
        Toast.show({
          type: "error",
          text1: "Verify email",
          text2: "Tap Send OTP to verify your new email address.",
        });
        return;
      }
      setEmailOtpError(null);
      setOtpModalVisible(true);
      return;
    }

    await submitProfileUpdate(undefined);
  };

  const handleConfirmEmailOtp = async () => {
    if (emailOtp.trim().length !== 6) {
      setEmailOtpError("Enter the 6-digit code from your email.");
      return;
    }
    setEmailOtpError(null);
    await submitProfileUpdate(emailOtp.trim());
  };

  useEffect(() => {
    const current = normalizeEmail(email);
    if (emailOtpSentFor && emailOtpSentFor !== current) {
      setEmailOtpSentFor(null);
      setEmailOtp("");
    }
  }, [email, emailOtpSentFor]);

  const displayName = profile
    ? [profile.first_name, profile.last_name]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join(" ") || "Your profile"
    : "";

  return (
    <ScreenContainer
      fullWidth={isWideLayout}
      compactPage={!isWideLayout}
      shellBackground={isWideLayout ? HOME_SHELL_BACKGROUND : "#FFFFFF"}
      className={isWideLayout ? "pb-0 pt-4" : "pb-0 pt-3"}
      innerStyle={isWideLayout ? undefined : { paddingBottom: tabBarHeight }}
    >
      <View className="min-h-0 min-w-0 w-full flex-1">
        <ProfileWideLayout
          compact={!isWideLayout}
          isLoggedIn={loggedIn}
          isLoading={isLoading}
          loadError={loadError}
          onRetry={loadProfile}
          profile={profile}
          displayName={displayName}
          isAdmin={isAdmin}
          formattedPhone={formattedPhone}
          locationLine={locationLine}
          onEdit={handleOpenEdit}
          onPhotoPreview={(uri) => setPhotoPreviewUri(uri)}
          onLogout={() => void handleLogout()}
          isLoggingOut={isLoggingOut}
          products={catalogProducts}
          selectedProductId={selectedProductId}
          onSelectProduct={setSelectedProductId}
          unlockedProfiles={unlockedProfiles}
          unlockedLoading={unlockedLoading}
          unlockedError={unlockedError}
          onRetryUnlocked={() => void loadUnlockedProfiles()}
          onOpenUnlocked={(item) => void handleOpenUnlocked(item)}
          getUnlockedLocation={getUnlockedLocation}
          hasUnlockEntityType={Boolean(selectedEntityType)}
        />
      </View>

      <ProfilePhotoPreviewModal
        visible={Boolean(photoPreviewUri)}
        uri={photoPreviewUri}
        onClose={() => setPhotoPreviewUri(null)}
      />

      <ProfileEditSheet
        visible={editSheetVisible}
        hasChanges={hasEditChanges}
        formattedPhone={formattedPhone}
        profilePhotoUrl={profilePhotoUrl}
        onPhotoPreview={() => {
          const uri = profilePhotoUrl?.trim();
          if (uri) setPhotoPreviewUri(uri);
        }}
        firstName={firstName}
        onFirstNameChange={setFirstName}
        lastName={lastName}
        onLastNameChange={setLastName}
        email={email}
        onEmailChange={setEmail}
        emailChanged={emailChanged}
        emailOtpSentFor={emailOtpSentFor}
        normalizedEmail={normalizeEmail(email)}
        isSaving={isSaving}
        isSendingOtp={isSendingOtp}
        isUploadingPhoto={isSaving || isPickingPhoto}
        onTakePhoto={() => handlePickPhoto("camera")}
        onUploadPhoto={() => handlePickPhoto("library")}
        onSendEmailOtp={handleSendEmailOtp}
        onSave={handleSaveProfile}
        onClose={handleCloseEdit}
      />

      <EmailOtpVerifySheet
        visible={otpModalVisible}
        email={email.trim()}
        otp={emailOtp}
        errorMessage={emailOtpError}
        onOtpChange={(value) => {
          setEmailOtp(value);
          if (emailOtpError) setEmailOtpError(null);
        }}
        isConfirming={isSaving}
        isResending={isResendingOtp}
        onConfirm={handleConfirmEmailOtp}
        onResend={handleResendEmailOtp}
        onCancel={() => {
          if (!isSaving) {
            setOtpModalVisible(false);
            setEmailOtpError(null);
          }
        }}
      />
    </ScreenContainer>
  );
}
