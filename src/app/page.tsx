import { getModels } from "@/lib/store-models";
import { Showroom } from "@/components/Showroom";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  return <Showroom models={await getModels()} />;
}
