import type { OrderStatus } from "@prisma/client";
import type { Locale } from "./i18n";

export const orderStatusLabels: Record<OrderStatus, Record<Locale, string>> = {
  PRELIMINARY_CALC: { ru: "Предварительный расчёт", "uz-Latn": "Dastlabki hisob" },
  MEASUREMENT: { ru: "Замер и согласование", "uz-Latn": "O‘lchov va kelishuv" },
  ESTIMATE_APPROVED: { ru: "Смета согласована", "uz-Latn": "Smeta tasdiqlandi" },
  PREPAYMENT_PAID: { ru: "Предоплата внесена", "uz-Latn": "Oldindan to‘lov qilindi" },
  IN_PRODUCTION: { ru: "В изготовлении", "uz-Latn": "Tayyorlanmoqda" },
  INSTALLATION: { ru: "Установка", "uz-Latn": "O‘rnatish" },
  COMPLETED: { ru: "Завершён", "uz-Latn": "Yakunlandi" },
  CANCELLED: { ru: "Отменён", "uz-Latn": "Bekor qilindi" },
};

const fulfillment = {
  PREPAYMENT_PAID: "IN_PRODUCTION",
  IN_PRODUCTION: "INSTALLATION",
  INSTALLATION: "COMPLETED",
} as const;

export function nextFulfillmentStatus(status: OrderStatus): (typeof fulfillment)[keyof typeof fulfillment] | undefined {
  return fulfillment[status as keyof typeof fulfillment];
}
