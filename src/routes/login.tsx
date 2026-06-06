import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/components/apex/LoginPage";
import { AuthProvider } from "@/context/auth";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign In — ApexBench" },
      {
        name: "description",
        content: "Sign in or create your ApexBench account to track your scores on the global leaderboard.",
      },
    ],
  }),
  component: Login,
});

function Login() {
  return (
    <AuthProvider>
      <LoginPage />
    </AuthProvider>
  );
}
