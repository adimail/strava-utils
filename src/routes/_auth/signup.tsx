import { AuthLayout, Button, Input } from "@/components";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import gsap from "gsap";
import { useLayoutEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "react-hot-toast";
import * as z from "zod";

const signupSchema = z.object({
  firstName: z.string().min(2, "Required"),
  lastName: z.string().min(2, "Required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Minimum 8 characters"),
});

type SignupFormData = z.infer<typeof signupSchema>;

export const Route = createFileRoute("/_auth/signup")({
  component: SignUpPage,
});

function SignUpPage() {
  const formRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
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
          stagger: 0.06,
          ease: "power2.out",
        },
      );
    }, formRef);
    return () => ctx.revert();
  }, []);

  const onSubmit = async (data: SignupFormData) => {
    setIsLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      console.log("Signup data:", data);
      toast.success("Account created successfully!");
      navigate({ to: "/" });
    } catch (error) {
      toast.error("Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout currentStep={1}>
      <div ref={formRef}>
        <div className="text-center mb-8 form-item">
          <h2 className="text-3xl font-bold tracking-tight text-white mb-3">
            Create Account
          </h2>
          <p className="text-sm text-white/40">
            Join our community and start building today.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="flex gap-3 form-item">
            <button
              type="button"
              className="flex-1 flex items-center justify-center gap-3 h-12 rounded-xl border border-white/10 bg-white/5 text-xs font-bold hover:bg-white/10 transition-all"
            >
              <img
                src="https://www.svgrepo.com/show/475656/google-color.svg"
                className="w-4 h-4"
                alt="Google"
              />
              Google
            </button>
            <button
              type="button"
              className="flex-1 flex items-center justify-center gap-3 h-12 rounded-xl border border-white/10 bg-white/5 text-xs font-bold hover:bg-white/10 transition-all"
            >
              <img
                src="https://www.svgrepo.com/show/512317/github-142.svg"
                className="w-4 h-4 invert"
                alt="Github"
              />
              GitHub
            </button>
          </div>

          <div className="relative py-4 flex items-center form-item">
            <div className="flex-grow border-t border-white/5" />
            <span className="flex-shrink mx-4 text-[10px] text-white/20 font-bold uppercase tracking-[0.2em]">
              Or continue with
            </span>
            <div className="flex-grow border-t border-white/5" />
          </div>

          <div className="grid grid-cols-2 gap-4 form-item">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest ml-1">
                First Name
              </label>
              <Input
                {...register("firstName")}
                placeholder="John"
                className={errors.firstName ? "border-error/50" : ""}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest ml-1">
                Last Name
              </label>
              <Input
                {...register("lastName")}
                placeholder="Doe"
                className={errors.lastName ? "border-error/50" : ""}
              />
            </div>
          </div>

          <div className="space-y-1.5 form-item">
            <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest ml-1">
              Email Address
            </label>
            <Input
              {...register("email")}
              type="email"
              placeholder="john@example.com"
              className={errors.email ? "border-error/50" : ""}
            />
            {errors.email && (
              <p className="text-[10px] text-error font-medium ml-1">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5 form-item">
            <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest ml-1">
              Password
            </label>
            <Input
              {...register("password")}
              type="password"
              placeholder="••••••••••••"
              className={errors.password ? "border-error/50" : ""}
            />
            <p className="text-[9px] text-white/20 ml-1">
              Must be at least 8 characters with numbers.
            </p>
          </div>

          <div className="pt-4 form-item">
            <Button
              type="submit"
              className="w-full h-12 text-base"
              variant="primary"
              state={isLoading ? "loading" : "default"}
            >
              Create Account
            </Button>

            <p className="text-center text-sm text-white/40 mt-8">
              Already have an account?{" "}
              <Link
                to="/signin"
                className="text-white font-bold hover:text-brand transition-colors underline underline-offset-4"
              >
                Log In
              </Link>
            </p>
          </div>
        </form>
      </div>
    </AuthLayout>
  );
}
