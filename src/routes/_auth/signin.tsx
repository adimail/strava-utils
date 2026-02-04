import { AuthLayout, Button, Input } from "@/components";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import gsap from "gsap";
import { useLayoutEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "react-hot-toast";
import * as z from "zod";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const Route = createFileRoute("/_auth/signin")({
  component: SignInPage,
});

function SignInPage() {
  const formRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".form-item",
        { opacity: 0, y: 15 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.08,
          ease: "power2.out",
        },
      );
    }, formRef);
    return () => ctx.revert();
  }, []);

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      console.log("Login data:", data);
      toast.success("Welcome back!");
      navigate({ to: "/" });
    } catch (error) {
      toast.error("Invalid credentials");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout showSteps={false}>
      <div ref={formRef}>
        <div className="text-center mb-10 form-item">
          <h2 className="text-3xl font-bold tracking-tight text-white mb-3">
            Welcome Back
          </h2>
          <p className="text-sm text-white/40">
            Enter your credentials to access your dashboard.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="space-y-2 form-item">
            <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest ml-1">
              Email Address
            </label>
            <Input
              {...register("email")}
              type="email"
              placeholder="name@company.com"
              className={
                errors.email ? "border-error/50 focus:ring-error/20" : ""
              }
            />
            {errors.email && (
              <p className="text-[10px] text-error font-medium ml-1">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-2 form-item">
            <div className="flex justify-between items-center px-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">
                Password
              </label>
              <a
                href="#"
                className="text-[10px] text-brand font-bold hover:opacity-80 transition-opacity"
              >
                Forgot Password?
              </a>
            </div>
            <Input
              {...register("password")}
              type="password"
              placeholder="••••••••"
              className={
                errors.password ? "border-error/50 focus:ring-error/20" : ""
              }
            />
            {errors.password && (
              <p className="text-[10px] text-error font-medium ml-1">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="pt-2 form-item">
            <Button
              type="submit"
              className="w-full h-12 text-base"
              variant="primary"
              state={isLoading ? "loading" : "default"}
            >
              Sign In
            </Button>

            <p className="text-center text-sm text-white/40 mt-8">
              Don't have an account?{" "}
              <Link
                to="/signup"
                className="text-white font-bold hover:text-brand transition-colors underline underline-offset-4"
              >
                Create Account
              </Link>
            </p>
          </div>
        </form>
      </div>
    </AuthLayout>
  );
}
