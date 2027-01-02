import { redirect } from "next/navigation";
import { isKeyless } from "@/lib/mode";
import { SignUp } from "@clerk/nextjs";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  // Keyless deployments have no accounts: go straight to the boards.
  if (isKeyless()) redirect("/dashboard");

  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <SignUp />
    </div>
  );
}
