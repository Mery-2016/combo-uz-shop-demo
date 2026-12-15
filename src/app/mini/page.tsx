import { getModels } from "@/lib/store-models";
import { MiniStore } from "./MiniStore";

export const dynamic = "force-dynamic";

export default async function MiniPage() {
  return <MiniStore models={await getModels()} />;
}
