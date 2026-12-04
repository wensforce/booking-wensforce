import { useState } from "react";
import { Platform, ScrollView, View } from "react-native";
import { HOME_SHELL_BACKGROUND } from "../layout/ScreenContainer";
import HomeFaqs from "./HomeFaqs";
import HomeFeaturedProfiles from "./HomeFeaturedProfiles";
import HomeHowItWorks from "./HomeHowItWorks";
import HomeUseCases from "./HomeUseCases";
import HomeWhyWensForce from "./HomeWhyWensForce";
import HomeWideFooter from "./HomeWideFooter";
import HomeWideStage from "./HomeWideStage";

/**
 * Desktop / laptop home — a full-height first screen, then later sections on scroll.
 *
 * @param {object} props
 * @param {(target: import("./homeServices").ProductTypeRoute) => void} [props.navigateToProductType]
 * @returns {import("react").ReactElement}
 */
export default function HomeWideLayout({ navigateToProductType }) {
  const [paneHeight, setPaneHeight] = useState(0);

  return (
    <View
      className="min-h-0 flex-1"
      style={{ backgroundColor: HOME_SHELL_BACKGROUND }}
      onLayout={(event) => {
        const nextHeight = Math.round(event.nativeEvent.layout.height);
        if (nextHeight <= 0) return;
        setPaneHeight((current) => (current === nextHeight ? current : nextHeight));
      }}
    >
      <ScrollView
        className="min-h-0 flex-1"
        style={{ flex: 1, backgroundColor: HOME_SHELL_BACKGROUND }}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator
      >
        <HomeWideStage
          height={paneHeight}
          navigateToProductType={navigateToProductType}
        />
        {Platform.OS === "web" ? <HomeHowItWorks /> : null}
        {Platform.OS === "web" ? (
          <HomeFeaturedProfiles navigateToProductType={navigateToProductType} />
        ) : null}
        {Platform.OS === "web" ? <HomeWhyWensForce /> : null}
        {Platform.OS === "web" ? (
          <HomeUseCases navigateToProductType={navigateToProductType} />
        ) : null}
        {Platform.OS === "web" ? <HomeFaqs /> : null}
        <HomeWideFooter />
      </ScrollView>
    </View>
  );
}
