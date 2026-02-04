import { LoginIcon, LogoutIcon } from "@/components/icons";
import { Button } from "./Button";
import { useAuth } from "@/hooks";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "react-hot-toast";

export function AuthButton() {
  const navigate = useNavigate();
  const { isAuthenticated, logout, isLoggingOut } = useAuth();

  const handleAction = () => {
    if (isAuthenticated) {
      logout();
      toast.success("Logged out");
    } else {
      navigate({ to: "/signin" });
    }
  };

  return (
    <Button
      variant={isAuthenticated ? "secondary" : "primary"}
      state={isLoggingOut ? "loading" : "default"}
      onClick={handleAction}
      className="min-w-[120px]"
    >
      {isAuthenticated ? "Logout" : "Login"}
      {isAuthenticated ? <LogoutIcon size={14} /> : <LoginIcon size={14} />}
    </Button>
  );
}
