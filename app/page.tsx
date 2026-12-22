import { isChristmasEnabled } from "./holiday";
import NexoApp from "./NexoApp";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <NexoApp
      config={{
        clerkPublishableKey: process.env.VITE_CLERK_PUBLISHABLE_KEY ?? "",
        neonDataApiUrl: process.env.VITE_NEON_DATA_API_URL ?? "",
        christmasEnabled: isChristmasEnabled(process.env.VITE_CHRISTMAS_ENABLED),
      }}
    />
  );
}
