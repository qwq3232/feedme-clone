import { Converter } from "@/components/converter/converter";
import { Toaster } from "@/components/ui/toast";

export default function Home() {
  return (
    <Toaster>
      <Converter />
    </Toaster>
  );
}
