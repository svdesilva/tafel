import { redirect } from "next/navigation";
import { isKeyless } from "@/lib/mode";
import { SignIn } from "@clerk/nextjs";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  // Keyless deployments have no accounts: go straight to the boards.
  if (isKeyless()) redirect("/dashboard");

  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <SignIn />
    </div>
  );
}
