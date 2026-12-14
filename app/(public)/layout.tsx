import { Footer } from "@/components/layout/footer";
import { PublicChrome } from "@/components/layout/public-chrome";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <PublicChrome footer={<Footer />}>{children}</PublicChrome>;
}
