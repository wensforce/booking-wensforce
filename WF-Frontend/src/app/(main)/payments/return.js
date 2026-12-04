import { useLocalSearchParams } from "expo-router";
import PaymentReturnView from "../../../components/booking/PaymentReturnView";

/**
 * Cashfree `order_meta.return_url` lands here with `order_id`.
 *
 * @returns {import("react").ReactElement}
 */
export default function PaymentReturnScreen() {
  const params = useLocalSearchParams();
  const orderId =
    (typeof params.order_id === "string" ? params.order_id.trim() : "") ||
    (typeof params.orderId === "string" ? params.orderId.trim() : "");

  return <PaymentReturnView orderId={orderId} />;
}
